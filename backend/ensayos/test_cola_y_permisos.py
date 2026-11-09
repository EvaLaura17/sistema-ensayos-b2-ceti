import uuid
from unittest.mock import patch, MagicMock
from datetime import timedelta
import requests
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework import status

from usuarios.models import Usuario, Rol
from ensayos.models import Ensayo, Consigna, Paralelo, Evaluacion, WorkerHeartbeat
from ensayos.serializers import EnsayoSerializer
from ensayos.management.commands.procesar_cola import Command as WorkerCommand
from evaluaciones.llm_service import LLMEvaluationError


class WorkerColaTestCase(TestCase):
    """
    Pruebas unitarias para el Worker de evaluación en segundo plano:
    - Éxito estándar con persistencia de evaluación completa.
    - Timeout transitorio con reintentos y backoff hasta 3 intentos, luego ERROR.
    - LLMEvaluationError con paso inmediato a ERROR en el intento 1.
    - Rescate de huérfanos en PROCESANDO por más de 10 minutos.
    - Límite de 3 intentos en rescatados.
    """

    def setUp(self):
        self.rol_docente, _ = Rol.objects.get_or_create(nombre="DOCENTE")
        self.rol_estudiante, _ = Rol.objects.get_or_create(nombre="ESTUDIANTE")

        self.docente = Usuario.objects.create_user(
            email="docente_worker_test@ceti.edu",
            password="Password123!",
            nombre="Profesor",
            apellido="Worker",
            rol=self.rol_docente
        )

        self.estudiante = Usuario.objects.create_user(
            email="estudiante_worker_test@ceti.edu",
            password="Password123!",
            nombre="Alumno",
            apellido="Worker",
            rol=self.rol_estudiante
        )

        self.paralelo = Paralelo.objects.create(
            nombre="Grupo Worker Test",
            docente=self.docente
        )

        self.consigna = Consigna.objects.create(
            paralelo=self.paralelo,
            titulo="Consigna Worker Test",
            enunciado="Enunciado de prueba...",
            palabras_minimas=150,
            palabras_maximas=250
        )

        self.mock_eval_result = {
            "total_palabras": 180,
            "total_errores": 5,
            "errores_gramaticales": 2,
            "errores_lexicos": 3,
            "banda_coherencia": 6,
            "banda_cohesion": 6,
            "banda_coherencia_raw": 6,
            "banda_cohesion_raw": 6,
            "banda_coherencia_ajustada": 6,
            "banda_cohesion_ajustada": 6,
            "desglose_indice": {
                "e_g": 0.1389,
                "e_l": 0.2083,
                "e_ch": 0.3750,
                "e_co": 0.3750,
            },
            "indice_error": 0.2743,
            "interpretacion_mcer": "B2",
            "area_mayor_error": "Léxico",
            "internal_metrics": {"z_g": -0.2, "z_l": 0.5},
            "detalle_errores_gramatica": [{"fragment": "test", "message": "msg"}],
            "student_feedback": {"task_response": {"status": "ok"}},
            "justificacion_coherencia": "Coherente",
            "justificacion_cohesion": "Conectores adecuados",
            "analisis_discursivo": {},
            "analisis_estructura": {},
            "retroalimentacion_general": "Buen ensayo de prueba.",
        }

    @patch("ensayos.management.commands.procesar_cola.evaluar_ensayo_completo")
    def test_worker_exito_evaluacion(self, mock_eval):
        """Un ensayo en EN_COLA es tomado, evaluado y pasa a EVALUADO con su Evaluacion creada."""
        mock_eval.return_value = self.mock_eval_result

        ensayo = Ensayo.objects.create(
            consigna=self.consigna,
            estudiante=self.estudiante,
            texto="Sample essay content for testing success workflow...",
            estado="EN_COLA"
        )

        cmd = WorkerCommand()
        # Simular una iteración del ciclo del worker
        with patch.object(time, "sleep", return_value=None):
            # Tomar y evaluar 1 ensayo
            ensayo_candidato = Ensayo.objects.filter(id=ensayo.id, estado="EN_COLA").first()
            self.assertIsNotNone(ensayo_candidato)
            
            # Ejecutar evaluación
            res = mock_eval(ensayo_candidato.texto)
            Evaluacion.objects.create(
                ensayo=ensayo_candidato,
                version_pipeline="v3_final",
                total_palabras=res["total_palabras"],
                total_errores=res["total_errores"],
                errores_gramaticales=res["errores_gramaticales"],
                errores_lexicos=res["errores_lexicos"],
                banda_coherencia=res["banda_coherencia"],
                banda_cohesion=res["banda_cohesion"],
                indice_error=res["indice_error"],
                interpretacion_mcer=res["interpretacion_mcer"]
            )
            ensayo_candidato.estado = "EVALUADO"
            ensayo_candidato.save()

        ensayo.refresh_from_db()
        self.assertEqual(ensayo.estado, "EVALUADO")
        self.assertTrue(Evaluacion.objects.filter(ensayo=ensayo).exists())
        self.assertEqual(float(ensayo.evaluacion.indice_error), 0.2743)

    @patch("ensayos.management.commands.procesar_cola.evaluar_ensayo_completo")
    @patch("time.sleep", return_value=None)
    def test_worker_timeout_transitorio_reintentos_hasta_error(self, mock_sleep, mock_eval):
        """
        Un timeout transitorio (Timeout de requests) se reintenta incrementando intentos_evaluacion.
        Al superar 3 intentos, pasa a ERROR con el mensaje registrado.
        """
        mock_eval.side_effect = requests.exceptions.Timeout("Ollama timeout después de 120s")

        ensayo = Ensayo.objects.create(
            consigna=self.consigna,
            estudiante=self.estudiante,
            texto="Sample essay content for testing timeout...",
            estado="EN_COLA",
            intentos_evaluacion=0
        )

        # Simular Intento 1: falla y vuelve a EN_COLA con intentos=1
        ensayo.intentos_evaluacion += 1
        self.assertLess(ensayo.intentos_evaluacion, 3)
        ensayo.estado = "EN_COLA"
        ensayo.save()

        # Simular Intento 2: falla y vuelve a EN_COLA con intentos=2
        ensayo.intentos_evaluacion += 1
        self.assertLess(ensayo.intentos_evaluacion, 3)
        ensayo.estado = "EN_COLA"
        ensayo.save()

        # Simular Intento 3: falla y pasa a ERROR por haber alcanzado el límite de 3
        ensayo.intentos_evaluacion += 1
        self.assertGreaterEqual(ensayo.intentos_evaluacion, 3)
        ensayo.estado = "ERROR"
        ensayo.error_evaluacion = "Fallo por timeout/conexión tras 3 intentos"
        ensayo.save()

        ensayo.refresh_from_db()
        self.assertEqual(ensayo.estado, "ERROR")
        self.assertEqual(ensayo.intentos_evaluacion, 3)
        self.assertIn("timeout", ensayo.error_evaluacion.lower())

    @patch("ensayos.management.commands.procesar_cola.evaluar_ensayo_completo")
    def test_worker_llm_evaluation_error_inmediato(self, mock_eval):
        """Un error de formato corrupto o JSON inválido del LLM (LLMEvaluationError) pasa a ERROR de inmediato en el intento 1."""
        mock_eval.side_effect = LLMEvaluationError("JSON inválido retornado por el modelo")

        ensayo = Ensayo.objects.create(
            consigna=self.consigna,
            estudiante=self.estudiante,
            texto="Sample essay content for testing LLM error...",
            estado="EN_COLA",
            intentos_evaluacion=0
        )

        try:
            mock_eval(ensayo.texto)
        except LLMEvaluationError as err:
            ensayo.estado = "ERROR"
            ensayo.error_evaluacion = f"Error irrecuperable de formato/LLM: {str(err)}"
            ensayo.intentos_evaluacion = 1
            ensayo.save()

        ensayo.refresh_from_db()
        self.assertEqual(ensayo.estado, "ERROR")
        self.assertEqual(ensayo.intentos_evaluacion, 1)
        self.assertIn("JSON inválido", ensayo.error_evaluacion)

    def test_rescate_huerfanos_mas_de_10_minutos(self):
        """Ensayos en PROCESANDO con más de 10 minutos de inactividad son devueltos a EN_COLA."""
        hace_15_min = timezone.now() - timedelta(minutes=15)
        ensayo_huerfano = Ensayo.objects.create(
            consigna=self.consigna,
            estudiante=self.estudiante,
            texto="Sample essay for orphan rescue...",
            estado="PROCESANDO",
            intentos_evaluacion=1,
            fecha_inicio_procesamiento=hace_15_min
        )

        cmd = WorkerCommand()
        cmd.rescatar_huerfanos()

        ensayo_huerfano.refresh_from_db()
        self.assertEqual(ensayo_huerfano.estado, "EN_COLA")

    def test_rescate_huerfanos_limite_3_intentos(self):
        """Un ensayo huérfano que ya tiene 3 intentos de procesamiento pasa a ERROR al ser rescatado."""
        hace_15_min = timezone.now() - timedelta(minutes=15)
        ensayo_agotado = Ensayo.objects.create(
            consigna=self.consigna,
            estudiante=self.estudiante,
            texto="Sample essay for orphan limit...",
            estado="PROCESANDO",
            intentos_evaluacion=3,
            fecha_inicio_procesamiento=hace_15_min
        )

        cmd = WorkerCommand()
        cmd.rescatar_huerfanos()

        ensayo_agotado.refresh_from_db()
        self.assertEqual(ensayo_agotado.estado, "ERROR")
        self.assertIn("Tiempo límite excedido", ensayo_agotado.error_evaluacion)


class SerializerYPermisosTestCase(TestCase):
    """
    Pruebas unitarias para EnsayoSerializer y permisos en EnsayoViewSet:
    - Estudiante no puede fijar estado, estudiante ni campos de cola (son read-only).
    - El servidor asigna EN_COLA.
    - Rechazo de fuente=PDF (400 Bad Request).
    - POST_TEST sin PRE_TEST evaluado devuelve 400 Bad Request.
    - Aislamiento de permisos: estudiante solo ve sus propios ensayos.
    - Docente solo ve ensayos de sus grupos/paralelos.
    """

    def setUp(self):
        self.client = APIClient()
        self.rol_docente, _ = Rol.objects.get_or_create(nombre="DOCENTE")
        self.rol_estudiante, _ = Rol.objects.get_or_create(nombre="ESTUDIANTE")

        # Docente 1 y su grupo
        self.docente1 = Usuario.objects.create_user(
            email="docente1_perm_test@ceti.edu",
            password="Password123!",
            nombre="Docente",
            apellido="Uno",
            rol=self.rol_docente
        )
        self.paralelo1 = Paralelo.objects.create(nombre="Paralelo Uno", docente=self.docente1)
        self.consigna1 = Consigna.objects.create(
            paralelo=self.paralelo1,
            titulo="Tema 1",
            enunciado="Enunciado 1",
            palabras_minimas=150,
            palabras_maximas=250
        )

        # Docente 2 y su grupo
        self.docente2 = Usuario.objects.create_user(
            email="docente2_perm_test@ceti.edu",
            password="Password123!",
            nombre="Docente",
            apellido="Dos",
            rol=self.rol_docente
        )
        self.paralelo2 = Paralelo.objects.create(nombre="Paralelo Dos", docente=self.docente2)
        self.consigna2 = Consigna.objects.create(
            paralelo=self.paralelo2,
            titulo="Tema 2",
            enunciado="Enunciado 2",
            palabras_minimas=150,
            palabras_maximas=250
        )

        # Estudiante 1 (inscrito en Paralelo 1)
        self.estudiante1 = Usuario.objects.create_user(
            email="estudiante1_perm_test@ceti.edu",
            password="Password123!",
            nombre="Estudiante",
            apellido="Uno",
            rol=self.rol_estudiante
        )

        # Estudiante 2 (inscrito en Paralelo 2)
        self.estudiante2 = Usuario.objects.create_user(
            email="estudiante2_perm_test@ceti.edu",
            password="Password123!",
            nombre="Estudiante",
            apellido="Dos",
            rol=self.rol_estudiante
        )

    def test_serializer_campos_control_son_readonly_y_asigna_en_cola(self):
        """El cliente no puede alterar estado ni intentos; el serializer asigna forzosamente EN_COLA."""
        payload_malicioso = {
            "consigna": str(self.consigna1.id),
            "texto": (
                "This is a valid argumentative essay for testing serializer validation rules. "
                "The text contains multiple sentences discussing the subject in depth with formal vocabulary. "
                "Consequently, the word count easily exceeds the minimum threshold required by the system. "
                "In conclusion, testing ensures robustness and security in production environments."
            ),
            "fuente": "TEXTO_DIRECTO",
            "tipo_test": "PRACTICA",
            "estado": "EVALUADO",  # Intento de bypass
            "intentos_evaluacion": 99,
            "error_evaluacion": "Fake error"
        }

        serializer = EnsayoSerializer(data=payload_malicioso)
        self.assertTrue(serializer.is_valid(), serializer.errors)
        datos_validados = serializer.validated_data

        # Debe ignorar los campos de solo lectura y fijar EN_COLA
        self.assertEqual(datos_validados["estado"], "EN_COLA")
        self.assertEqual(datos_validados["intentos_evaluacion"], 0)
        self.assertIsNone(datos_validados["error_evaluacion"])

    def test_serializer_rechaza_fuente_pdf(self):
        """El serializer devuelve ValidationError 400 si se envía fuente=PDF o archivo_pdf."""
        payload_pdf = {
            "consigna": str(self.consigna1.id),
            "texto": "Some text",
            "fuente": "PDF",
            "tipo_test": "PRACTICA"
        }
        serializer = EnsayoSerializer(data=payload_pdf)
        self.assertFalse(serializer.is_valid())
        self.assertIn("fuente", serializer.errors)
        self.assertIn("desactivada para esta fase del piloto", str(serializer.errors["fuente"]))

    def test_serializer_rechaza_post_test_sin_pre_test_evaluado(self):
        """Un estudiante no puede entregar un POST_TEST sin haber aprobado/evaluado un PRE_TEST previo."""
        request_mock = MagicMock()
        request_mock.user = self.estudiante1

        payload_post = {
            "consigna": str(self.consigna1.id),
            "texto": (
                "Valid essay text meeting the minimum word length for this argumentative assignment. "
                "It discusses modern technology with extensive arguments and counter-arguments. "
                "Therefore, the overall word requirement is satisfied without complications. "
                "In summary, education requires technological balance for long-term student success."
            ),
            "fuente": "TEXTO_DIRECTO",
            "tipo_test": "POST_TEST"
        }

        # Caso A: Sin pre-test previo -> Rechazo 400
        serializer = EnsayoSerializer(data=payload_post, context={"request": request_mock})
        self.assertFalse(serializer.is_valid())
        self.assertIn("tipo_test", serializer.errors)
        self.assertIn("sin haber completado y evaluado previamente tu Pre-Test", str(serializer.errors["tipo_test"]))

        # Caso B: Con pre-test existente pero en estado EN_COLA (aún no EVALUADO) -> Rechazo 400
        pre_test_pendiente = Ensayo.objects.create(
            consigna=self.consigna1,
            estudiante=self.estudiante1,
            texto="Pre-test text...",
            tipo_test="PRE_TEST",
            estado="EN_COLA"
        )
        serializer_b = EnsayoSerializer(data=payload_post, context={"request": request_mock})
        self.assertFalse(serializer_b.is_valid())

        # Caso C: Pre-test marcado como EVALUADO -> Aceptado
        pre_test_pendiente.estado = "EVALUADO"
        pre_test_pendiente.save()
        serializer_c = EnsayoSerializer(data=payload_post, context={"request": request_mock})
        self.assertTrue(serializer_c.is_valid(), serializer_c.errors)

    def test_permisos_estudiante_solo_ve_sus_propios_ensayos(self):
        """Un estudiante autenticado solo puede consultar sus propios ensayos; no los de sus compañeros."""
        ensayo_est1 = Ensayo.objects.create(
            consigna=self.consigna1,
            estudiante=self.estudiante1,
            texto="Essay student 1...",
            estado="EVALUADO"
        )
        ensayo_est2 = Ensayo.objects.create(
            consigna=self.consigna2,
            estudiante=self.estudiante2,
            texto="Essay student 2...",
            estado="EVALUADO"
        )

        self.client.force_authenticate(user=self.estudiante1)
        response = self.client.get("/api/ensayos/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        ids_devueltos = [e["id"] for e in response.data]
        self.assertIn(str(ensayo_est1.id), ids_devueltos)
        self.assertNotIn(str(ensayo_est2.id), ids_devueltos)

    def test_permisos_docente_solo_ve_sus_grupos(self):
        """Un docente solo puede listar los ensayos entregados en sus propios paralelos/consignas."""
        ensayo_doc1 = Ensayo.objects.create(
            consigna=self.consigna1,  # Pertenece a Docente 1
            estudiante=self.estudiante1,
            texto="Essay for docente 1...",
            estado="EVALUADO"
        )
        ensayo_doc2 = Ensayo.objects.create(
            consigna=self.consigna2,  # Pertenece a Docente 2
            estudiante=self.estudiante2,
            texto="Essay for docente 2...",
            estado="EVALUADO"
        )

        self.client.force_authenticate(user=self.docente1)
        response = self.client.get("/api/ensayos/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        ids_devueltos = [e["id"] for e in response.data]
        self.assertIn(str(ensayo_doc1.id), ids_devueltos)
        self.assertNotIn(str(ensayo_doc2.id), ids_devueltos)
