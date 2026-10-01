"""
backend/evaluaciones/grammar_service.py
======================================
Servicio de detección y clasificación de errores gramaticales y léxicos
mediante LanguageTool para ensayos en inglés nivel B2 (MCER).
"""

import os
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


def _crear_instancia_tool() -> language_tool_python.LanguageTool:
    """
    Crea e inicializa la instancia local de LanguageTool('en-US')
    en modo estricto ('picky' / 'level=picky') configurando el timeout de 20 segundos.
    """
    _asegurar_java_en_path()

    # Establecer timeout global de la clase
    language_tool_python.LanguageTool._TIMEOUT = TIMEOUT_SEGUNDOS

    # Servidor local automático de LanguageTool
    tool = language_tool_python.LanguageTool("en-US")
    # Activar el nivel estricto 'picky' (envía level='picky' al motor de LanguageTool)
    tool.picky = True
    tool._TIMEOUT = TIMEOUT_SEGUNDOS
    return tool


_TOOL_INSTANCE = None


def _obtener_tool() -> language_tool_python.LanguageTool:
    """
    Retorna la instancia singleton de LanguageTool para reutilizar el servidor
    local de Java entre llamadas sucesivas y evitar la sobrecarga de arranque.
    """
    global _TOOL_INSTANCE
    if _TOOL_INSTANCE is None:
        _TOOL_INSTANCE = _crear_instancia_tool()
    return _TOOL_INSTANCE


def detectar_errores(texto_ensayo: str) -> dict:
    """
    Analiza un texto en inglés y detecta errores gramaticales y léxicos usando LanguageTool.

    Args:
        texto_ensayo: Texto del ensayo a evaluar.

    Returns:
        dict con:
            - total_errores (int): Cantidad total de errores detectados.
            - errores_gramaticales (int): Conteo de errores gramaticales/sintácticos.
            - errores_lexicos (int): Conteo de errores ortográficos/léxicos/vocabulario.
            - detalle (list[dict]): Lista de incidencias con regla, mensaje, posición, etc.

    Raises:
        GrammarServiceError: Si ocurre un error de conexión, timeout o rate limit tras el reintento.
    """
    global _TOOL_INSTANCE
    if not texto_ensayo or not isinstance(texto_ensayo, str) or not texto_ensayo.strip():
        return {
            "total_errores": 0,
            "errores_gramaticales": 0,
            "errores_lexicos": 0,
            "detalle": [],
        }

    texto = texto_ensayo.strip()
    matches = None
    ultimo_error = None

    for intento in range(2):
        try:
            tool = _obtener_tool()
            matches = tool.check(texto)
            break
        except Exception as err:
            _TOOL_INSTANCE = None
            ultimo_error = err
            if _es_error_rate_limit(err):
                if intento == 0:
                    time.sleep(REINTENTO_ESPERA_SEGUNDOS)
                    continue
                raise GrammarServiceError(
                    "Límite de peticiones de la API pública de LanguageTool alcanzado (Rate Limit 429). "
                    "Espere unos minutos antes de reintentar o utilice un servidor local de LanguageTool."
                ) from err

            if isinstance(err, (requests.exceptions.Timeout, requests.exceptions.ReadTimeout)):
                raise GrammarServiceError(
                    f"Tiempo de espera agotado ({TIMEOUT_SEGUNDOS}s) al consultar la API de LanguageTool."
                ) from err

            msg_lower = str(err).lower()
            if isinstance(err, JavaError) or "java" in msg_lower:
                raise GrammarServiceError(
                    "El servidor local de LanguageTool requiere Java (JRE o JDK versión 8 o superior). "
                    "Por favor instala Java en tu sistema o añade 'java' al PATH."
                ) from err

            if isinstance(err, (requests.exceptions.ConnectionError, LanguageToolError, ServerError)):
                raise GrammarServiceError(
                    f"Error de conexión con el servicio de LanguageTool: {err}"
                ) from err

            # Otros errores imprevistos
            if intento == 0:
                time.sleep(1)
                continue
            raise GrammarServiceError(f"Error al analizar el ensayo con LanguageTool: {err}") from err

    if matches is None:
        raise GrammarServiceError(
            f"No fue posible completar el análisis gramatical tras el reintento. Error: {ultimo_error}"
        )

    # Clasificación y armado del detalle
    errores_gramaticales = 0
    errores_lexicos = 0
    detalle = []

    for m in matches:
        cat_id = getattr(m, "category", "") or ""
        tipo = _clasificar_categoria(cat_id)

        if tipo == "lexico":
            errores_lexicos += 1
        else:
            errores_gramaticales += 1

        regla_id = getattr(m, "ruleId", getattr(m, "rule_id", ""))
        longitud = getattr(m, "errorLength", getattr(m, "error_length", 0))
        reemplazos = getattr(m, "replacements", []) or []

        detalle.append({
            "tipo": tipo,
            "regla": regla_id,
            "categoria": cat_id,
            "mensaje": getattr(m, "message", ""),
            "contexto": getattr(m, "context", ""),
            "offset": getattr(m, "offset", 0),
            "longitud": longitud,
            "sugerencias": reemplazos[:3],
        })

    return {
        "total_errores": len(detalle),
        "errores_gramaticales": errores_gramaticales,
        "errores_lexicos": errores_lexicos,
        "detalle": detalle,
    }
