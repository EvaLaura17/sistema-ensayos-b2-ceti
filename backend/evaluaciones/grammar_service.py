"""
backend/evaluaciones/grammar_service.py
======================================
Servicio de detección y clasificación de errores gramaticales y léxicos
mediante LanguageTool para ensayos en inglés nivel B2 (MCER).
"""

import os
import re
import shutil
import time
import requests
import language_tool_python
from language_tool_python.exceptions import (
    JavaError,
    LanguageToolError,
    RateLimitError,
    ServerError,
)


class GrammarServiceError(Exception):
    """Excepción lanzada cuando ocurre un error de conexión, timeout o rate limit en LanguageTool."""
    pass


# Tiempo límite por petición a la API pública (en segundos)
TIMEOUT_SEGUNDOS = 20

# Tiempo de espera ante error 429 (rate limit) antes de reintentar
REINTENTO_ESPERA_SEGUNDOS = 10

# Categorías oficiales de LanguageTool clasificadas como léxicas
# (vocabulario, ortografía, colocaciones, estilo, redundancia, palabras confusas)
CATEGORIAS_LEXICAS = {
    "TYPOS",                   # Ortografía y tipografía de palabras individuales
    "CONFUSED_WORDS",          # Homófonos y palabras confundidas (their/there, affect/effect)
    "COLLOCATIONS",            # Combinaciones de palabras no naturales
    "REDUNDANCY",              # Redundancias y pleonasmos
    "WORDINESS",               # Verbosidad excesiva o construcciones rebuscadas
    "STYLE",                   # Recomendaciones de estilo y tono
    "PLAIN_ENGLISH",           # Claridad y lenguaje sencillo
    "CLARITY",                 # Ambigüedad o falta de claridad léxica
    "COMPOUNDING",             # Composición y guionado de términos
    "AMERICAN_ENGLISH_STYLE",  # Variaciones de estilo/vocabulario regional
    "BRITISH_ENGLISH",         # Variaciones de estilo/vocabulario regional
    "BARBARISMS",              # Barbarismos y préstamos inadecuados
    "LOANWORDS",               # Préstamos lingüísticos
    "VOCABULARY",              # Elección léxica inapropiada
    "SEMANTICS",               # Semántica y significado de palabras
    "FALSE_FRIENDS",           # Falsos amigos lingüísticos
}

# Categorías oficiales de LanguageTool clasificadas como gramaticales
# (estructura oracional, tiempos verbales, concordancia, puntuación, mayúsculas)
CATEGORIAS_GRAMATICALES = {
    "GRAMMAR",                 # Concordancia, tiempos, pasivas, condicionales, preposiciones
    "SYNTAX",                  # Estructura y orden de componentes en la oración
    "PUNCTUATION",             # Puntuación que afecta cláusulas y oraciones
    "CASING",                  # Mayúsculas iniciales y nombres propios
    "TYPOGRAPHY",              # Signos tipográficos y espaciado gramatical
}

# ──────────────────────────────────────────────────────────────────────────────
# Configuración v2 ampliada (2026-10-15) [OBSOLETA]: Reglas excluidas del cálculo de IE
# ──────────────────────────────────────────────────────────────────────────────
REGLAS_EXCLUIDAS_V2_AMPLIADA = {
    "CONSECUTIVE_SPACES",
    "SENTENCE_WHITESPACE",
    "WHITESPACE_RULE",
    "COMMA_PARENTHESIS_WHITESPACE",
    "SERIAL_COMMA_ON",
    "TOO_LONG_SENTENCE",
}


def es_regla_excluida_v2_ampliada(regla_id: str) -> bool:
    """
    [OBSOLETA] Determina si una regla se excluye en v2 ampliada.
    """
    if not regla_id:
        return False
    r = str(regla_id).strip()
    if r in REGLAS_EXCLUIDAS_V2_AMPLIADA:
        return True
    if "COMMA" in r:
        return True
    if r.startswith("EN_REPEATEDWORDS"):
        return True
    return False


# ──────────────────────────────────────────────────────────────────────────────
# Configuración v3 FINAL (2026-10-16):
# Exclusión categórica (TYPOGRAPHY, STYLE, REDUNDANCY, REPETITIONS_STYLE),
# exclusión de reglas de comas, oraciones largas, repetición de palabras,
# punto final de párrafo (PUNCTUATION_PARAGRAPH_END), y validación ortográfica
# bilingüe (doble diccionario en-US y en-GB: solo cuenta como error léxico si
# ambos diccionarios lo marcan; variantes británicas válidas pasan a consejos).
# ──────────────────────────────────────────────────────────────────────────────
CATEGORIAS_EXCLUIDAS_V3 = {
    "TYPOGRAPHY",
    "STYLE",
    "REDUNDANCY",
    "REPETITIONS_STYLE",
}

REGLAS_EXCLUIDAS_V3 = {
    "CONSECUTIVE_SPACES",
    "SENTENCE_WHITESPACE",
    "WHITESPACE_RULE",
    "COMMA_PARENTHESIS_WHITESPACE",
    "SERIAL_COMMA_ON",
    "TOO_LONG_SENTENCE",
    "PUNCTUATION_PARAGRAPH_END",
}


def es_regla_excluida_v3(regla_id: str, categoria_id: str) -> bool:
    """
    Determina si una regla de LanguageTool debe excluirse del cómputo del IE en v3 FINAL.
    Incluye exclusión por categoría, reglas de comas, oraciones largas, espacios y repeticiones.
    """
    if not regla_id:
        return False
    cat = (categoria_id or "").upper().strip()
    if cat in CATEGORIAS_EXCLUIDAS_V3:
        return True
    r = str(regla_id).strip()
    if r in REGLAS_EXCLUIDAS_V3:
        return True
    if "COMMA" in r:
        return True
    if r.startswith("EN_REPEATEDWORDS"):
        return True
    return False



def normalizar_espacios_texto(texto: str) -> str:
    """
    Colapsa secuencias de espacios horizontales o tabulaciones a un solo espacio (' '),
    preservando intactos los saltos de línea y la delimitación de párrafos ('\n\n').
    """
    if not texto:
        return ""
    lineas = texto.splitlines()
    lineas_norm = [re.sub(r'[ \t]+', ' ', l).strip() for l in lineas]
    texto_norm = "\n".join(lineas_norm)
    return re.sub(r'\n{3,}', '\n\n', texto_norm).strip()



def _clasificar_categoria(categoria_id: str) -> str:
    """
    Clasifica el category.id de LanguageTool en 'lexico' o 'gramatical'.
    Las categorías sintácticas/estructurales estrictas van a 'gramatical',
    y las de estilo, redundancia, vocabulario o cualquier otra no gramatical van a 'lexico'.
    """
    cat = (categoria_id or "").upper().strip()
    if cat in CATEGORIAS_GRAMATICALES:
        return "gramatical"
    # Si pertenece a CATEGORIAS_LEXICAS o es cualquier otra categoría no estrictamente gramatical
    return "lexico"


def _es_error_rate_limit(err: Exception) -> bool:
    """
    Determina si la excepción corresponde a un exceso de cuota o rate limit (429/426).
    """
    if isinstance(err, RateLimitError):
        return True
    texto = str(err).lower()
    return any(p in texto for p in ["rate limit", "429", "426", "too many requests"])


def _asegurar_java_en_path() -> None:
    """
    Si 'java' no se encuentra en el PATH del proceso actual (común en Windows cuando
    se instala recientemente y la sesión de la terminal o el IDE aún no se ha reiniciado),
    busca en las rutas habituales de instalación (Eclipse Adoptium, Oracle, OpenJDK)
    y lo añade temporalmente a os.environ['PATH'].
    """
    if shutil.which("java"):
        return

    rutas_candidatas = [
        r"C:\Program Files\Eclipse Adoptium",
        r"C:\Program Files\Java",
        r"C:\Program Files\Amazon Corretto",
        r"C:\Program Files\Zulu",
        r"C:\Program Files (x86)\Java",
    ]
    for ruta_base in rutas_candidatas:
        if os.path.exists(ruta_base):
            for raiz, dirs, archivos in os.walk(ruta_base):
                if "java.exe" in archivos:
                    os.environ["PATH"] = raiz + os.pathsep + os.environ["PATH"]
                    return


def _crear_instancia_tool(idioma: str = "en-US") -> language_tool_python.LanguageTool:
    """
    Crea e inicializa una instancia local de LanguageTool para el dialecto especificado
    en modo estricto ('picky' / 'level=picky') configurando el timeout de 20 segundos.
    """
    _asegurar_java_en_path()
    language_tool_python.LanguageTool._TIMEOUT = TIMEOUT_SEGUNDOS
    tool = language_tool_python.LanguageTool(idioma)
    tool.picky = True
    tool._TIMEOUT = TIMEOUT_SEGUNDOS
    return tool


_TOOL_US_INSTANCE = None
_TOOL_GB_INSTANCE = None


def _obtener_tool_us() -> language_tool_python.LanguageTool:
    """Retorna la instancia singleton de LanguageTool('en-US')."""
    global _TOOL_US_INSTANCE
    if _TOOL_US_INSTANCE is None:
        _TOOL_US_INSTANCE = _crear_instancia_tool("en-US")
    return _TOOL_US_INSTANCE


def _obtener_tool_gb() -> language_tool_python.LanguageTool:
    """Retorna la instancia singleton de LanguageTool('en-GB')."""
    global _TOOL_GB_INSTANCE
    if _TOOL_GB_INSTANCE is None:
        _TOOL_GB_INSTANCE = _crear_instancia_tool("en-GB")
    return _TOOL_GB_INSTANCE


def _obtener_tool() -> language_tool_python.LanguageTool:
    """Compatibilidad: retorna la herramienta por defecto en-US."""
    return _obtener_tool_us()


def _ejecutar_check_con_reintento(tool: language_tool_python.LanguageTool, texto: str, idioma: str = "en-US"):
    """Ejecuta check() sobre la herramienta con lógica de reintento y captura de errores."""
    ultimo_error = None
    for intento in range(2):
        try:
            return tool.check(texto)
        except Exception as err:
            ultimo_error = err
            if _es_error_rate_limit(err):
                if intento == 0:
                    time.sleep(REINTENTO_ESPERA_SEGUNDOS)
                    continue
                raise GrammarServiceError(
                    f"Límite de peticiones de LanguageTool ({idioma}) alcanzado (Rate Limit 429)."
                ) from err
            if isinstance(err, (requests.exceptions.Timeout, requests.exceptions.ReadTimeout)):
                raise GrammarServiceError(
                    f"Tiempo de espera agotado ({TIMEOUT_SEGUNDOS}s) en LanguageTool ({idioma})."
                ) from err
            msg_lower = str(err).lower()
            if isinstance(err, JavaError) or "java" in msg_lower:
                raise GrammarServiceError(
                    "El servidor local de LanguageTool requiere Java (versión 8 o superior)."
                ) from err
            if isinstance(err, (requests.exceptions.ConnectionError, LanguageToolError, ServerError)):
                raise GrammarServiceError(
                    f"Error de conexión con el servicio de LanguageTool ({idioma}): {err}"
                ) from err
            if intento == 0:
                time.sleep(1)
                continue
            raise GrammarServiceError(f"Error al analizar con LanguageTool ({idioma}): {err}") from err
    raise GrammarServiceError(f"Fallo en LanguageTool ({idioma}): {ultimo_error}")


def detectar_errores(texto_ensayo: str, version: str = "v3") -> dict:
    """
    Analiza un texto en inglés y detecta errores gramaticales y léxicos usando LanguageTool.
    Por defecto opera bajo la versión 'v3' (FINAL: normalización de espacios, exclusión categórica,
    exclusión de comas/estilo y doble diccionario en-US/en-GB para ortografía).

    Args:
        texto_ensayo: Texto del ensayo a evaluar.
        version: 'v3' (por defecto, FINAL), 'v2_ampliada' (obsoleta), o 'v1' (obsoleta).

    Returns:
        dict con:
            - total_errores (int): Conteo que impacta el IE (excluye consejos).
            - errores_gramaticales (int): Conteo de errores gramaticales reales.
            - errores_lexicos (int): Conteo de errores léxicos reales.
            - detalle (list[dict]): Lista de todas las incidencias (con flag 'es_consejo').
            - consejos_estilo (list[dict]): Incidencias excluidas del IE pero útiles pedagógicamente.
            - total_consejos_estilo (int): Cantidad de sugerencias de estilo/formato.
            - version_conteo (str): Versión utilizada.

    Raises:
        GrammarServiceError: Si ocurre un error de conexión, timeout o rate limit tras el reintento.
    """
    if not texto_ensayo or not isinstance(texto_ensayo, str) or not texto_ensayo.strip():
        return {
            "total_errores": 0,
            "errores_gramaticales": 0,
            "errores_lexicos": 0,
            "detalle": [],
            "consejos_estilo": [],
            "total_consejos_estilo": 0,
            "version_conteo": version,
        }

    # Preprocesamiento de texto en v2 ampliada y v3
    if version in ("v3", "v2_ampliada"):
        texto = normalizar_espacios_texto(texto_ensayo)
    else:
        texto = texto_ensayo.strip()

    tool_us = _obtener_tool_us()
    matches_us = _ejecutar_check_con_reintento(tool_us, texto, "en-US")

    spans_morfologik_gb = set()
    if version == "v3":
        tool_gb = _obtener_tool_gb()
        matches_gb = _ejecutar_check_con_reintento(tool_gb, texto, "en-GB")
        for m in matches_gb:
            r_id = getattr(m, "ruleId", getattr(m, "rule_id", ""))
            if "MORFOLOGIK" in r_id:
                off = getattr(m, "offset", 0)
                lng = getattr(m, "errorLength", getattr(m, "error_length", 0))
                spans_morfologik_gb.add((off, lng))

    # Clasificación y armado del detalle
    errores_gramaticales = 0
    errores_lexicos = 0
    detalle = []
    consejos_estilo = []

    for m in matches_us:
        cat_id = getattr(m, "category", "") or ""
        tipo = _clasificar_categoria(cat_id)
        regla_id = getattr(m, "ruleId", getattr(m, "rule_id", ""))
        offset = getattr(m, "offset", 0)
        longitud = getattr(m, "errorLength", getattr(m, "error_length", 0))
        reemplazos = getattr(m, "replacements", []) or []

        es_consejo = False
        if version == "v3":
            if es_regla_excluida_v3(regla_id, cat_id):
                es_consejo = True
            elif "MORFOLOGIK" in regla_id:
                # Regla ortográfica: si NO está en en-GB, es una variante británica legítima
                if (offset, longitud) not in spans_morfologik_gb:
                    es_consejo = True
        elif version == "v2_ampliada":
            if es_regla_excluida_v2_ampliada(regla_id):
                es_consejo = True

        item_incidencia = {
            "tipo": tipo,
            "regla": regla_id,
            "categoria": cat_id,
            "mensaje": getattr(m, "mensaje", getattr(m, "message", "")),
            "contexto": getattr(m, "context", ""),
            "offset": offset,
            "longitud": longitud,
            "sugerencias": reemplazos[:3],
            "es_consejo": es_consejo,
            "excluido_ie": es_consejo,
        }

        detalle.append(item_incidencia)

        if es_consejo:
            consejos_estilo.append(item_incidencia)
        else:
            if tipo == "lexico":
                errores_lexicos += 1
            else:
                errores_gramaticales += 1

    return {
        "total_errores": errores_gramaticales + errores_lexicos,
        "errores_gramaticales": errores_gramaticales,
        "errores_lexicos": errores_lexicos,
        "detalle": detalle,
        "consejos_estilo": consejos_estilo,
        "total_consejos_estilo": len(consejos_estilo),
        "version_conteo": version,
    }


def detectar_errores_v2_ampliada_obsoleta(texto_ensayo: str) -> dict:
    """
    [OBSOLETA / DEPRECATED]
    Versión 2 ampliada del detector de errores (un solo diccionario en-US con reglas excluidas).
    Conservada para auditoría y comparación histórica.
    """
    return detectar_errores(texto_ensayo, version="v2_ampliada")


def detectar_errores_v1_obsoleta(texto_ensayo: str) -> dict:
    """
    [OBSOLETA / DEPRECATED]
    Versión 1 del detector de errores sin preprocesamiento ni reglas excluidas.
    Conservada para auditoría y compatibilidad retrospectiva.
    """
    return detectar_errores(texto_ensayo, version="v1")


