# ============================================================================
# SUITE DE PRUEBAS AUTOMATIZADAS LOCALES (PostgreSQL 17) - ETAPA 2
# ============================================================================
# REGLA DE SEGURIDAD ABSOLUTA:
# El script aborta de inmediato si la conexión de base de datos apunta al host
# de producción en Supabase (aws-0-us-east-1.pooler.supabase.com / *.supabase.com).
# ============================================================================

import os
import sys
import time
import uuid
from unittest.mock import patch, MagicMock
from datetime import timedelta
import requests
import django

# Forzar conexión a la copia local en PostgreSQL 17
os.environ['DB_HOST'] = os.getenv('LOCAL_DB_HOST', 'localhost')
os.environ['DB_PORT'] = os.getenv('LOCAL_DB_PORT', '5432')
os.environ['DB_NAME'] = os.getenv('LOCAL_DB_NAME', 'ceti_ensayos_local')
os.environ['DB_USER'] = os.getenv('LOCAL_DB_USER', 'postgres')
os.environ['DB_PASSWORD'] = os.getenv('LOCAL_DB_PASSWORD', '')

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from django.conf import settings
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework import status
from rest_framework.exceptions import ValidationError

# ----------------------------------------------------------------------------
# 1. GUARDA DE SEGURIDAD ESTRICTA ANTI-PRODUCCIÓN
# ----------------------------------------------------------------------------
db_host = settings.DATABASES['default'].get('HOST', '').lower()
db_name = settings.DATABASES['default'].get('NAME', '')

if 'supabase.com' in db_host:
    print("\n" + "!" * 80)
    print("ALERTA DE SEGURIDAD CRÍTICA: ABORTANDO EJECUCIÓN DE PRUEBAS")
    print(f"El entorno activo está apuntando a PRODUCCIÓN:")
    print(f"  HOST:     {db_host}")
    print(f"  DATABASE: {db_name}")
    print("=" * 80)
    print("Para correr esta suite, debes configurar una copia local con PostgreSQL 17.")
    print("Ejemplo en backend/.env o variables de entorno:")
    print("  DB_HOST=localhost")
    print("  DB_PORT=5432")
    print("  DB_NAME=ceti_ensayos_local")
    print("  DB_USER=postgres")
    print("  DB_PASSWORD=tu_password_local")
    print("!" * 80 + "\n")
    sys.exit(1)

# ----------------------------------------------------------------------------
# MODELOS Y DEPENDENCIAS DEL PROYECTO
# ----------------------------------------------------------------------------
from usuarios.models import Usuario, Rol
from ensayos.models import Ensayo, Consigna, Paralelo, Evaluacion, WorkerHeartbeat, ConsentimientoInformado
from ensayos.serializers import EnsayoSerializer
from ensayos.management.commands.procesar_cola import Command as WorkerCommand
from evaluaciones.llm_service import LLMEvaluationError
from verificar_hashes import verificar_hashes_evaluaciones, HashVerificationError

print("=" * 80)
print(f"INICIANDO SUITE DE PRUEBAS LOCALES (PostgreSQL 17 Local)")
print(f"Base de datos activa: {db_name} @ {db_host}")
print("Sin llamadas al LLM real (Evaluaciones simuladas con Mocks)")
print("=" * 80)

def run_tests():
    total_tests = 0
    passed_tests = 0

    uid = uuid.uuid4().hex[:6]
    rol_doc, _ = Rol.objects.get_or_create(nombre="DOCENTE")
    rol_est, _ = Rol.objects.get_or_create(nombre="ESTUDIANTE")
    rol_adm, _ = Rol.objects.get_or_create(nombre="ADMINISTRADOR")

    # Usuarios de prueba
    docente1 = Usuario.objects.create_user(
        email=f"doc1_{uid}@ceti.edu", password="Pwd!", nombre="Doc1", apellido="Test", rol=rol_doc
    )
    docente2 = Usuario.objects.create_user(
        email=f"doc2_{uid}@ceti.edu", password="Pwd!", nombre="Doc2", apellido="Test", rol=rol_doc
    )
    est1 = Usuario.objects.create_user(
        email=f"est1_{uid}@ceti.edu", password="Pwd!", nombre="Est1", apellido="Test", rol=rol_est
    )
    est2 = Usuario.objects.create_user(
        email=f"est2_{uid}@ceti.edu", password="Pwd!", nombre="Est2", apellido="Test", rol=rol_est
    )
    est_sin_consentimiento = Usuario.objects.create_user(
        email=f"est_noconsent_{uid}@ceti.edu", password="Pwd!", nombre="NoConsent", apellido="Test", rol=rol_est
    )

    # Consentimientos informados vigentes
    ConsentimientoInformado.objects.create(
        estudiante=est1, aceptado=True, version_documento="v1.0-2026", fecha_firma=timezone.now()
    )
    ConsentimientoInformado.objects.create(
        estudiante=est2, aceptado=True, version_documento="v1.0-2026", fecha_firma=timezone.now()
    )

    paralelo1 = Paralelo.objects.create(nombre=f"Paralelo 1 {uid}", docente=docente1)
    paralelo2 = Paralelo.objects.create(nombre=f"Paralelo 2 {uid}", docente=docente2)

    consigna1 = Consigna.objects.create(
        paralelo=paralelo1, titulo=f"Tema 1 {uid}", enunciado="E1", palabras_minimas=150, palabras_maximas=250
    )
    consigna2 = Consigna.objects.create(
        paralelo=paralelo2, titulo=f"Tema 2 {uid}", enunciado="E2", palabras_minimas=150, palabras_maximas=250
    )

    texto_valido = (
        "In today's globalized and fast-paced world, technological developments play an essential and undeniable role in higher education. "
        "Firstly, convenient access to online digital resources allows students from widely different academic backgrounds to acquire knowledge "
        "effectively and collaboratively. Furthermore, modern interactive educational tools enable educators to personalize instructions "
        "and provide constructive feedback in real time, which noticeably accelerates the learning curve and academic achievements. "
        "Nevertheless, some scholars strongly argue that excessive reliance on digital devices could potentially diminish "
        "meaningful interpersonal interaction and critical thinking skills among young university peers. In addition, unequal access "
        "to modern technological infrastructure might inadvertently create substantial socioeconomic disparities in developing regions. "
        "In conclusion, while digital technology unquestionably presents certain pedagogical challenges that must be addressed, "
        "its substantial academic advantages far outweigh potential drawbacks when properly and ethically integrated into modern curricula. "
        "Therefore, academic institutions worldwide should continue fostering innovative teaching methodologies while consistently maintaining "
        "a balanced, human-centered approach to genuine student engagement, ethical digital literacy, and constructive collaborative discourse."
    )

    mock_eval_data = {
        "total_palabras": 180,
        "total_errores": 3,
        "errores_gramaticales": 1,
        "errores_lexicos": 2,
        "banda_coherencia": 6,
        "banda_cohesion": 6,
        "banda_coherencia_raw": 6,
        "banda_cohesion_raw": 6,
        "banda_coherencia_ajustada": 6,
        "banda_cohesion_ajustada": 6,
        "desglose_indice": {"e_g": 0.1, "e_l": 0.2, "e_ch": 0.35, "e_co": 0.35},
        "indice_error": 0.2450,
        "interpretacion_mcer": "B2",
        "area_mayor_error": "Lexical Resource",
        "internal_metrics": {"z_g": -0.2, "z_l": 0.4},
        "detalle_errores_gramatica": [{"fragment": "test", "message": "msg"}],
        "student_feedback": {"task_response": {"status": "ok"}},
        "justificacion_coherencia": "Clear progression of paragraphs and thematic focus.",
        "justificacion_cohesion": "Good variety of transitional devices.",
        "analisis_discursivo": {},
        "analisis_estructura": {},
        "retroalimentacion_general": "Well-structured argumentative essay demonstrating competent B2 English proficiency."
    }

    cmd = WorkerCommand()

    try:
        # --------------------------------------------------------------------
        # TEST 1: Éxito en evaluación y cambio a EVALUADO
        # --------------------------------------------------------------------
        total_tests += 1
        print("\n[TEST 1] Flujo exitoso de evaluación con Mock de pipeline v3...")
        e1 = Ensayo.objects.create(estudiante=est1, consigna=consigna1, texto=texto_valido, estado='EN_COLA')
        with patch('ensayos.management.commands.procesar_cola.evaluar_ensayo_completo', return_value=mock_eval_data):
            cmd.procesar_siguiente_ensayo()
        e1.refresh_from_db()
        assert e1.estado == 'EVALUADO', f"Esperado EVALUADO, obtenido {e1.estado}"
        assert hasattr(e1, 'evaluacion'), "No se creó registro de evaluación"
        print("  -> PASÓ: Ensayo procesado y marcado como EVALUADO correctamente.")
        passed_tests += 1

        # --------------------------------------------------------------------
        # TEST 2: Timeout transitorio con reintentos y paso final a ERROR
        # --------------------------------------------------------------------
        total_tests += 1
        print("\n[TEST 2] Error transitorio (Timeout de red) con 3 reintentos y paso a ERROR...")
        e2 = Ensayo.objects.create(estudiante=est1, consigna=consigna1, texto=texto_valido, estado='EN_COLA')
        with patch('ensayos.management.commands.procesar_cola.evaluar_ensayo_completo', side_effect=requests.exceptions.Timeout("Read timeout")):
            cmd.procesar_siguiente_ensayo()
            e2.refresh_from_db()
            assert e2.estado == 'EN_COLA' and e2.intentos_evaluacion == 1, f"Intento 1 falló: estado={e2.estado}, intentos={e2.intentos_evaluacion}"

            cmd.procesar_siguiente_ensayo()
            e2.refresh_from_db()
            assert e2.estado == 'EN_COLA' and e2.intentos_evaluacion == 2, f"Intento 2 falló: estado={e2.estado}, intentos={e2.intentos_evaluacion}"

            cmd.procesar_siguiente_ensayo()
            e2.refresh_from_db()
            assert e2.estado == 'ERROR' and e2.intentos_evaluacion == 3, f"Intento 3 falló: estado={e2.estado}, intentos={e2.intentos_evaluacion}"
        print("  -> PASÓ: Reintentos respetados con paso a ERROR tras agotar 3 intentos.")
        passed_tests += 1

        # --------------------------------------------------------------------
        # TEST 3: LLMEvaluationError pasa inmediatamente a ERROR sin reintentar
        # --------------------------------------------------------------------
        total_tests += 1
        print("\n[TEST 3] Error de formato (LLMEvaluationError) con paso inmediato a ERROR...")
        e3 = Ensayo.objects.create(estudiante=est1, consigna=consigna1, texto=texto_valido, estado='EN_COLA')
        with patch('ensayos.management.commands.procesar_cola.evaluar_ensayo_completo', side_effect=LLMEvaluationError("JSON inválido devuelto por el LLM")):
            cmd.procesar_siguiente_ensayo()
        e3.refresh_from_db()
        assert e3.estado == 'ERROR', f"Esperado ERROR inmediato, obtenido {e3.estado}"
        assert e3.intentos_evaluacion == 1, f"Esperado 1 intento, obtenido {e3.intentos_evaluacion}"
        print("  -> PASÓ: Error no transitorio abortó de inmediato a ERROR sin reintentos redundantes.")
        passed_tests += 1

        # --------------------------------------------------------------------
        # TEST 4: Rescate de huérfano (>10 min en PROCESANDO) devuelto a EN_COLA
        # --------------------------------------------------------------------
        total_tests += 1
        print("\n[TEST 4] Rescate de ensayo huérfano (>10 min en PROCESANDO)...")
        hace_15_min = timezone.now() - timedelta(minutes=15)
        e4 = Ensayo.objects.create(
            estudiante=est1, consigna=consigna1, texto=texto_valido, estado='PROCESANDO',
            fecha_inicio_procesamiento=hace_15_min, intentos_evaluacion=1
        )
        cmd.rescatar_ensayos_huerfanos()
        e4.refresh_from_db()
        assert e4.estado == 'EN_COLA', f"Esperado rescate a EN_COLA, obtenido {e4.estado}"
        print("  -> PASÓ: Ensayo huérfano rescatado y devuelto a EN_COLA.")
        passed_tests += 1

        # --------------------------------------------------------------------
        # TEST 5: Límite de 3 intentos en rescatados pasa a ERROR
        # --------------------------------------------------------------------
        total_tests += 1
        print("\n[TEST 5] Ensayo huérfano con 3 intentos pasa a ERROR...")
        e5 = Ensayo.objects.create(
            estudiante=est1, consigna=consigna1, texto=texto_valido, estado='PROCESANDO',
            fecha_inicio_procesamiento=hace_15_min, intentos_evaluacion=3
        )
        cmd.rescatar_ensayos_huerfanos()
        e5.refresh_from_db()
        assert e5.estado == 'ERROR', f"Esperado ERROR por agotar intentos, obtenido {e5.estado}"
        print("  -> PASÓ: Huérfano con intentos agotados marcado como ERROR.")
        passed_tests += 1

        # --------------------------------------------------------------------
        # TEST 6: Inmutabilidad de estado y campos de cola por parte del cliente
        # --------------------------------------------------------------------
        total_tests += 1
        print("\n[TEST 6] Serializer: cliente no puede inyectar estado ni alterar cola...")
        client_mock = APIClient()
        client_mock.force_authenticate(user=est1)
        data = {
            "consigna": str(consigna1.id),
            "texto": texto_valido,
            "estado": "EVALUADO",
            "intentos_evaluacion": 99,
            "tipo_test": "PRACTICA"
        }
        res = client_mock.post("/api/ensayos/", data, format='json')
        assert res.status_code == status.HTTP_201_CREATED, f"Error al crear: {res.data}"
        assert res.data['estado'] == 'EN_COLA', f"El servidor no forzó EN_COLA: {res.data['estado']}"
        print("  -> PASÓ: El servidor ignoró los campos protegidos y asignó EN_COLA.")
        passed_tests += 1

        # --------------------------------------------------------------------
        # TEST 7: Rechazo de fuente=PDF sin archivo_pdf adjunto (400 Bad Request)
        # --------------------------------------------------------------------
        total_tests += 1
        print("\n[TEST 7] Validación de fuente=PDF sin archivo PDF adjunto (400 Bad Request)...")
        res_pdf = client_mock.post("/api/ensayos/", {
            "consigna": str(consigna1.id),
            "texto": texto_valido,
            "fuente": "PDF"
        }, format='json')
        assert res_pdf.status_code == status.HTTP_400_BAD_REQUEST, f"Esperado 400, obtenido {res_pdf.status_code}"
        assert "fuente" in res_pdf.data, f"Esperado error en campo fuente, obtenido {res_pdf.data}"
        print("  -> PASÓ: Entrega con fuente=PDF sin archivo adjunto rechazada con 400 Bad Request.")
        passed_tests += 1

        # --------------------------------------------------------------------
        # TEST 8: Rechazo de POST_TEST sin PRE_TEST evaluado (400 Bad Request)
        # --------------------------------------------------------------------
        total_tests += 1
        print("\n[TEST 8] Validación de POST_TEST sin PRE_TEST evaluado...")
        res_post = client_mock.post("/api/ensayos/", {
            "consigna": str(consigna1.id),
            "texto": texto_valido,
            "tipo_test": "POST_TEST"
        }, format='json')
        assert res_post.status_code == status.HTTP_400_BAD_REQUEST, f"Esperado 400, obtenido {res_post.status_code}"
        assert "tipo_test" in res_post.data, f"Respuesta no especificó error en campo tipo_test: {res_post.data}"
        print("  -> PASÓ: POST_TEST sin PRE_TEST evaluado rechazado correctamente con 400.")
        passed_tests += 1

        # --------------------------------------------------------------------
        # TEST 9: Aislamiento entre docentes (un docente solo ve sus grupos)
        # --------------------------------------------------------------------
        total_tests += 1
        print("\n[TEST 9] Permisos de docente: aislamiento de grupos...")
        client_doc1 = APIClient()
        client_doc1.force_authenticate(user=docente1)
        res_grupos = client_doc1.get("/api/paralelos/")
        assert res_grupos.status_code == status.HTTP_200_OK
        ids_visibles = [g['id'] for g in res_grupos.data]
        assert str(paralelo1.id) in ids_visibles, "Docente 1 no ve su propio paralelo"
        assert str(paralelo2.id) not in ids_visibles, "Docente 1 ve el paralelo de Docente 2"
        print("  -> PASÓ: Docente 1 solo ve sus propios paralelos.")
        passed_tests += 1

        # --------------------------------------------------------------------
        # TEST 10: Aislamiento entre estudiantes (no puede ver ensayos de otro)
        # --------------------------------------------------------------------
        total_tests += 1
        print("\n[TEST 10] Permisos de estudiante: no puede ver ensayos ajenos...")
        client_est2 = APIClient()
        client_est2.force_authenticate(user=est2)
        res_mis_entregas = client_est2.get("/api/ensayos/mis-entregas/")
        assert res_mis_entregas.status_code == status.HTTP_200_OK
        ids_entregas = [e['id'] for e in res_mis_entregas.data]
        assert str(e1.id) not in ids_entregas, "Estudiante 2 pudo ver el ensayo de Estudiante 1"
        print("  -> PASÓ: Estudiante 2 no tiene acceso a los ensayos de Estudiante 1.")
        passed_tests += 1

        # --------------------------------------------------------------------
        # TEST 11 (NUEVO): Enviar a nombre de otro estudiante rechazado con 400
        # --------------------------------------------------------------------
        total_tests += 1
        print("\n[TEST 11] Seguridad: enviar a nombre de otro estudiante es rechazado...")
        res_usurp = client_mock.post("/api/ensayos/", {
            "consigna": str(consigna1.id),
            "estudiante": str(est2.id),  # Intento de usurpar identidad de est2
            "texto": texto_valido,
            "tipo_test": "PRACTICA"
        }, format='json')
        assert res_usurp.status_code == status.HTTP_400_BAD_REQUEST, f"Esperado 400, obtenido {res_usurp.status_code}"
        assert "estudiante" in res_usurp.data, f"Respuesta no especificó error en campo estudiante: {res_usurp.data}"
        print("  -> PASÓ: Intento de suplantación de estudiante rechazado con 400 Bad Request.")
        passed_tests += 1

        # --------------------------------------------------------------------
        # TEST 12 (NUEVO): Envío sin consentimiento vigente rechazado con 400
        # --------------------------------------------------------------------
        total_tests += 1
        print("\n[TEST 12] Validación de consentimiento informado vigente...")
        client_noconsent = APIClient()
        client_noconsent.force_authenticate(user=est_sin_consentimiento)
        res_noconsent = client_noconsent.post("/api/ensayos/", {
            "consigna": str(consigna1.id),
            "texto": texto_valido,
            "tipo_test": "PRACTICA"
        }, format='json')
        assert res_noconsent.status_code == status.HTTP_400_BAD_REQUEST, f"Esperado 400, obtenido {res_noconsent.status_code}"
        assert "consentimiento" in res_noconsent.data, f"Respuesta no indicó falta de consentimiento: {res_noconsent.data}"
        print("  -> PASÓ: Envío sin consentimiento vigente rechazado con 400 Bad Request.")
        passed_tests += 1

        # --------------------------------------------------------------------
        # TEST 13 (NUEVO): Rutas de docente/admin bloqueadas para estudiante
        # --------------------------------------------------------------------
        total_tests += 1
        print("\n[TEST 13] Rutas administrativas bloqueadas para estudiante (403 Forbidden)...")
        res_forbidden = client_mock.post("/api/paralelos/", {
            "nombre": "Paralelo Hackeado",
            "nivel_mcer": "B2"
        }, format='json')
        assert res_forbidden.status_code == status.HTTP_403_FORBIDDEN, f"Esperado 403, obtenido {res_forbidden.status_code}"
        print("  -> PASÓ: Estudiante bloqueado de crear o alterar paralelos docentes con 403 Forbidden.")
        passed_tests += 1

        # --------------------------------------------------------------------
        # TEST 14 (NUEVO): Rutas sin sesión (anónimo) bloqueadas con 401/403
        # --------------------------------------------------------------------
        total_tests += 1
        print("\n[TEST 14] Rutas sin sesión (anónimo) bloqueadas...")
        client_anon = APIClient()
        res_anon_ensayos = client_anon.get("/api/ensayos/")
        assert res_anon_ensayos.status_code in [status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN], f"Esperado 401/403, obtenido {res_anon_ensayos.status_code}"
        
        res_anon_consignas = client_anon.get("/api/consignas/")
        assert res_anon_consignas.status_code in [status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN], f"Esperado 401/403, obtenido {res_anon_consignas.status_code}"
        print("  -> PASÓ: Rutas protegidas rechazaron accesos sin sesión.")
        passed_tests += 1

        # --------------------------------------------------------------------
        # TEST 15 (NUEVO): Verificación de hashes SHA-256 del pipeline (hashes_aprobados.json)
        # --------------------------------------------------------------------
        total_tests += 1
        print("\n[TEST 15] Integridad SHA-256 de los 6 archivos en backend/evaluaciones/...")
        res_hash = verificar_hashes_evaluaciones(raise_on_error=True)
        assert res_hash["ok"] is True and len(res_hash["verificados"]) == 6, f"Fallo en verificación de hashes: {res_hash}"
        assert cmd.verificar_integridad_pipeline() is True
        # Simular discrepancia para confirmar aborto y registro en WorkerHeartbeat
        with patch('ensayos.management.commands.procesar_cola.verificar_hashes_evaluaciones', return_value={
            "ok": False,
            "verificados": {},
            "diferencias": [{"archivo": "grammar_service.py", "esperado": "abc", "actual": "def", "motivo": "HASH_DIFERENTE"}],
            "mensaje": "[INTEGRIDAD FALLIDA] Simulación de hash modificado."
        }):
            try:
                cmd.verificar_integridad_pipeline()
                assert False, "Debió abortar con HashVerificationError"
            except HashVerificationError:
                pass
        hb = WorkerHeartbeat.objects.filter(id=1).first()
        assert hb is not None and hb.estado == "ERROR_HASH", f"Esperado estado ERROR_HASH en latido, obtenido {getattr(hb, 'estado', None)}"
        print("  -> PASÓ: Los 6 archivos coinciden con hashes_aprobados.json y el worker aborta con ERROR_HASH ante cambios.")
        passed_tests += 1

    finally:
        # Limpieza de entidades de prueba
        print("\nLimpiando entidades de prueba generadas...")
        from django.db import connection
        with connection.cursor() as cursor:
            cursor.execute("DELETE FROM ensayos WHERE consigna_id IN (SELECT id FROM temas_ensayo WHERE consigna_prompt = 'E1' OR consigna_prompt = 'E2');")
            cursor.execute("DELETE FROM consentimientos_informados WHERE version_documento = 'v1.0-2026';")
            cursor.execute("DELETE FROM temas_ensayo WHERE consigna_prompt IN ('E1', 'E2');")
            cursor.execute("DELETE FROM paralelos WHERE nombre LIKE %s;", [f"%{uid}%"])
            cursor.execute("DELETE FROM usuarios WHERE email LIKE %s;", [f"%{uid}%"])
        print("Limpieza completada.")

    print("\n" + "=" * 80)
    print(f"RESUMEN FINAL: {passed_tests}/{total_tests} PRUEBAS COMPLETADAS EXITOSAMENTE")
    print("=" * 80 + "\n")
    return passed_tests == total_tests

if __name__ == '__main__':
    exito = run_tests()
    sys.exit(0 if exito else 1)
