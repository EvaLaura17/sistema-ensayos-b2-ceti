"""
Servicio de evaluación de ensayos utilizando Ollama (LLM local).
"""

import json
import re
import requests
from django.conf import settings

from .prompts import RUBRICA_B2_SYSTEM_PROMPT


class LLMEvaluationError(Exception):
    """Excepción lanzada cuando ocurre un error durante la evaluación con el LLM."""
    pass


# Configuración del servicio (permite sobreescritura desde settings de Django)
OLLAMA_BASE_URL = getattr(settings, "OLLAMA_BASE_URL", "http://localhost:11434")
OLLAMA_MODEL = getattr(settings, "OLLAMA_MODEL", "llama3:8b")
OLLAMA_TIMEOUT = getattr(settings, "OLLAMA_TIMEOUT", 180)


def _extraer_json(texto: str) -> dict:
    """
    Intenta parsear el texto directamente como JSON.
    Si falla, extrae el bloque delimitado por llaves {} mediante regex como respaldo.
    """
    if not texto or not isinstance(texto, str):
        raise ValueError("El texto recibido del modelo está vacío o no es una cadena.")

    texto_limpio = texto.strip()

    # Intento 1: Parseo directo
    try:
        return json.loads(texto_limpio)
    except json.JSONDecodeError:
        pass

    # Intento 2: Búsqueda con expresión regular de bloque {...}
    match = re.search(r"\{[\s\S]*\}", texto_limpio)
    if match:
        try:
            return json.loads(match.group(0))
        except json.JSONDecodeError as err:
            raise ValueError(f"Se encontró un bloque JSON pero contiene errores de sintaxis: {err}") from err

    raise ValueError("No se encontró ningún bloque JSON válido en la respuesta del modelo.")


def _validar_y_convertir_resultado(datos: dict) -> dict:
    """
    Valida la presencia y formato de los criterios numéricos, incluyendo
    banda_coherencia y banda_cohesion (1-9) y el feedback cualitativo.
    """
    if not isinstance(datos, dict):
        raise ValueError("Los datos procesados no corresponden a un objeto/diccionario.")

    resultado = {}

    # 1. Criterios flotantes principales
    criterios_base = [
        "task_response",
        "lexical_resource",
        "range_accuracy",
        "overall",
    ]

    for campo in criterios_base:
        if campo not in datos:
            raise ValueError(f"Falta el campo requerido en la respuesta: '{campo}'")
        try:
            resultado[campo] = round(float(datos[campo]), 1)
        except (TypeError, ValueError) as err:
            raise ValueError(
                f"El valor del campo '{campo}' no es un número válido: {datos.get(campo)}"
            ) from err

    # 2. Bandas individuales de Coherencia y Cohesión (enteros entre 1 y 9)
    # Soporta tanto claves nuevas como derivación de coherence_cohesion si el LLM omite alguna
    def _parsear_banda(clave: str, valor_fallback: float) -> int:
        val = datos.get(clave)
        if val is not None:
            try:
                b = int(round(float(val)))
                return max(1, min(9, b))
            except (TypeError, ValueError):
                pass
        return max(1, min(9, int(round(valor_fallback))))

    coherence_cohesion_raw = datos.get("coherence_cohesion")
    fallback_score = float(coherence_cohesion_raw) if coherence_cohesion_raw is not None else resultado["overall"]

    b_coherencia = _parsear_banda("banda_coherencia", fallback_score)
    b_cohesion = _parsear_banda("banda_cohesion", fallback_score)

    resultado["banda_coherencia"] = b_coherencia
    resultado["banda_cohesion"] = b_cohesion

    # Valor consolidado coherence_cohesion para compatibilidad
    if coherence_cohesion_raw is not None:
        try:
            resultado["coherence_cohesion"] = round(float(coherence_cohesion_raw), 1)
        except (TypeError, ValueError):
            resultado["coherence_cohesion"] = round((b_coherencia + b_cohesion) / 2.0, 1)
    else:
        resultado["coherence_cohesion"] = round((b_coherencia + b_cohesion) / 2.0, 1)

    # 3. Retroalimentación general y específica
    feedback = datos.get("feedback")
    if feedback is None or not str(feedback).strip():
        raise ValueError("El campo 'feedback' es obligatorio y no puede estar vacío.")

    resultado["feedback"] = str(feedback).strip()
    resultado["justificacion_coherencia"] = str(datos.get("justificacion_coherencia") or "").strip()
    resultado["justificacion_cohesion"] = str(datos.get("justificacion_cohesion") or "").strip()

    return resultado


def evaluar_ensayo(texto_ensayo: str) -> dict:
    """
    Evalúa un ensayo en inglés nivel B2 llamando a Ollama (/api/chat).

    Args:
        texto_ensayo: Cadena con el texto del ensayo a evaluar.

    Returns:
        dict con:
            - task_response (float)
            - coherence_cohesion (float)
            - lexical_resource (float)
            - range_accuracy (float)
            - overall (float)
            - feedback (str)

    Raises:
        LLMEvaluationError: Si ocurre un error de conexión, timeout, o si la respuesta
                            no puede ser parseada tras el reintento.
    """
    if not texto_ensayo or not texto_ensayo.strip():
        raise LLMEvaluationError("El texto del ensayo a evaluar no puede estar vacío.")

    url = f"{OLLAMA_BASE_URL.rstrip('/')}/api/chat"

    # Estructura inicial para /api/chat
    payload = {
        "model": OLLAMA_MODEL,
        "messages": [
            {"role": "system", "content": RUBRICA_B2_SYSTEM_PROMPT},
            {"role": "user", "content": texto_ensayo.strip()},
        ],
        "format": "json",
        "stream": False,
        "options": {
            "temperature": 0,
        },
    }

    ultimo_error = None
    raw_content = ""

    for intento in range(2):
        try:
            response = requests.post(url, json=payload, timeout=OLLAMA_TIMEOUT)
            response.raise_for_status()
            respuesta_data = response.json()
        except requests.exceptions.ConnectionError as err:
            raise LLMEvaluationError(
                f"No se pudo conectar con Ollama en {url}. "
                "Verifica que el servicio esté corriendo en http://localhost:11434."
            ) from err
        except requests.exceptions.Timeout as err:
            raise LLMEvaluationError(
                f"Tiempo de espera agotado ({OLLAMA_TIMEOUT}s) al comunicarse con Ollama."
            ) from err
        except requests.exceptions.RequestException as err:
            raise LLMEvaluationError(
                f"Error en la petición HTTP a Ollama: {err}"
            ) from err
        except Exception as err:
            raise LLMEvaluationError(
                f"Error inesperado al comunicarse con Ollama: {err}"
            ) from err

        raw_content = respuesta_data.get("message", {}).get("content", "")

        try:
            datos_json = _extraer_json(raw_content)
            return _validar_y_convertir_resultado(datos_json)
        except Exception as parse_err:
            ultimo_error = parse_err

            # Si es el primer intento, reintentar solicitando solo JSON válido
            if intento == 0:
                payload["messages"] = [
                    {"role": "system", "content": RUBRICA_B2_SYSTEM_PROMPT},
                    {"role": "user", "content": texto_ensayo.strip()},
                    {"role": "assistant", "content": raw_content},
                    {
                        "role": "user",
                        "content": "Responde solo con JSON válido. Tu respuesta anterior no cumplió con el formato solicitado.",
                    },
                ]

    raise LLMEvaluationError(
        f"Fallo al parsear o validar la respuesta JSON de Ollama tras 2 intentos. "
        f"Error: {ultimo_error}. Respuesta recibida: {raw_content!r}"
    )
