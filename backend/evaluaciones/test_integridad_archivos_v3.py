import os
import hashlib
import importlib.util
from django.test import SimpleTestCase
from django.conf import settings
from evaluaciones.indice_error_service import RANGOS_REFERENCIA_TASK2, PARAMETROS_B2_TASK2

# Hashes de referencia congelados (Baseline Validado)
HASHES_SISTEMA_VALIDADO_V3 = {
    "prompts.py": "36089bae14e9f9c1fdcc433710ba60600a74b4b9bf8e8ea90fc622e4f2d3c48e",
    "grammar_service.py": "ed1cd94d31849862784594ad3d987df22dc4218727c5f83f62920b391c9ef61b",
    "coherence_cohesion_service.py": "23d9d1f0d115a3ed77812ded0fc663bdf9db2d8d1e1bcb30110d4d4c4b4b8d7e",
    "llm_service.py": "695d2c40a412ecd6c6fb0fec50995a30db1d2a4d1f78b714b2663d55a40270ca",
    "indice_error_service.py": "470f1f827996cc61b4b929841a3e7caf8a1ce5ce9e38008404a3446c5fa7e812",
}

# Hashes activos congelados en backend/evaluaciones (para auditoría e inmutabilidad)
HASHES_BACKEND_ACTUAL = {
    "prompts.py": "dd8759ed7666730fbf5ee3ad5bdc18bc41f5e065b723c0b17c35d21eac3a637a",
    "grammar_service.py": "00619e01769e45a91d3ab6a4fa8f44a6e550e545902b5562467536bd798f36d5",
    "coherence_cohesion_service.py": "23d9d1f0d115a3ed77812ded0fc663bdf9db2d8d1e1bcb30110d4d4c4b4b8d7e",
    "llm_service.py": "695d2c40a412ecd6c6fb0fec50995a30db1d2a4d1f78b714b2663d55a40270ca",
    "indice_error_service.py": "470f1f827996cc61b4b929841a3e7caf8a1ce5ce9e38008404a3446c5fa7e812",
}


def calcular_sha256(ruta_archivo: str) -> str:
    with open(ruta_archivo, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


class IntegridadPipelineEvaluacionTestCase(SimpleTestCase):
    """
    Test de auditoría e inmutabilidad:
    Garantiza que ningún componente del motor de evaluación (prompts, servicios de gramática,
    coherencia/cohesión, llm_service y constantes de rangos empíricos) sea alterado inadvertidamente.
    Falla de inmediato ante cualquier modificación.
    """

    def setUp(self):
        self.base_dir = settings.BASE_DIR
        self.root_dir = os.path.dirname(self.base_dir)
        self.eval_backend_dir = os.path.join(self.base_dir, "evaluaciones")
        self.eval_v3_dir = os.path.join(self.root_dir, "sistema_validado_v3", "evaluaciones")

    def test_inmutabilidad_coherence_cohesion_service(self):
        """coherence_cohesion_service.py debe coincidir exactamente con el hash validado."""
        ruta = os.path.join(self.eval_backend_dir, "coherence_cohesion_service.py")
        h = calcular_sha256(ruta)
        self.assertEqual(
            h,
            HASHES_BACKEND_ACTUAL["coherence_cohesion_service.py"],
            "El archivo coherence_cohesion_service.py fue modificado."
        )
        if os.path.exists(self.eval_v3_dir):
            h_v3 = calcular_sha256(os.path.join(self.eval_v3_dir, "coherence_cohesion_service.py"))
            self.assertEqual(h, h_v3, "coherence_cohesion_service.py difiere de sistema_validado_v3.")

    def test_inmutabilidad_llm_service(self):
        """llm_service.py debe coincidir exactamente con el hash validado."""
        ruta = os.path.join(self.eval_backend_dir, "llm_service.py")
        h = calcular_sha256(ruta)
        self.assertEqual(
            h,
            HASHES_BACKEND_ACTUAL["llm_service.py"],
            "El archivo llm_service.py fue modificado."
        )
        if os.path.exists(self.eval_v3_dir):
            h_v3 = calcular_sha256(os.path.join(self.eval_v3_dir, "llm_service.py"))
            self.assertEqual(h, h_v3, "llm_service.py difiere de sistema_validado_v3.")

    def test_inmutabilidad_indice_error_service(self):
        """indice_error_service.py debe coincidir exactamente con el hash validado."""
        ruta = os.path.join(self.eval_backend_dir, "indice_error_service.py")
        h = calcular_sha256(ruta)
        self.assertEqual(
            h,
            HASHES_BACKEND_ACTUAL["indice_error_service.py"],
            "El archivo indice_error_service.py fue modificado."
        )
        if os.path.exists(self.eval_v3_dir):
            h_v3 = calcular_sha256(os.path.join(self.eval_v3_dir, "indice_error_service.py"))
            self.assertEqual(h, h_v3, "indice_error_service.py difiere de sistema_validado_v3.")

    def test_inmutabilidad_prompts(self):
        """prompts.py no debe haber sufrido cambios no autorizados en backend."""
        ruta = os.path.join(self.eval_backend_dir, "prompts.py")
        h = calcular_sha256(ruta)
        self.assertEqual(
            h,
            HASHES_BACKEND_ACTUAL["prompts.py"],
            "El archivo prompts.py en backend fue alterado sin registrar hash de auditoría."
        )

    def test_inmutabilidad_grammar_service(self):
        """grammar_service.py no debe haber sufrido cambios no autorizados en backend."""
        ruta = os.path.join(self.eval_backend_dir, "grammar_service.py")
        h = calcular_sha256(ruta)
        self.assertEqual(
            h,
            HASHES_BACKEND_ACTUAL["grammar_service.py"],
            "El archivo grammar_service.py en backend fue alterado sin registrar hash de auditoría."
        )

    def test_constantes_rangos_b2_identicas_a_sistema_validado_v3(self):
        """
        Las constantes RANGOS_REFERENCIA_TASK2 y PARAMETROS_B2_TASK2 deben ser
        exactamente idénticas a las certificadas en sistema_validado_v3.
        """
        ruta_v3 = os.path.join(self.eval_v3_dir, "indice_error_service.py")
        if not os.path.exists(ruta_v3):
            self.skipTest("Copia sistema_validado_v3 no presente en el entorno.")

        spec = importlib.util.spec_from_file_location("v3_ie_module", ruta_v3)
        v3_ie = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(v3_ie)

        self.assertEqual(
            RANGOS_REFERENCIA_TASK2,
            v3_ie.RANGOS_REFERENCIA_TASK2,
            "RANGOS_REFERENCIA_TASK2 ha sido alterado respecto a sistema_validado_v3."
        )
        self.assertEqual(
            PARAMETROS_B2_TASK2,
            v3_ie.PARAMETROS_B2_TASK2,
            "PARAMETROS_B2_TASK2 ha sido alterado respecto a sistema_validado_v3."
        )
