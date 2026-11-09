"""
Servicio de traducción desacoplado:
La evaluación pedagógica y feedback v3 se genera 100% directamente en inglés nivel B2.
No requiere DeepL ni consumo de APIs externas.
"""
import logging

logger = logging.getLogger(__name__)


def get_deepl_translator():
    return None


def traducir_texto(texto: str, target_lang: str = "EN", source_lang: str = None) -> dict:
    """
    Retorna el texto original de forma inmediata sin procesamiento externo.
    """
    if not texto or not texto.strip():
        return {"texto_traducido": "", "motor": "direct_english", "target_lang": target_lang}
    return {
        "texto_traducido": texto.strip(),
        "motor": "direct_english",
        "target_lang": target_lang
    }


def traducir_lote(textos: list, target_lang: str = "EN", source_lang: str = None) -> list:
    """
    Retorna la lista de textos de forma inmediata sin procesamiento externo.
    """
    if not textos:
        return []
    return [t.strip() if isinstance(t, str) else str(t) for t in textos]
