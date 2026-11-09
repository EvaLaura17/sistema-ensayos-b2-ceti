# backend/evaluaciones/__init__.py
from .grammar_service import GrammarServiceError, detectar_errores
from .llm_service import LLMEvaluationError, evaluar_ensayo
from .coherence_cohesion_service import (
    asignar_bandas_coherencia_cohesion,
    analizar_marcadores_discursivos,
    analizar_estructura_parrafos,
)
from .indice_error_service import (
    calcular_indice_error,
    interpretar_nivel_mcer,
    interpretar_nivel_mcer_obsoleta,
    interpretar_nivel_mcer_4_niveles_obsoleta,
    RANGOS_REFERENCIA_TASK2,
    VALIDO_PARA,
    NOTA_SOLAPAMIENTO,
    evaluar_ensayo_completo,
)
from .feedback_service import generar_retroalimentacion_por_criterio

__all__ = [
    "GrammarServiceError",
    "detectar_errores",
    "LLMEvaluationError",
    "evaluar_ensayo",
    "asignar_bandas_coherencia_cohesion",
    "analizar_marcadores_discursivos",
    "analizar_estructura_parrafos",
    "calcular_indice_error",
    "interpretar_nivel_mcer",
    "interpretar_nivel_mcer_obsoleta",
    "interpretar_nivel_mcer_4_niveles_obsoleta",
    "RANGOS_REFERENCIA_TASK2",
    "VALIDO_PARA",
    "NOTA_SOLAPAMIENTO",
    "evaluar_ensayo_completo",
    "generar_retroalimentacion_por_criterio",
]
