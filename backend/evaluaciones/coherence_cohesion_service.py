"""
backend/evaluaciones/coherence_cohesion_service.py
==================================================
Servicio de asignación y diagnóstico de bandas de Coherencia y Cohesión
según criterios MCER B2 y descriptores oficiales IELTS (Actividad 16).

Funcionalidades:
  1. Analizador estático de marcadores discursivos (linking words y conectores)
     clasificados por categorías funcionales (Adición, Contraste, Causa/Efecto,
     Ejemplificación, Secuencia y Conclusión).
  2. Métricas estructurales de coherencia: segmentación de párrafos, equilibrio
     y progresión temática.
  3. Asignación de bandas MCER/IELTS (1 a 9) mediante LLM calibrado:
     - banda_coherencia: Organización lógica global e ideas centrales por párrafo.
     - banda_cohesion: Variedad, precisión y fluidez de mecanismos cohesivos.
  4. Diagnóstico cualitativo y cuantitativo para retroalimentación docente/estudiante.
"""

import re
from typing import Any, Dict, List

from .llm_service import evaluar_ensayo, LLMEvaluationError

# ──────────────────────────────────────────────────────────────────────────────
# Catálogo de conectores discursivos (B2 / IELTS)
# ──────────────────────────────────────────────────────────────────────────────
CONECTORES_CATEGORIAS: Dict[str, List[str]] = {
    "contraste": [
        "however",
        "on the one hand",
        "on the other hand",
        "in contrast",
        "nevertheless",
        "nonetheless",
        "although",
        "even though",
        "whereas",
        "while",
        "despite",
        "in spite of",
        "on the contrary",
        "conversely",
    ],
    "adicion": [
        "furthermore",
        "moreover",
        "in addition",
        "additionally",
        "besides",
        "what is more",
        "not only",
        "as well as",
    ],
    "causa_efecto": [
        "therefore",
        "consequently",
        "as a result",
        "thus",
        "hence",
        "because of",
        "due to",
        "for this reason",
        "accordingly",
    ],
    "ejemplificacion": [
        "for example",
        "for instance",
        "in particular",
        "specifically",
        "to illustrate",
        "such as",
    ],
    "secuencia": [
        "firstly",
        "secondly",
        "thirdly",
        "finally",
        "to begin with",
        "first of all",
        "subsequently",
        "afterwards",
    ],
    "conclusion": [
        "in conclusion",
        "to sum up",
        "in summary",
        "to conclude",
        "overall",
        "all things considered",
    ],
}


def analizar_marcadores_discursivos(texto: str) -> Dict[str, Any]:
    """
    Analiza la presencia, frecuencia y variedad de marcadores discursivos
    en el texto del ensayo.

    Returns:
        dict con:
            - total_conectores: Cantidad total encontrada.
            - categorias_presentes: Lista de categorías utilizadas.
            - detalle_categorias: Conteo por cada categoría funcional.
            - conectores_encontrados: Lista de conectores específicos hallados.
            - tasa_por_100_palabras: Densidad de conectores.
    """
    if not texto or not texto.strip():
        return {
            "total_conectores": 0,
            "categorias_presentes": [],
            "detalle_categorias": {},
            "conectores_encontrados": [],
            "tasa_por_100_palabras": 0.0,
        }

    texto_lower = " " + re.sub(r"[^\w\s]", " ", texto.lower()) + " "
    palabras = texto.split()
    total_palabras = len(palabras)

    detalle: Dict[str, int] = {}
    encontrados: List[str] = []

    for categoria, conectores in CONECTORES_CATEGORIAS.items():
        conteo_cat = 0
        for conector in conectores:
            # Buscar el conector rodeado por espacios para evitar subcadenas falsas
            patron = rf"\b{re.escape(conector)}\b"
            matches = re.findall(patron, texto_lower)
            if matches:
                cant = len(matches)
                conteo_cat += cant
                encontrados.extend([conector] * cant)
        detalle[categoria] = conteo_cat

    total_conectores = sum(detalle.values())
    categorias_activas = [cat for cat, cant in detalle.items() if cant > 0]
    tasa = round((total_conectores / total_palabras) * 100, 2) if total_palabras > 0 else 0.0

    return {
        "total_conectores": total_conectores,
        "categorias_presentes": categorias_activas,
        "detalle_categorias": detalle,
        "conectores_encontrados": encontrados,
        "tasa_por_100_palabras": tasa,
    }


def analizar_estructura_parrafos(texto: str) -> Dict[str, Any]:
    """
    Analiza la estructura física y división de párrafos del ensayo.

    Returns:
        dict con:
            - total_parrafos: Cantidad de párrafos detectados.
            - palabras_por_parrafo: Lista con la longitud de cada párrafo.
            - estructura_adecuada_b2: True si tiene entre 4 y 5 párrafos bien distribuidos.
            - observaciones: Sugerencias estructurales.
    """
    if not texto or not texto.strip():
        return {
            "total_parrafos": 0,
            "palabras_por_parrafo": [],
            "estructura_adecuada_b2": False,
            "observaciones": "El texto está vacío.",
        }

    # Separar párrafos por saltos de línea dobles o múltiples
    bloques = [p.strip() for p in re.split(r"\n\s*\n", texto) if p.strip()]
    if len(bloques) <= 1:
        # Fallback si el usuario no usó doble salto pero usó salto simple con longitud suficiente
        lineas = [p.strip() for p in texto.split("\n") if len(p.strip().split()) >= 20]
        if len(lineas) > len(bloques):
            bloques = lineas

    total_parrafos = len(bloques)
    palabras_por_parrafo = [len(b.split()) for b in bloques]

    observaciones = []
    if total_parrafos < 3:
        observaciones.append("El ensayo no cuenta con suficientes párrafos (mínimo 3 o 4 recomendados: intro, desarrollo, conclusión).")
    elif total_parrafos in (4, 5):
        observaciones.append("Estructura de párrafos ideal para formato estándar B2 / IELTS (4-5 párrafos).")
    elif total_parrafos > 6:
        observaciones.append("Fragmentación excesiva de párrafos; agrupar ideas secundarias.")

    # Verificar balance (ningún párrafo menor a 15 palabras en desarrollo)
    parrafos_muy_cortos = sum(1 for p in palabras_por_parrafo if p < 15)
    if parrafos_muy_cortos > 0:
        observaciones.append(f"Se detectaron {parrafos_muy_cortos} párrafos con menos de 15 palabras (falta desarrollo).")

    estructura_adecuada = 3 <= total_parrafos <= 5 and parrafos_muy_cortos == 0

    return {
        "total_parrafos": total_parrafos,
        "palabras_por_parrafo": palabras_por_parrafo,
        "estructura_adecuada_b2": estructura_adecuada,
        "observaciones": " ".join(observaciones),
    }


def asignar_bandas_coherencia_cohesion(texto_ensayo: str) -> Dict[str, Any]:
    """
    Asigna las bandas MCER/IELTS (1 a 9) para Coherencia y Cohesión, integrando:
      - Análisis cuantitativo de marcadores discursivos.
      - Análisis de estructura y progresión de párrafos.
      - Evaluación cualitativa mediante Llama 3 8B.

    Returns:
        dict con:
            - banda_coherencia: int (1 - 9)
            - banda_cohesion: int (1 - 9)
            - justificacion_coherencia: str
            - justificacion_cohesion: str
            - analisis_discursivo: dict
            - analisis_estructura: dict
            - evaluacion_general_llm: dict
    """
    if not texto_ensayo or not texto_ensayo.strip():
        raise ValueError("El texto del ensayo no puede estar vacío.")

    # 1. Extracción de métricas discursivas y estructurales
    metricas_conectores = analizar_marcadores_discursivos(texto_ensayo)
    metricas_estructura = analizar_estructura_parrafos(texto_ensayo)

    # 2. Evaluación mediante LLM (Llama 3 8B)
    res_llm = evaluar_ensayo(texto_ensayo)

    banda_coherencia_raw = int(res_llm.get("banda_coherencia", 5))
    banda_cohesion_raw = int(res_llm.get("banda_cohesion", 5))

    just_coherencia = str(res_llm.get("justificacion_coherencia") or "").strip()
    just_cohesion = str(res_llm.get("justificacion_cohesion") or "").strip()

    # 3. Diagnóstico pedagógico y tope informativo (sin alterar el IE matemático validado)
    banda_coherencia_ajustada = banda_coherencia_raw
    banda_cohesion_ajustada = banda_cohesion_raw
    aviso_tope = None

    if metricas_estructura["total_parrafos"] <= 1 and banda_coherencia_raw > 5:
        banda_coherencia_ajustada = 4
        aviso_tope = "Your essay is a single block; divide it into paragraphs."
        just_coherencia = (
            "El ensayo carece de división en párrafos (bloque único). "
            f"Según los descriptores oficiales IELTS/MCER, la coherencia se limitaría en un examen a banda {banda_coherencia_ajustada}. "
            + (f"Detalle: {res_llm.get('justificacion_coherencia', '')}" if res_llm.get('justificacion_coherencia') else "")
        ).strip()

    if metricas_conectores["total_conectores"] == 0 and banda_cohesion_raw > 5:
        banda_cohesion_ajustada = 4
        just_cohesion = (
            "No se detectaron conectores discursivos formales para estructurar el argumento. "
            f"Según los descriptores oficiales IELTS/MCER, la cohesión se limitaría en un examen a banda {banda_cohesion_ajustada}. "
            + (f"Detalle: {res_llm.get('justificacion_cohesion', '')}" if res_llm.get('justificacion_cohesion') else "")
        ).strip()

    # Diagnósticos enriquecidos si no hubiesen justificaciones
    if not just_coherencia:
        if metricas_estructura["estructura_adecuada_b2"]:
            just_coherencia = (
                f"Presenta una organización sólida con {metricas_estructura['total_parrafos']} párrafos equilibrados "
                "y una clara progresión de ideas acorde al nivel B2."
            )
        else:
            just_coherencia = metricas_estructura["observaciones"]

    if not just_cohesion:
        cats_n = len(metricas_conectores["categorias_presentes"])
        tot_c = metricas_conectores["total_conectores"]
        if cats_n >= 3 and tot_c >= 5:
            just_cohesion = (
                f"Uso variado de recursos cohesivos ({tot_c} conectores detectados en {cats_n} categorías funcionales) "
                "favoreciendo la fluidez entre oraciones."
            )
        else:
            just_cohesion = (
                f"Uso limitado de marcadores discursivos ({tot_c} conectores). "
                "Se recomienda enriquecer el enlace de ideas con conectores de contraste y causa."
            )

    return {
        "banda_coherencia": banda_coherencia_raw,
        "banda_cohesion": banda_cohesion_raw,
        "banda_coherencia_raw": banda_coherencia_raw,
        "banda_cohesion_raw": banda_cohesion_raw,
        "banda_coherencia_ajustada": banda_coherencia_ajustada,
        "banda_cohesion_ajustada": banda_cohesion_ajustada,
        "aviso_tope": aviso_tope,
        "justificacion_coherencia": just_coherencia,
        "justificacion_cohesion": just_cohesion,
        "analisis_discursivo": metricas_conectores,
        "analisis_estructura": metricas_estructura,
        "evaluacion_general_llm": res_llm,
    }
