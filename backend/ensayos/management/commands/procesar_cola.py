import time
import threading
import traceback
from datetime import timedelta
import requests
from django.core.management.base import BaseCommand
from django.utils import timezone
from django.db import transaction, connections
from ensayos.models import Ensayo, Evaluacion, WorkerHeartbeat
from evaluaciones.indice_error_service import evaluar_ensayo_completo
from evaluaciones.llm_service import LLMEvaluationError
from verificar_hashes import verificar_hashes_evaluaciones, HashVerificationError

class Command(BaseCommand):
    help = "Worker en segundo plano para procesar la cola de ensayos en Supabase"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.stop_worker = False

    def add_arguments(self, parser):
        parser.add_argument(
            "--intervalo",
            type=int,
            default=3,
            help="Intervalo en segundos entre consultas a la cola (default: 3)"
        )

    def iniciar_hilo_latido(self):
        """
        Hilo daemon independiente que actualiza worker_heartbeats cada 10 segundos
        usando su propia conexión de base de datos aislada.
        """
        def loop_latido():
            while not self.stop_worker:
                try:
                    # Cerrar conexión previa del hilo para asegurar una limpia
                    connections.close_all()
                    WorkerHeartbeat.objects.update_or_create(
                        id=1,
                        defaults={
                            "estado": "ACTIVO",
                            "version_worker": "v3_laptop"
                        }
                    )
                except Exception as err:
                    # No colapsar el hilo si hay un parpadeo de red
                    pass
                time.sleep(10)

        t = threading.Thread(target=loop_latido, daemon=True)
        t.start()
        self.stdout.write(self.style.SUCCESS("[HEARTBEAT] Hilo de latido iniciado (frecuencia: cada 10 s)."))

    def rescatar_huerfanos(self):
        """
        Rescata ensayos que quedaron en 'PROCESANDO' por más de 10 minutos (ej. corte de luz o apagado).
        Si ya alcanzaron 3 intentos, se marcan como 'ERROR'. Si no, vuelven a 'EN_COLA'.
        """
        try:
            limite_10m = timezone.now() - timedelta(minutes=10)
            huerfanos = Ensayo.objects.filter(
                estado="PROCESANDO",
                fecha_inicio_procesamiento__lt=limite_10m
            )
            for h in huerfanos:
                if (h.intentos_evaluacion or 0) >= 3:
                    h.estado = "ERROR"
                    h.error_evaluacion = "Tiempo límite excedido (>10 min) tras 3 intentos de procesamiento."
                    h.save(update_fields=["estado", "error_evaluacion"])
                    self.stdout.write(self.style.ERROR(f"[RESCATE] Ensayo {h.id} pasó a ERROR por superar 3 intentos."))
                else:
                    h.estado = "EN_COLA"
                    h.save(update_fields=["estado"])
                    self.stdout.write(self.style.WARNING(f"[RESCATE] Ensayo huérfano {h.id} devuelto a EN_COLA."))
        except Exception as e:
            self.stdout.write(self.style.ERROR(f"[RESCATE ERROR]: {e}"))

    def rescatar_ensayos_huerfanos(self):
        return self.rescatar_huerfanos()

    def procesar_siguiente_ensayo(self, aplicar_backoff=False):
        """
        Toma y procesa exactamente un ensayo de la cola con SKIP LOCKED.
        Retorna True si procesó un ensayo, False si la cola estaba vacía.
        """
        ensayo_a_procesar = None
        with transaction.atomic():
            ensayo_candidato = (
                Ensayo.objects
                .select_for_update(skip_locked=True)
                .only(
                    "id", "texto", "consigna_id", "total_palabras",
                    "estado", "intentos_evaluacion", "fecha_inicio_procesamiento",
                    "error_evaluacion", "fecha_entrega"
                )
                .filter(estado="EN_COLA")
                .order_by("fecha_entrega")
                .first()
            )

            if ensayo_candidato:
                ensayo_candidato.estado = "PROCESANDO"
                ensayo_candidato.intentos_evaluacion = (ensayo_candidato.intentos_evaluacion or 0) + 1
                ensayo_candidato.fecha_inicio_procesamiento = timezone.now()
                ensayo_candidato.save(update_fields=[
                    "estado", "intentos_evaluacion", "fecha_inicio_procesamiento"
                ])
                ensayo_a_procesar = ensayo_candidato

        if not ensayo_a_procesar:
            return False

        self.stdout.write(self.style.NOTICE(
            f"\n[PROCESANDO] Tomado Ensayo {ensayo_a_procesar.id} (Intento {ensayo_a_procesar.intentos_evaluacion}/3)..."
        ))

        # Ejecutar el pipeline de evaluación v3 completo
        t0 = time.time()
        try:
            res_eval = evaluar_ensayo_completo(ensayo_a_procesar.texto)
            duracion = round(time.time() - t0, 2)

            # Persistir la evaluación completa
            with transaction.atomic():
                Evaluacion.objects.update_or_create(
                    ensayo=ensayo_a_procesar,
                    defaults={
                        "version_pipeline": "v3_final",
                        "version_reglas": "v3_enmienda_final",
                        "modelo_llm": "llama3:8b",
                        "tiempo_evaluacion_segundos": duracion,
                        "total_palabras": res_eval["total_palabras"],
                        "total_errores": res_eval["total_errores"],
                        "errores_gramaticales": res_eval["errores_gramaticales"],
                        "errores_lexicos": res_eval["errores_lexicos"],
                        "banda_coherencia": int(round(res_eval["banda_coherencia"])),
                        "banda_cohesion": int(round(res_eval["banda_cohesion"])),
                        "banda_coherencia_raw": int(round(res_eval["banda_coherencia_raw"])),
                        "banda_cohesion_raw": int(round(res_eval["banda_cohesion_raw"])),
                        "banda_coherencia_ajustada": int(round(res_eval["banda_coherencia_ajustada"])),
                        "banda_cohesion_ajustada": int(round(res_eval["banda_cohesion_ajustada"])),
                        "e_g": res_eval["desglose_indice"]["e_g"],
                        "e_l": res_eval["desglose_indice"]["e_l"],
                        "e_ch": res_eval["desglose_indice"]["e_ch"],
                        "e_co": res_eval["desglose_indice"]["e_co"],
                        "indice_error": res_eval["indice_error"],
                        "interpretacion_mcer": (
                            res_eval["interpretacion_mcer"].get("nivel_cercano")
                            if isinstance(res_eval.get("interpretacion_mcer"), dict)
                            else str(res_eval.get("interpretacion_mcer") or "B2")
                        ),
                        "area_mayor_error": res_eval["area_mayor_error"],
                        "z_scores": res_eval["internal_metrics"],
                        "detalle_errores": res_eval.get("detalle_errores_gramatica", []),
                        "student_feedback": res_eval.get("student_feedback", {}),
                        "respuesta_llm_cruda": {
                            "justificacion_coherencia": res_eval.get("justificacion_coherencia"),
                            "justificacion_cohesion": res_eval.get("justificacion_cohesion"),
                            "analisis_discursivo": res_eval.get("analisis_discursivo"),
                            "analisis_estructura": res_eval.get("analisis_estructura"),
                        },
                        "retroalimentacion_general": res_eval["retroalimentacion_general"],
                    }
                )

                ensayo_a_procesar.estado = "EVALUADO"
                ensayo_a_procesar.error_evaluacion = None
                ensayo_a_procesar.save(update_fields=["estado", "error_evaluacion"])

            self.stdout.write(self.style.SUCCESS(
                f"[EXITO] Ensayo {ensayo_a_procesar.id} evaluado en {duracion}s | IE={res_eval['indice_error']} ({res_eval['interpretacion_mcer']})"
            ))

        except (requests.exceptions.Timeout, requests.exceptions.ConnectionError) as err_transitorio:
            # Error transitorio (timeout o caída momentánea de red)
            self.stdout.write(self.style.WARNING(f"[ERROR TRANSITORIO]: {err_transitorio}"))
            if ensayo_a_procesar.intentos_evaluacion >= 3:
                ensayo_a_procesar.estado = "ERROR"
                ensayo_a_procesar.error_evaluacion = f"Fallo por timeout/conexión tras 3 intentos: {str(err_transitorio)}"
                ensayo_a_procesar.save(update_fields=["estado", "error_evaluacion"])
                self.stdout.write(self.style.ERROR(f"[MAX REINTENTOS] Ensayo {ensayo_a_procesar.id} pasa a ERROR."))
            else:
                backoff = 10 * ensayo_a_procesar.intentos_evaluacion
                if aplicar_backoff:
                    self.stdout.write(self.style.NOTICE(f"[REINTENTO] Devolviendo a EN_COLA. Esperando {backoff}s..."))
                    time.sleep(backoff)
                ensayo_a_procesar.estado = "EN_COLA"
                ensayo_a_procesar.save(update_fields=["estado"])

        except (LLMEvaluationError, ValueError, KeyError) as err_permanente:
            # Error de formato o JSON del LLM irrecuperable: pasa a ERROR de inmediato
            self.stdout.write(self.style.ERROR(f"[ERROR PERMANENTE]: {err_permanente}"))
            ensayo_a_procesar.estado = "ERROR"
            ensayo_a_procesar.error_evaluacion = f"Error irrecuperable de formato/LLM: {str(err_permanente)}"
            ensayo_a_procesar.save(update_fields=["estado", "error_evaluacion"])

        except Exception as err_inesperado:
            # Excepción no controlada
            self.stdout.write(self.style.ERROR(f"[EXCEPCION]: {traceback.format_exc()}"))
            ensayo_a_procesar.estado = "ERROR"
            ensayo_a_procesar.error_evaluacion = f"Error inesperado: {str(err_inesperado)}"
            ensayo_a_procesar.save(update_fields=["estado", "error_evaluacion"])

        return True

    def verificar_integridad_pipeline(self):
        """
        Verifica al iniciar procesar_cola que los 6 archivos de backend/evaluaciones/
        coincidan exactamente con backend/hashes_aprobados.json.
        Si algún archivo difiere, registra el estado ERROR_HASH en worker_heartbeats
        y aborta el arranque con un mensaje claro.
        """
        res = verificar_hashes_evaluaciones(raise_on_error=False)
        if not res["ok"]:
            self.stdout.write(self.style.ERROR("=" * 80))
            self.stdout.write(self.style.ERROR(res["mensaje"]))
            self.stdout.write(self.style.ERROR("ABORTANDO WORKER: Corrija los archivos o actualice el manifiesto por decisión explícita."))
            self.stdout.write(self.style.ERROR("=" * 80))
            try:
                connections.close_all()
                WorkerHeartbeat.objects.update_or_create(
                    id=1,
                    defaults={
                        "estado": "ERROR_HASH",
                        "version_worker": "v3_hash_invalido"
                    }
                )
            except Exception as db_err:
                self.stdout.write(self.style.ERROR(f"[HEARTBEAT ERROR] No se pudo registrar ERROR_HASH en BD: {db_err}"))
            raise HashVerificationError(res["mensaje"])

        self.stdout.write(self.style.SUCCESS(res["mensaje"]))
        return True

    def handle(self, *args, **options):
        intervalo = options["intervalo"]
        self.stdout.write(self.style.SUCCESS("=" * 80))
        self.stdout.write(self.style.SUCCESS("WORKER DE EVALUACIÓN CETI B2 (v3 FINAL) INICIADO"))
        self.stdout.write(self.style.SUCCESS("Conectado a Supabase PostgreSQL 17 | Cola: ensayos"))
        self.stdout.write(self.style.SUCCESS("=" * 80))

        # 0. Verificar integridad SHA-256 del pipeline antes de iniciar el worker
        self.verificar_integridad_pipeline()

        # 1. Iniciar latido
        self.iniciar_hilo_latido()

        # 2. Ciclo principal de procesamiento
        try:
            while not self.stop_worker:
                self.rescatar_huerfanos()
                hubo_ensayo = self.procesar_siguiente_ensayo(aplicar_backoff=True)
                if not hubo_ensayo:
                    time.sleep(intervalo)

        except KeyboardInterrupt:
            self.stdout.write(self.style.WARNING("\n[DETENIENDO] Worker detenido por el usuario."))
            self.stop_worker = True
