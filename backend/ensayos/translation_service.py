import os
import logging
from django.conf import settings

logger = logging.getLogger(__name__)

# Cache en memoria para evitar consumo redundante de caracteres en DeepL API
_TRANSLATION_CACHE = {}

from pathlib import Path
from dotenv import load_dotenv

def get_deepl_translator():
    api_key = os.getenv("DEEPL_API_KEY") or getattr(settings, "DEEPL_API_KEY", None)
    if not api_key:
        env_path = Path(settings.BASE_DIR).parent / '.env'
        load_dotenv(env_path, override=True)
        api_key = os.getenv("DEEPL_API_KEY")
    if not api_key:
        return None
    try:
        import deepl
        return deepl.Translator(api_key.strip())
    except Exception as e:
        logger.warning(f"Error al inicializar DeepL Translator: {e}")
        return None


def traducir_texto(texto: str, target_lang: str = "EN", source_lang: str = None) -> dict:
    """
    Traduce un texto usando la librería oficial de DeepL API.
    Soporta traducción bidireccional (ES <-> EN).
    Gestiona automáticamente reintentos, límites y caché.
    """
    if not texto or not texto.strip():
        return {"texto_traducido": "", "motor": "none", "target_lang": target_lang}

    texto_limpio = texto.strip()
    target_norm = target_lang.upper().strip()
    if target_norm in ["EN", "ENGLISH", "EN-US", "EN-GB"]:
        deepl_target = "EN-US"
    elif target_norm in ["ES", "SPANISH", "ESPAÑOL"]:
        deepl_target = "ES"
    else:
        deepl_target = target_norm

    cache_key = f"{texto_limpio}::{deepl_target}"
    if cache_key in _TRANSLATION_CACHE:
        return {
            "texto_traducido": _TRANSLATION_CACHE[cache_key],
            "motor": "deepl_cache",
            "target_lang": deepl_target
        }

    translator = get_deepl_translator()
    if translator:
        try:
            # Uso de la librería oficial de DeepL con gestión automática de reintentos y límites
            result = translator.translate_text(
                texto_limpio,
                target_lang=deepl_target,
                source_lang=source_lang.upper() if source_lang else None
            )
            traducido = result.text
            _TRANSLATION_CACHE[cache_key] = traducido
            return {
                "texto_traducido": traducido,
                "motor": "deepl_api",
                "detected_source_lang": str(getattr(result, "detected_source_lang", source_lang or "")),
                "target_lang": deepl_target
            }
        except Exception as e:
            logger.error(f"Fallo en llamada a DeepL API: {e}")
            # Fallback seguro en caso de error de red o clave no válida

    # Fallback transparente si no hay API key o si se produce un fallo
    return {
        "texto_traducido": texto_limpio,
        "motor": "fallback_local",
        "target_lang": deepl_target,
        "nota": "Configura DEEPL_API_KEY en .env para traducciones directas en vivo con DeepL"
    }


def traducir_lote(textos: list, target_lang: str = "EN", source_lang: str = None) -> list:
    """
    Traduce una lista de textos de forma optimizada en un solo llamado a DeepL API.
    """
    if not textos:
        return []

    target_norm = target_lang.upper().strip()
    if target_norm in ["EN", "ENGLISH", "EN-US", "EN-GB"]:
        deepl_target = "EN-US"
    elif target_norm in ["ES", "SPANISH", "ESPAÑOL"]:
        deepl_target = "ES"
    else:
        deepl_target = target_norm

    translator = get_deepl_translator()
    if translator:
        try:
            results = translator.translate_text(
                textos,
                target_lang=deepl_target,
                source_lang=source_lang.upper() if source_lang else None
            )
            return [r.text for r in results]
        except Exception as e:
            logger.error(f"Error en DeepL batch translation: {e}")

    return [traducir_texto(t, target_lang, source_lang)["texto_traducido"] for t in textos]
