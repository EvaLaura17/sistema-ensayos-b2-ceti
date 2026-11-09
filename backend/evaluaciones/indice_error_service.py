"""
backend/evaluaciones/indice_error_service.py
============================================
Servicio para el Cálculo del Índice de Error (IE) compuesto (Actividad 17).
Alineado estrictamente con la Figura 1.2 y la formulación metodológica de la tesis.

Formulación Matemática (Figura 1.2):
  El Índice de Error (IE) evalúa la calidad general de un ensayo integrando cuatro
  dimensiones lingüísticas fundamentales con pesos fijos del 25% (0.25):

    1. Error Gramatical Normalizado:
       e_g  = MIN(1.0, E_g / (N * k))

    2. Error Léxico Normalizado:
       e_l  = MIN(1.0, E_l / (N * k))

    3. Error de Cohesión (inversión de escala IELTS/MCER 1-9):
       e_ch = (9.0 - B_ch) / 8.0

    4. Error de Coherencia (inversión de escala IELTS/MCER 1-9):
       e_co = (9.0 - B_co) / 8.0

    Índice de Error Compuesto:
       IE = 0.25 * e_g + 0.25 * e_l + 0.25 * e_ch + 0.25 * e_co

Parámetros:
    - E_g: Errores gramaticales detectados por LanguageTool.
    - E_l: Errores léxicos detectados por LanguageTool.
    - N: Total de palabras escritas en el ensayo.
    - k: Umbral de calibración de densidad de error (0.08 = 8 errores / 100 palabras).
    - B_ch: Banda de cohesión asignada (1 a 9).
    - B_co: Banda de coherencia asignada (1 a 9).
"""

from typing import Any, Dict


# ──────────────────────────────────────────────────────────────────────────────
# Rangos de referencia empíricos (3 niveles, N=113 ensayos Task 2 IELTS)
# ──────────────────────────────────────────────────────────────────────────────
# Rangos de referencia empíricos (v3 FINAL, N=113 ensayos Task 2 IELTS)
# ──────────────────────────────────────────────────────────────────────────────
RANGOS_REFERENCIA_TASK2: Dict[str, Dict[str, Any]] = {
    "B1 o inferior": {
        "media": 0.3343,
        "desviacion_estandar": 0.0954,
        "rango_min": round(0.3343 - 0.0954, 4),  # 0.2389
        "rango_max": round(0.3343 + 0.0954, 4),  # 0.4297
        "etiqueta": "B1 o inferior",
        "n": 27,
    },
    "B2": {
        "media": 0.2553,
        "desviacion_estandar": 0.0670,
        "rango_min": round(0.2553 - 0.0670, 4),  # 0.1883
        "rango_max": round(0.2553 + 0.0670, 4),  # 0.3223
        "etiqueta": "B2",
        "n": 35,
    },
    "C1 o superior": {
        "media": 0.1896,
        "desviacion_estandar": 0.0547,
        "rango_min": round(0.1896 - 0.0547, 4),  # 0.1349
        "rango_max": round(0.1896 + 0.0547, 4),  # 0.2443
        "etiqueta": "C1 o superior",
        "n": 51,
    },
}

# Rangos v2 ampliada conservados por trazabilidad y auditoría
RANGOS_REFERENCIA_TASK2_V2_AMP_OBSOLETA: Dict[str, Dict[str, Any]] = {
    "B1 o inferior": {"media": 0.3453, "desviacion_estandar": 0.0969, "n": 27, "etiqueta": "B1 o inferior"},
    "B2": {"media": 0.2625, "desviacion_estandar": 0.0741, "n": 35, "etiqueta": "B2"},
    "C1 o superior": {"media": 0.2011, "desviacion_estandar": 0.0583, "n": 51, "etiqueta": "C1 o superior"},
}

# Rangos v1 conservados por compatibilidad retrospectiva y auditoría
RANGOS_REFERENCIA_TASK2_V1_OBSOLETA: Dict[str, Dict[str, Any]] = {
    "B1 o inferior": {"media": 0.4717, "desviacion_estandar": 0.1198, "n": 27, "etiqueta": "B1 o inferior"},
    "B2": {"media": 0.3929, "desviacion_estandar": 0.0912, "n": 35, "etiqueta": "B2"},
    "C1 o superior": {"media": 0.3077, "desviacion_estandar": 0.0938, "n": 51, "etiqueta": "C1 o superior"},
}

# Parámetros empíricos del benchmark B2 (n=35, Task 2 IELTS, v3 FINAL)
PARAMETROS_B2_TASK2: Dict[str, Dict[str, float]] = {
    "Gramática": {"media": 0.0731, "desviacion_estandar": 0.0730},
    "Léxico": {"media": 0.2089, "desviacion_estandar": 0.1990},
    "Cohesión": {"media": 0.4321, "desviacion_estandar": 0.0632},
    "Coherencia": {"media": 0.3071, "desviacion_estandar": 0.0632},
}
PARAMETROS_B2_TASK2_V3 = PARAMETROS_B2_TASK2

# Parámetros v2 ampliada conservados como obsoletos
PARAMETROS_B2_TASK2_V2_AMP_OBSOLETA: Dict[str, Dict[str, float]] = {
    "Gramática": {"media": 0.0749, "desviacion_estandar": 0.0728},
    "Léxico": {"media": 0.2358, "desviacion_estandar": 0.2241},
    "Cohesión": {"media": 0.4321, "desviacion_estandar": 0.0632},
    "Coherencia": {"media": 0.3071, "desviacion_estandar": 0.0632},
}
PARAMETROS_B2_TASK2_V2_AMP = PARAMETROS_B2_TASK2


# Rangos anteriores de 4 niveles (C1/C2 separados) conservados por trazabilidad
RANGOS_REFERENCIA_TASK2_4_NIVELES_OBSOLETA: Dict[str, Dict[str, Any]] = {
    "B1": {"media": 0.472, "desviacion_estandar": 0.120, "etiqueta": "B1 o inferior"},
    "B2": {"media": 0.393, "desviacion_estandar": 0.091, "etiqueta": "B2"},
    "C1": {"media": 0.328, "desviacion_estandar": 0.097, "etiqueta": "C1"},
    "C2": {"media": 0.247, "desviacion_estandar": 0.050, "etiqueta": "C2"},
}

AVISO_ORIENTATIVO: str = "orientativo, no es una calificación oficial"
VALIDO_PARA: str = "ensayos argumentativos (Task 2)"
NOTA_SOLAPAMIENTO: str = (
    "Los rangos de los niveles se solapan; "
    "el índice refleja una tendencia continua y no una frontera excluyente."
)


def interpretar_nivel_mcer_obsoleta(indice_error: float) -> Dict[str, str]:
    """
    [OBSOLETA / DEPRECATED]
    Versión anterior basada en cortes duros discretos (derivados de n=55).
    Se conserva únicamente por trazabilidad retrospectiva y compatibilidad de archivo.

    Cortes anteriores:
      - IE <= 0.2800: C2
      - 0.2800 < IE <= 0.3600: C1
      - 0.3600 < IE <= 0.4900: B2
      - IE > 0.4900: B1 o inferior
    """
    if indice_error <= 0.2800:
        return {
            "nivel": "C2",
            "estado": "SUPERADO",
            "descripcion": "El ensayo demuestra precisión y madurez discursiva sobresaliente, superando ampliamente el estándar B2.",
            "fuente_cortes": "derivados de n=55 (obsoleta)",
        }
    elif indice_error <= 0.3600:
        return {
            "nivel": "C1",
            "estado": "SUPERADO",
            "descripcion": "El ensayo supera el estándar B2 con solidez gramatical, léxica y discursiva avanzada.",
            "fuente_cortes": "derivados de n=55 (obsoleta)",
        }
    elif indice_error <= 0.4900:
        return {
            "nivel": "B2",
            "estado": "ALCANZADO",
            "descripcion": "Cumple los descriptores del nivel B2: argumentos coherentes, control gramatical y léxico funcional.",
            "fuente_cortes": "derivados de n=55 (obsoleta)",
        }
    else:
        return {
            "nivel": "B1 o inferior",
            "estado": "NO_ALCANZADO",
            "descripcion": "Nivel por debajo de B2. Densidad elevada de fallas gramaticales/léxicas o estructura discursiva insuficiente.",
            "fuente_cortes": "derivados de n=55 (obsoleta)",
        }


# Alias de compatibilidad retrospectiva
interpretar_nivel_mcer_cortes_duros = interpretar_nivel_mcer_obsoleta


def interpretar_nivel_mcer_4_niveles_obsoleta(indice_error: float) -> Dict[str, Any]:
    """
    [OBSOLETA / DEPRECATED]
    Versión previa de 4 niveles con C1 y C2 separados.
    Conservada para auditoría y compatibilidad retrospectiva.
    """
    ie = round(float(indice_error), 4)
    candidatos = []
    for cod, datos in RANGOS_REFERENCIA_TASK2_4_NIVELES_OBSOLETA.items():
        dist = abs(ie - datos["media"])
        candidatos.append((dist, cod, datos["etiqueta"], datos["media"]))
    candidatos.sort(key=lambda x: x[0])
    dist_min, cod_cercano, etiqueta_cercana, media_cercana = candidatos[0]
    return {
        "indice_error": ie,
        "rangos_referencia": RANGOS_REFERENCIA_TASK2_4_NIVELES_OBSOLETA,
        "nivel_cercano": etiqueta_cercana,
        "nivel": etiqueta_cercana,
        "distancia_a_media": round(dist_min, 4),
        "aviso": AVISO_ORIENTATIVO,
        "fuente": "113 ensayos Task 2 (4 niveles, obsoleta)",
    }


def interpretar_nivel_mcer(indice_error: float) -> Dict[str, Any]:
    """
    Interpreta el Índice de Error (IE) frente a TRES niveles de referencia empíricos
    calculados sobre los 113 ensayos argumentativos (Task 2) del corpus IELTS:
      - 'B1 o inferior' : media 0.4717, DE 0.1198 (n=27)
      - 'B2'            : media 0.3929, DE 0.0912 (n=35)
      - 'C1 o superior' : media 0.3077, DE 0.0938 (n=51)

    Retorna:
      1. indice_error: valor numérico del IE.
      2. rangos_referencia: diccionario con las medias y desvíos estándar de los 3 niveles.
      3. nivel_cercano (y nivel): el nivel cuya media está más cerca del IE.
      4. aviso: 'orientativo, no es una calificación oficial'.
      5. valido_para: 'ensayos argumentativos (Task 2)'.
      6. nota_solapamiento: texto que aclara el solapamiento mutuo entre rangos de niveles.
    """
    ie = round(float(indice_error), 4)

    # Identificar el nivel cuya media empírica está más cercana al IE
    candidatos = []
    for cod, datos in RANGOS_REFERENCIA_TASK2.items():
        dist = abs(ie - datos["media"])
        candidatos.append((dist, cod, datos["etiqueta"], datos["media"]))

    candidatos.sort(key=lambda x: (round(x[0], 6), x[1]))
    dist_min, cod_cercano, etiqueta_cercana, media_cercana = candidatos[0]

    return {
        "indice_error": ie,
        "rangos_referencia": RANGOS_REFERENCIA_TASK2,
        "nivel_cercano": etiqueta_cercana,
        "nivel": etiqueta_cercana,  # Mantiene compatibilidad con serializadores existentes
        "distancia_a_media": round(dist_min, 4),
        "aviso": AVISO_ORIENTATIVO,
        "valido_para": VALIDO_PARA,
        "nota_solapamiento": NOTA_SOLAPAMIENTO,
        "descripcion": (
            f"El Índice de Error ({ie:.4f}) se sitúa más cercano a la media empírica de "
            f"'{etiqueta_cercana}' (media: {media_cercana:.4f}). "
            f"{AVISO_ORIENTATIVO}. {NOTA_SOLAPAMIENTO}"
        ),
        "fuente": "113 ensayos Task 2 IELTS (media ± 1 DE, n=113)",
    }


def calcular_indice_error(
    errores_gramaticales: int,
    errores_lexicos: int,
    banda_cohesion: int,
    banda_coherencia: int,
    total_palabras: int,
    k_umbral: float = 0.08,
) -> Dict[str, Any]:
    """
    Calcula el Índice de Error compuesto según la formulación exacta de la Figura 1.2:
      IE = 0.25 * e_g + 0.25 * e_l + 0.25 * e_ch + 0.25 * e_co
    """
    if total_palabras <= 0:
        return {
            "indice_error": 1.0,
            "desglose": {
                "e_g": 1.0,
                "e_l": 1.0,
                "e_ch": 1.0,
                "e_co": 1.0,
                "aporte_gramatical": 0.25,
                "aporte_lexico": 0.25,
                "aporte_cohesion": 0.25,
                "aporte_coherencia": 0.25,
            },
            "area_mayor_error": "Longitud Insuficiente",
            "interpretacion": interpretar_nivel_mcer(1.0),
        }

    denominador = total_palabras * k_umbral

    e_g = min(1.0, errores_gramaticales / denominador) if denominador > 0 else 1.0
    e_l = min(1.0, errores_lexicos / denominador) if denominador > 0 else 1.0

    b_ch = max(1, min(9, int(banda_cohesion)))
    b_co = max(1, min(9, int(banda_coherencia)))

    e_ch = (9.0 - b_ch) / 8.0
    e_co = (9.0 - b_co) / 8.0

    aporte_eg = 0.25 * e_g
    aporte_el = 0.25 * e_l
    aporte_ech = 0.25 * e_ch
    aporte_eco = 0.25 * e_co

    indice = round(aporte_eg + aporte_el + aporte_ech + aporte_eco, 4)

    # Distancia tipificada (Z-scores) frente al estándar B2 (n=35, Task 2, v3 FINAL)
    z_scores = {}
    candidatos_debilidad = []
    for comp_nombre, v_comp in [
        ("Gramática", e_g),
        ("Léxico", e_l),
        ("Cohesión", e_ch),
        ("Coherencia", e_co),
    ]:
        m_b2 = PARAMETROS_B2_TASK2[comp_nombre]["media"]
        s_b2 = PARAMETROS_B2_TASK2[comp_nombre]["desviacion_estandar"]
        z_val = round((v_comp - m_b2) / s_b2, 4) if s_b2 > 0 else 0.0
        z_scores[comp_nombre] = z_val
        candidatos_debilidad.append((comp_nombre, z_val))

    # Ordenar por exceso tipificado descendente
    candidatos_debilidad.sort(key=lambda x: x[1], reverse=True)
    max_comp, max_z = candidatos_debilidad[0]

    # Regla: una debilidad se nombra solo si z >= 1.0; si no, "sin debilidad clara frente al nivel B2"
    if max_z >= 1.0:
        area_mayor_error = "Coherencia y cohesión" if max_comp in ("Cohesión", "Coherencia") else max_comp
    else:
        area_mayor_error = "sin debilidad clara frente al nivel B2"

    return {
        "indice_error": indice,
        "desglose": {
            "e_g": round(e_g, 4),
            "e_l": round(e_l, 4),
            "e_ch": round(e_ch, 4),
            "e_co": round(e_co, 4),
            "v_eg": round(e_g, 4),
            "v_el": round(e_l, 4),
            "v_ech": round(e_ch, 4),
            "v_eco": round(e_co, 4),
            "aporte_gramatical": round(aporte_eg, 4),
            "aporte_lexico": round(aporte_el, 4),
            "aporte_cohesion": round(aporte_ech, 4),
            "aporte_coherencia": round(aporte_eco, 4),
        },
        "area_mayor_error": area_mayor_error,
        "interpretacion": interpretar_nivel_mcer(indice),
    }


def evaluar_ensayo_completo(texto_ensayo: str, k_umbral: float = 0.08) -> Dict[str, Any]:
    """
    Ejecuta el pipeline completo de evaluación (Figura 1.2 de la Tesis):
      1. Detección de errores gramaticales y léxicos (LanguageTool estricto)
      2. Asignación de bandas de Coherencia y Cohesión (Llama 3 8B + marcadores)
      3. Cálculo consolidado del Índice de Error (IE) compuesto
    """
    from .grammar_service import detectar_errores
    from .coherence_cohesion_service import asignar_bandas_coherencia_cohesion

    if not texto_ensayo or not texto_ensayo.strip():
        raise ValueError("El texto del ensayo no puede estar vacío.")

    palabras = len(texto_ensayo.strip().split())

    # 1. Errores gramaticales y léxicos (E_g, E_l)
    analisis_errores = detectar_errores(texto_ensayo)
    eg = analisis_errores["errores_gramaticales"]
    el = analisis_errores["errores_lexicos"]

    # 2. Bandas de coherencia y cohesión (B_co, B_ch)
    analisis_cc = asignar_bandas_coherencia_cohesion(texto_ensayo)
    b_coher = analisis_cc["banda_coherencia"]
    b_cohes = analisis_cc["banda_cohesion"]

    # 3. Índice de Error (IE)
    calculo_ie = calcular_indice_error(
        errores_gramaticales=eg,
        errores_lexicos=el,
        banda_cohesion=b_cohes,
        banda_coherencia=b_coher,
        total_palabras=palabras,
        k_umbral=k_umbral,
    )

    feedback_general = (
        analisis_cc.get("evaluacion_general_llm", {}).get("feedback")
        or f"Ensayo evaluado con {palabras} palabras. Área con mayor oportunidad de mejora: {calculo_ie['area_mayor_error']}."
    )

    from .feedback_service import generar_retroalimentacion_por_criterio
    fb_criterio = generar_retroalimentacion_por_criterio(
        texto_ensayo=texto_ensayo,
        total_palabras=palabras,
        analisis_errores=analisis_errores,
        analisis_discursivo=analisis_cc.get("analisis_discursivo", {}),
        analisis_estructura=analisis_cc.get("analisis_estructura", {}),
        desglose_ie=calculo_ie["desglose"],
        comentario_general_llm=feedback_general,
    )

    return {
        "total_palabras": palabras,
        "errores_gramaticales": eg,
        "errores_lexicos": el,
        "total_errores": analisis_errores["total_errores"],
        "banda_coherencia": b_coher,
        "banda_cohesion": b_cohes,
        "banda_coherencia_raw": b_coher,
        "banda_cohesion_raw": b_cohes,
        "banda_coherencia_ajustada": analisis_cc.get("banda_coherencia_ajustada", b_coher),
        "banda_cohesion_ajustada": analisis_cc.get("banda_cohesion_ajustada", b_cohes),
        "indice_error": calculo_ie["indice_error"],
        "desglose_indice": calculo_ie["desglose"],
        "interpretacion_mcer": calculo_ie["interpretacion"],
        "area_mayor_error": calculo_ie["area_mayor_error"],
        "retroalimentacion_general": feedback_general,
        "justificacion_coherencia": analisis_cc["justificacion_coherencia"],
        "justificacion_cohesion": analisis_cc["justificacion_cohesion"],
        "analisis_discursivo": analisis_cc["analisis_discursivo"],
        "analisis_estructura": analisis_cc["analisis_estructura"],
        "detalle_errores_gramatica": analisis_errores.get("detalle", analisis_errores.get("lista_errores", [])),
        "student_feedback": fb_criterio["student_feedback"],
        "internal_metrics": fb_criterio["internal_metrics"],
        "retroalimentacion_por_criterio": fb_criterio["retroalimentacion_por_criterio"],
        "priorities": fb_criterio["priorities"],
        "aviso_feedback": fb_criterio["aviso"],
    }
