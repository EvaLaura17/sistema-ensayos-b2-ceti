"""
backend/evaluaciones/feedback_service.py
=========================================
Módulo de Retroalimentación Pedagógica por Criterio (Actividad 18).

Genera retroalimentación diagnóstica y formativa en inglés sencillo (B1-B2)
sin requerir llamadas adicionales al LLM, combinando:
  1. Task Response: conteo de palabras vs mínimo de 250 + comentario general existente.
  2. Coherence and Cohesion: estructura de párrafos, conectores usados por categoría en inglés,
     categorías que faltan, y 1-2 consejos generados por reglas.
  3. Lexical Resource: número de errores, hasta 5 ejemplos válidos {fragment, suggestion, message}
     con formato "Did you mean...?" y consejo dependiente del status.
  4. Grammar: número de errores, ejemplos válidos, reporte de incidencias del verificador automático
     con advertencia obligatoria ("The automatic checker cannot find every error; ask your teacher to review your essay"),
     consejo dependiente del status y hasta 3 consejos de estilo.
  5. Separación clara entre 'student_feedback' (sin z-scores numéricos) e 'internal_metrics' (con z-scores y componentes).
"""

from typing import Any, Dict, List, Optional
from django.conf import settings
from .coherence_cohesion_service import CONECTORES_CATEGORIAS
from .grammar_service import normalizar_espacios_texto
from .indice_error_service import PARAMETROS_B2_TASK2_V2_AMP, AVISO_ORIENTATIVO


# Traducción de categorías discursivas al inglés estándar
MAPA_CATEGORIAS_INGLES: Dict[str, str] = {
    "contraste": "contrast",
    "adicion": "addition",
    "causa_efecto": "cause_and_effect",
    "ejemplificacion": "exemplification",
    "secuencia": "sequence",
    "conclusion": "conclusion",
}


def _determinar_status_z(z_val: float) -> str:
    """
    Determina el estatus de desempeño en inglés sencillo según la distancia tipificada (Z):
      - z >= 1.0: tasa de error alta frente a B2 -> "below B2 reference range"
      - -1.0 <= z < 1.0: variabilidad típica de B2 -> "within B2 reference range"
      - z < -1.0: control significativamente superior a B2 -> "above B2 reference range"
    """
    if z_val >= 1.0:
        return "below B2 reference range"
    elif z_val <= -1.0:
        return "above B2 reference range"
    else:
        return "within B2 reference range"


def _formatear_sugerencia_did_you_mean(sugerencias: List[str]) -> str:
    """
    Formatea hasta 3 sugerencias con la estructura 'Did you mean...?'.
    """
    if not sugerencias:
        return "No automatic suggestion available."

    sug_limpias = [str(s).strip() for s in sugerencias if str(s).strip()]
    if not sug_limpias:
        return "No automatic suggestion available."

    sug_3 = sug_limpias[:3]
    if len(sug_3) == 1:
        return f"Did you mean '{sug_3[0]}'?"
    elif len(sug_3) == 2:
        return f"Did you mean '{sug_3[0]}' or '{sug_3[1]}'?"
    else:
        return f"Did you mean '{sug_3[0]}', '{sug_3[1]}', or '{sug_3[2]}'?"


def _extraer_fragmento_seguro(texto: str, item: Dict[str, Any]) -> str:
    """
    Extrae el fragmento textual del error a partir del texto y las coordenadas (offset, longitud),
    con fallback al contexto si no están disponibles. Se normaliza el texto para coincidir
    exactamente con los offsets generados por LanguageTool en v2 ampliada.
    """
    texto_norm = normalizar_espacios_texto(texto) if texto else ""
    offset = item.get("offset")
    longitud = item.get("longitud", 0)
    if offset is not None and longitud and longitud > 0 and 0 <= offset < len(texto_norm):
        frag = texto_norm[offset : offset + longitud]
        if frag and frag.strip():
            return frag.strip()

    ctx = item.get("contexto", "")
    if ctx and isinstance(ctx, str):
        ctx_limpio = ctx.replace("...", "").strip()
        if ctx_limpio:
            return ctx_limpio
    return ""


def _filtrar_ejemplos(
    texto: str,
    incidencias: List[Dict[str, Any]],
    max_ejemplos: int = 5
) -> List[Dict[str, str]]:
    """
    Filtra hasta `max_ejemplos` incidencias distintas, omitiendo:
      - Fragmentos vacíos o compuestos únicamente de espacios.
      - Reglas de espacios en blanco.
      - Duplicados idénticos de fragmento y mensaje.
    Retorna diccionarios con claves en inglés: 'fragment', 'suggestion', 'message'.
    """
    ejemplos: List[Dict[str, str]] = []
    vistos = set()

    for item in incidencias:
        regla = str(item.get("regla", "") or "")
        if "SPACE" in regla or "WHITESPACE" in regla:
            continue

        frag = _extraer_fragmento_seguro(texto, item)
        if not frag or not frag.strip():
            continue

        msg = str(item.get("mensaje", "") or "").strip()
        suggs = item.get("sugerencias", []) or []
        sug_txt = _formatear_sugerencia_did_you_mean(suggs)

        clave_duplicado = (frag.lower(), msg.lower())
        if clave_duplicado in vistos:
            continue
        vistos.add(clave_duplicado)

        ejemplos.append({
            "fragment": frag,
            "suggestion": sug_txt,
            "message": msg,
        })

        if len(ejemplos) >= max_ejemplos:
            break

    return ejemplos


def _generar_consejo_status(criterio: str, status: str, extra_info: Optional[Dict[str, Any]] = None) -> str:
    """
    Genera el consejo pedagógico principal en función del status asignado,
    no del conteo de errores.
    """
    extra = extra_info or {}

    if criterio == "task_response":
        min_words = extra.get("minimum_required", getattr(settings, 'ENSAYO_MIN_PALABRAS', 150) if 'settings' in globals() else 150)
        if status == "below B2 reference range":
            return (
                f"Your essay does not meet the minimum length of {min_words} words. "
                "Make sure to fully address all parts of the question and expand your arguments with relevant examples."
            )
        elif status == "above B2 reference range":
            return (
                "Your essay offers comprehensive development. "
                "Ensure that all extended paragraphs remain directly focused on the main thesis without wandering."
            )
        else:
            return (
                "Your essay satisfies the required length. "
                "Continue developing your central points with clear reasoning and specific supporting evidence."
            )

    elif criterio == "coherence_and_cohesion":
        if status == "below B2 reference range":
            return (
                "Discourse organization needs improvement. "
                "Structure your essay into 4 or 5 separate paragraphs and use clear transition words to guide the reader."
            )
        elif status == "above B2 reference range":
            return (
                "Discourse flow and transitions are strong and natural. "
                "Continue using varied sentence beginnings and cohesive referencing to link complex arguments."
            )
        else:
            return (
                "Paragraph organization and flow are consistent with the B2 level. "
                "Aim to use transition markers naturally across paragraph boundaries rather than repeating basic connectors."
            )

    elif criterio == "lexical_resource":
        if status == "below B2 reference range":
            return (
                "Vocabulary errors are above the typical B2 benchmark. "
                "Focus on accurate spelling of topic-related vocabulary and double-check word formations before finishing."
            )
        elif status == "above B2 reference range":
            return (
                "Lexical errors are very low, showing solid vocabulary command. "
                "Continue expanding academic collocations and using precise terminology for abstract concepts."
            )
        else:
            return (
                "Vocabulary usage is appropriate for B2. "
                "Pay attention to correct preposition choices in collocations and verify spelling of less frequent terms."
            )

    elif criterio == "grammar":
        num_err = extra.get("error_count", 0)
        noun_issues = "issue" if num_err == 1 else "issues"
        aviso_checker = (
            f"The automatic checker detected {num_err} grammatical {noun_issues}. "
            "The automatic checker cannot find every error; ask your teacher to review your essay."
        )

        if status == "below B2 reference range":
            return (
                f"Grammar performance is currently below the B2 reference range. "
                f"Focus on sentence boundaries, subject-verb agreement, and verb tense consistency. {aviso_checker}"
            )
        elif status == "above B2 reference range":
            return (
                f"Grammar performance is above the B2 reference range with very few detected slips. {aviso_checker}"
            )
        else:
            return (
                f"Grammar performance is within the expected B2 reference range. "
                f"Review complex sentence structures and punctuation carefully. {aviso_checker}"
            )

    return "Continue practicing to strengthen this area."


def _generar_consejos_coherencia_cohesion_reglas(
    total_parrafos: int,
    missing_categories_en: List[str],
    tasa_conectores: float,
) -> List[str]:
    """Genera 1 o 2 consejos prácticos basados en reglas para Coherence and Cohesion."""
    consejos: List[str] = []

    # 1. Consejo de estructura física
    if total_parrafos < 3:
        consejos.append(
            "Divide your essay into 4 or 5 distinct paragraphs: an introduction, two or three body paragraphs with separate arguments, and a conclusion."
        )
    elif total_parrafos > 6:
        consejos.append(
            "Avoid excessive paragraph splitting; combine related secondary points into 4 or 5 cohesive paragraphs."
        )

    # 2. Consejo según categorías en inglés ausentes
    if "contrast" in missing_categories_en and len(consejos) < 2:
        consejos.append(
            "Use contrast linking words (such as 'however', 'on the other hand', or 'although') to balance different viewpoints."
        )
    elif "conclusion" in missing_categories_en and len(consejos) < 2:
        consejos.append(
            "Add a clear concluding transition (such as 'in conclusion' or 'to sum up') at the start of your final paragraph."
        )
    elif "cause_and_effect" in missing_categories_en and len(consejos) < 2:
        consejos.append(
            "Include cause-and-effect transitions (such as 'therefore', 'consequently', or 'as a result') to connect reasons with outcomes."
        )
    elif "exemplification" in missing_categories_en and len(consejos) < 2:
        consejos.append(
            "Support your main points with concrete examples using phrases like 'for example' or 'for instance'."
        )

    # 3. Fallback positivo si tiene buena estructura y variedad
    if not consejos:
        if tasa_conectores < 2.0:
            consejos.append(
                "Try incorporating a slightly broader variety of linking words to connect sentences smoothly."
            )
        else:
            consejos.append(
                "Good range of linking devices; make sure connectors are placed smoothly without overusing them at sentence beginnings."
            )

    return consejos[:2]


def generar_retroalimentacion_por_criterio(
    texto_ensayo: str,
    total_palabras: int,
    analisis_errores: Dict[str, Any],
    analisis_discursivo: Dict[str, Any],
    analisis_estructura: Dict[str, Any],
    desglose_ie: Dict[str, Any],
    comentario_general_llm: str = "",
    task_response_score: Optional[float] = None,
) -> Dict[str, Any]:
    """
    Construye la retroalimentación diagnóstica separando:
      - student_feedback: Información clara, sin z-scores numéricos, con status y consejos pedagógicos.
      - internal_metrics: Z-scores y componentes numéricos para uso del sistema/docente.
    """
    texto = texto_ensayo or ""

    # Extraer componentes e_g, e_l, e_ch, e_co
    e_g = float(desglose_ie.get("e_g", desglose_ie.get("v_eg", 0.0)))
    e_l = float(desglose_ie.get("e_l", desglose_ie.get("v_el", 0.0)))
    e_ch = float(desglose_ie.get("e_ch", desglose_ie.get("v_ech", 0.0)))
    e_co = float(desglose_ie.get("e_co", desglose_ie.get("v_eco", 0.0)))

    # Z-scores individuales frente a B2 Task 2 v2 ampliada
    p_b2 = PARAMETROS_B2_TASK2_V2_AMP
    z_g = round((e_g - p_b2["Gramática"]["media"]) / p_b2["Gramática"]["desviacion_estandar"], 2)
    z_l = round((e_l - p_b2["Léxico"]["media"]) / p_b2["Léxico"]["desviacion_estandar"], 2)
    z_ch = round((e_ch - p_b2["Cohesión"]["media"]) / p_b2["Cohesión"]["desviacion_estandar"], 2)
    z_co = round((e_co - p_b2["Coherencia"]["media"]) / p_b2["Coherencia"]["desviacion_estandar"], 2)

    # Z combinado para Coherence and Cohesion
    z_cc = round((z_ch + z_co) / 2.0, 2)
    z_cc_max = max(z_ch, z_co)

    # -------------------------------------------------------------------------
    # 1. Task Response
    # -------------------------------------------------------------------------
    minimo_palabras = getattr(settings, 'ENSAYO_MIN_PALABRAS', 150)
    cumple_longitud = total_palabras >= minimo_palabras
    if cumple_longitud:
        aviso_longitud = None
        status_tr = "within B2 reference range"
    else:
        aviso_longitud = (
            f"Warning: Your essay has {total_palabras} words, which is below the {minimo_palabras}-word minimum for CETI B2. "
            "Make sure to develop your ideas fully to meet the length requirement."
        )
        status_tr = "below B2 reference range"

    consejo_tr = _generar_consejo_status("task_response", status_tr, {"minimum_required": minimo_palabras})

    task_response_student = {
        "status": status_tr,
        "word_count": total_palabras,
        "minimum_required": minimo_palabras,
        "meets_minimum_length": cumple_longitud,
        "length_warning": aviso_longitud,
        "general_comment": (comentario_general_llm or "Essay evaluated according to CETI MCER B2 criteria.").strip(),
        "advice": consejo_tr,
    }

    # -------------------------------------------------------------------------
    # 2. Coherence and Cohesion (un solo bloque, categorías en inglés)
    # -------------------------------------------------------------------------
    total_parrafos = analisis_estructura.get("total_parrafos", 0)
    palabras_por_parrafo = analisis_estructura.get("palabras_por_parrafo", [])
    estructura_b2 = analisis_estructura.get("estructura_adecuada_b2", False)

    conectores_detalle_es = analisis_discursivo.get("detalle_categorias", {})
    # Traducir detalle de conectores a inglés
    conectores_detalle_en: Dict[str, int] = {}
    for cat_es, count in conectores_detalle_es.items():
        cat_en = MAPA_CATEGORIAS_INGLES.get(cat_es, cat_es)
        conectores_detalle_en[cat_en] = count

    # Categorías ausentes en inglés
    categorias_faltantes_en = [
        MAPA_CATEGORIAS_INGLES[cat_es]
        for cat_es in CONECTORES_CATEGORIAS.keys()
        if conectores_detalle_es.get(cat_es, 0) == 0
    ]

    tasa_con = float(analisis_discursivo.get("tasa_por_100_palabras", 0.0))

    consejos_cc_reglas = _generar_consejos_coherencia_cohesion_reglas(
        total_parrafos=total_parrafos,
        missing_categories_en=categorias_faltantes_en,
        tasa_conectores=tasa_con,
    )

    if total_parrafos <= 1:
        comentario_estr = "Your essay is a single block; divide it into paragraphs."
    elif 3 <= total_parrafos <= 5:
        comentario_estr = f"Good paragraph division with {total_parrafos} paragraphs."
    else:
        comentario_estr = f"{total_parrafos} paragraphs detected. Aim for 4 to 5 well-balanced paragraphs."

    status_cc = _determinar_status_z(z_cc)

    coherence_cohesion_student = {
        "status": status_cc,
        "paragraph_structure": {
            "total_paragraphs": total_parrafos,
            "words_per_paragraph": palabras_por_parrafo,
            "is_appropriate_b2": estructura_b2,
            "comment": comentario_estr,
            "warning": "Your essay is a single block; divide it into paragraphs." if total_parrafos <= 1 else None,
        },
        "connectors_by_category": conectores_detalle_en,
        "missing_categories": categorias_faltantes_en,
        "advice": consejos_cc_reglas,
    }

    # -------------------------------------------------------------------------
    # 3. Lexical Resource (claves en inglés: fragment, suggestion, message)
    # -------------------------------------------------------------------------
    detalle_todos = analisis_errores.get("detalle", [])
    incidencias_lex = [it for it in detalle_todos if it.get("tipo") == "lexico" and not it.get("es_consejo")]
    num_errores_lex = analisis_errores.get("errores_lexicos", len(incidencias_lex))
    ejemplos_lex = _filtrar_ejemplos(texto, incidencias_lex, max_ejemplos=5)

    status_lex = _determinar_status_z(z_l)
    consejo_lex = _generar_consejo_status("lexical_resource", status_lex)

    lexical_resource_student = {
        "status": status_lex,
        "error_count": num_errores_lex,
        "examples": ejemplos_lex,
        "advice": consejo_lex,
    }

    # -------------------------------------------------------------------------
    # 4. Grammar (con advertencia obligatoria y consejo basado en status)
    # -------------------------------------------------------------------------
    incidencias_gram = [it for it in detalle_todos if it.get("tipo") == "gramatical" and not it.get("es_consejo")]
    num_errores_gram = analisis_errores.get("errores_gramaticales", len(incidencias_gram))
    ejemplos_gram = _filtrar_ejemplos(texto, incidencias_gram, max_ejemplos=5)

    # Consejos de estilo (hasta 3) con claves en inglés
    consejos_estilo_raw = analisis_errores.get("consejos_estilo", [])
    consejos_estilo_formateados: List[Dict[str, str]] = []
    vistos_estilo = set()

    for cs in consejos_estilo_raw:
        regla_cs = str(cs.get("regla", "") or "")
        msg_cs = str(cs.get("mensaje", "") or "").strip()
        clave_estilo = (regla_cs, msg_cs)
        if clave_estilo in vistos_estilo:
            continue
        vistos_estilo.add(clave_estilo)

        frag_cs = _extraer_fragmento_seguro(texto, cs)
        consejos_estilo_formateados.append({
            "rule": regla_cs or "STYLE_SUGGESTION",
            "message": msg_cs,
            "fragment": frag_cs if frag_cs else "Punctuation/Style",
        })
        if len(consejos_estilo_formateados) >= 3:
            break

    status_gram = _determinar_status_z(z_g)
    consejo_gram = _generar_consejo_status(
        "grammar", status_gram, extra_info={"error_count": num_errores_gram}
    )

    grammar_student = {
        "status": status_gram,
        "error_count": num_errores_gram,
        "examples": ejemplos_gram,
        "advice": consejo_gram,
        "style_tips": consejos_estilo_formateados,
    }

    # -------------------------------------------------------------------------
    # Priorities (máximo 2 áreas con z >= 1.0, o "no clear weakness")
    # -------------------------------------------------------------------------
    candidatos_prioridad = []
    if z_l >= 1.0:
        candidatos_prioridad.append(("lexical_resource", z_l))
    if z_g >= 1.0:
        candidatos_prioridad.append(("grammar", z_g))
    if z_cc_max >= 1.0:
        candidatos_prioridad.append(("coherence_and_cohesion", z_cc_max))
    if not cumple_longitud:
        candidatos_prioridad.append(("task_response (underlength)", 2.0))

    candidatos_prioridad.sort(key=lambda x: x[1], reverse=True)

    if candidatos_prioridad:
        priorities = [area for area, _ in candidatos_prioridad[:2]]
    else:
        priorities = ["no clear weakness"]

    # -------------------------------------------------------------------------
    # Ensamblado: Separación entre student_feedback e internal_metrics
    # -------------------------------------------------------------------------
    student_feedback = {
        "task_response": task_response_student,
        "coherence_and_cohesion": coherence_cohesion_student,
        "lexical_resource": lexical_resource_student,
        "grammar": grammar_student,
        "priorities": priorities,
        "aviso": "For guidance only, this is not an official score.",
    }

    internal_metrics = {
        "z_scores": {
            "grammar": z_g,
            "lexical_resource": z_l,
            "cohesion": z_ch,
            "coherence": z_co,
            "coherence_and_cohesion": z_cc,
        },
        "componentes_error": {
            "e_g": round(e_g, 4),
            "e_l": round(e_l, 4),
            "e_ch": round(e_ch, 4),
            "e_co": round(e_co, 4),
        },
        "priorities": priorities,
    }

    return {
        # Objeto que verá el estudiante (sin z-scores numéricos)
        "student_feedback": student_feedback,
        # Objeto interno con métricas diagnósticas y z-scores
        "internal_metrics": internal_metrics,
        # Claves de nivel superior para compatibilidad con código existente
        "retroalimentacion_por_criterio": {
            "task_response": task_response_student,
            "coherence_and_cohesion": coherence_cohesion_student,
            "lexical_resource": lexical_resource_student,
            "grammar": grammar_student,
        },
        "priorities": priorities,
        "aviso": AVISO_ORIENTATIVO,
    }
