import re
from django.conf import settings
from rest_framework.exceptions import ValidationError


def validar_archivo_pdf(archivo):
    """
    Valida que el archivo subido sea un PDF genuino y no exceda el tamaño máximo.
    
    1. Verifica content_type == 'application/pdf'.
    2. Comprueba tamaño máximo (configurable mediante ENSAYO_MAX_PDF_SIZE_MB, default 10MB).
    3. Comprueba el encabezado binario (%PDF-).
    """
    if not archivo:
        raise ValidationError({"archivo_pdf": "No se ha proporcionado ningún archivo."})

    # 1. Validación de Content-Type
    content_type = getattr(archivo, 'content_type', '')
    if content_type not in ['application/pdf', 'application/x-pdf']:
        raise ValidationError({
            "archivo_pdf": f"Tipo de archivo no permitido ('{content_type}'). El archivo debe ser un documento PDF ('application/pdf')."
        })

    # 2. Validación de Tamaño
    max_mb = getattr(settings, 'ENSAYO_MAX_PDF_SIZE_MB', 10)
    max_bytes = max_mb * 1024 * 1024
    if archivo.size > max_bytes:
        raise ValidationError({
            "archivo_pdf": f"El archivo supera el tamaño máximo permitido de {max_mb} MB ({archivo.size / (1024 * 1024):.2f} MB detectados)."
        })

    # 3. Validación de Encabezado Mágico (%PDF-)
    pos_inicial = archivo.tell() if hasattr(archivo, 'tell') else 0
    try:
        header = archivo.read(5)
        if hasattr(archivo, 'seek'):
            archivo.seek(pos_inicial)
        if header != b"%PDF-":
            raise ValidationError({
                "archivo_pdf": "El archivo no es un PDF válido o su encabezado está corrupto."
            })
    except ValidationError:
        raise
    except Exception as e:
        if hasattr(archivo, 'seek'):
            archivo.seek(pos_inicial)
        raise ValidationError({
            "archivo_pdf": f"No se pudo verificar la integridad del archivo PDF: {str(e)}"
        })


def detectar_caracteres_corruptos(texto: str) -> list[str]:
    """
    Detecta caracteres nulos, de reemplazo (mojibake \ufffd), caracteres de control
    ilegítimos o patrones anómalos de texto corrupto.
    """
    anomalias = []
    
    # 1. Detección de carácter de reemplazo Unicode (típico de decodificación fallida / mojibake)
    count_ufffd = texto.count('\ufffd')
    if count_ufffd > 0:
        anomalias.append(f"Se detectaron {count_ufffd} caracteres de reemplazo inválidos (\\ufffd/mojibake).")

    # 2. Detección de caracteres de control nulos o inválidos (excluyendo \n, \r, \t)
    caracteres_control = re.findall(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]', texto)
    if caracteres_control:
        anomalias.append(f"Se detectaron {len(caracteres_control)} caracteres de control no permitidos.")

    # 3. Detección de repetición patológica de caracteres (ej: 'aaaaaa...')
    if re.search(r'(.)\1{10,}', texto):
        anomalias.append("El texto contiene secuencias anormalmente repetitivas de caracteres.")

    return anomalias


def validar_calidad_ensayo(texto: str, consigna=None) -> dict:
    """
    Aplica el control de calidad riguroso para ensayos MCER B2:
    
    1. Comprueba texto no vacío ni únicamente espacios en blanco.
    2. Detecta corrupción, mojibake y caracteres de control ilegales.
    3. Cuenta palabras y valida límites mínimo y máximo:
       - Configurable en Consigna (palabras_minimas, palabras_maximas)
       - Si no está definido en Consigna, toma ENSAYO_MIN_PALABRAS (150) y ENSAYO_MAX_PALABRAS (200) de settings.py.
    4. Detecta repetición patológica de palabras.

    Retorna un diccionario con:
    {
        'texto_limpio': str,
        'total_palabras': int,
        'min_palabras': int,
        'max_palabras': int,
        'valido': bool,
        'errores': list,
        'advertencias': list
    }
    Lanza ValidationError si no cumple los requisitos críticos.
    """
    if not texto or not texto.strip():
        raise ValidationError({
            "texto": "El texto del ensayo no puede estar vacío ni contener únicamente espacios en blanco."
        })

    # Normalizar espacios iniciales y finales
    texto_limpio = texto.strip()

    # Detección de corrupción y caracteres inválidos
    anomalias = detectar_caracteres_corruptos(texto_limpio)
    if anomalias:
        raise ValidationError({
            "texto": f"El texto ingresado contiene caracteres corruptos o no válidos: {' '.join(anomalias)}"
        })

    # Conteo de palabras alineado al modelo Ensayo
    palabras = texto_limpio.split()
    total_palabras = len(palabras)

    # Detección de repetición patológica de una misma palabra (spam / texto basura)
    if total_palabras >= 10:
        palabras_lower = [p.lower() for p in palabras]
        # Si la palabra más repetida representa más del 40% del texto
        from collections import Counter
        conteo = Counter(palabras_lower)
        palabra_mas_comun, freq = conteo.most_common(1)[0]
        if freq / total_palabras > 0.40:
            raise ValidationError({
                "texto": f"El texto presenta un patrón excesivamente repetitivo con la palabra '{palabra_mas_comun}'."
            })

    # Resolución de límites de palabras: Consigna > settings > defaults 150/200
    default_min = getattr(settings, 'ENSAYO_MIN_PALABRAS', 150)
    default_max = getattr(settings, 'ENSAYO_MAX_PALABRAS', 200)

    min_palabras = default_min
    max_palabras = default_max

    if consigna:
        if getattr(consigna, 'palabras_minimas', None):
            min_palabras = consigna.palabras_minimas
        if getattr(consigna, 'palabras_maximas', None):
            max_palabras = consigna.palabras_maximas

    # Validación de longitud estricta
    errores_longitud = []
    if total_palabras < min_palabras:
        diferencia = min_palabras - total_palabras
        errores_longitud.append(
            f"El ensayo tiene {total_palabras} palabras, por debajo del mínimo requerido ({min_palabras} palabras). Faltan {diferencia} palabras."
        )
    elif total_palabras > max_palabras:
        exceso = total_palabras - max_palabras
        errores_longitud.append(
            f"El ensayo tiene {total_palabras} palabras, excediendo el límite máximo permitido ({max_palabras} palabras). Sobran {exceso} palabras."
        )

    if errores_longitud:
        raise ValidationError({"texto": " ".join(errores_longitud)})

    return {
        "texto_limpio": texto_limpio,
        "total_palabras": total_palabras,
        "min_palabras": min_palabras,
        "max_palabras": max_palabras,
        "valido": True,
        "errores": [],
        "advertencias": []
    }
