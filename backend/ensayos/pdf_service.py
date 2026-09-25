import re
import pypdf
from pypdf.errors import PdfReadError
from rest_framework.exceptions import ValidationError
from .validators import validar_archivo_pdf


def normalizar_texto_extraido(texto: str) -> str:
    """
    Reconstruye párrafos limpios y flujo de texto natural a partir de texto extraído de PDF:
    - Remueve caracteres nulos y normaliza saltos de carro.
    - Une palabras partidas por guiones al final de línea ('develop-\\nment' -> 'development').
    - Une saltos de línea artificiales dentro de un mismo párrafo (líneas cortadas por el margen del PDF).
    - Preserva y genera separación clara entre párrafos reales con doble salto de línea ('\\n\\n').
    """
    if not texto:
        return ""

    # 1. Eliminar caracteres nulos
    t = texto.replace('\x00', '')

    # 2. Unir palabras separadas por guión al final de una línea
    t = re.sub(r'([A-Za-z]+)-\s*\n\s*([A-Za-z]+)', r'\1\2', t)

    # 3. Normalizar saltos de carro
    t = t.replace('\r\n', '\n').replace('\r', '\n')

    # 4. Dividir en bloques iniciales separados por líneas en blanco explícitas
    bloques_crudos = re.split(r'\n\s*\n+', t)
    parrafos_resultado = []

    # Marcadores de transición discursiva comunes en ensayos B2
    patron_conector_parrafo = re.compile(
        r'^(in conclusion|to conclude|to summarize|in summary|to sum up|'
        r'on the other hand|on the one hand|furthermore|moreover|in addition|'
        r'however|nevertheless|nonetheless|firstly|secondly|thirdly|finally|'
        r'first of all|to begin with|lastly|overall|in contrast|for instance|'
        r'for example|in my opinion|from my perspective|on the contrary|'
        r'as a result|consequently|therefore|in short)\b',
        re.IGNORECASE
    )

    for bloque in bloques_crudos:
        # Extraer líneas no vacías preservando información de sangría
        lineas_raw = [l for l in bloque.split('\n') if l.strip()]
        if not lineas_raw:
            continue

        longitudes = [len(l.strip()) for l in lineas_raw]
        max_len = max(longitudes) if longitudes else 0

        parrafo_actual = []

        for i, l_raw in enumerate(lineas_raw):
            l_strip = l_raw.strip()
            tiene_sangria = l_raw.startswith('  ') or l_raw.startswith('\t')

            if not parrafo_actual:
                parrafo_actual.append(l_strip)
                continue

            prev_l = lineas_raw[i - 1].strip()
            termina_oracion = bool(re.search(r'[.?!]["\']?$', prev_l))
            
            # Detectar si la línea previa era notablemente corta (típico de última línea de párrafo)
            prev_es_linea_corta = len(prev_l) < (max_len * 0.70)
            
            # Detectar si la línea actual inicia un nuevo párrafo por conector
            es_conector_parrafo = bool(patron_conector_parrafo.match(l_strip))

            es_nuevo_parrafo = termina_oracion and (tiene_sangria or prev_es_linea_corta or es_conector_parrafo)

            if es_nuevo_parrafo:
                parrafos_resultado.append(" ".join(parrafo_actual))
                parrafo_actual = [l_strip]
            else:
                # Es continuación del mismo párrafo
                parrafo_actual.append(l_strip)

        if parrafo_actual:
            parrafos_resultado.append(" ".join(parrafo_actual))

    # Limpiar espacios repetidos dentro de cada párrafo
    parrafos_limpios = []
    for p in parrafos_resultado:
        p_normalizado = re.sub(r'[ \t]+', ' ', p).strip()
        if p_normalizado:
            parrafos_limpios.append(p_normalizado)

    return "\n\n".join(parrafos_limpios)


def extraer_texto_pdf(archivo) -> str:
    """
    Extrae y normaliza el texto de un archivo PDF utilizando pypdf.
    
    Validaciones y comportamientos:
    1. Valida content-type, tamaño (máx 10MB) y encabezado '%PDF-'.
    2. Maneja errores de lectura y archivos PDF corruptos.
    3. Detecta PDFs protegidos con contraseña.
    4. Detecta PDFs sin páginas legibles.
    5. Detecta PDFs escaneados (sin capa de texto seleccionable) con un mensaje claro.
    6. Reconstruye el flujo natural de párrafos eliminando saltos de línea artificiales.
    
    Retorna el texto extraído y normalizado como string con párrafos separados por '\\n\\n'.
    """
    # 1. Validaciones previas de formato, tamaño y encabezado
    validar_archivo_pdf(archivo)

    # 2. Cargar lector de PDF
    try:
        if hasattr(archivo, 'seek'):
            archivo.seek(0)
        reader = pypdf.PdfReader(archivo)
    except PdfReadError as e:
        raise ValidationError({
            "archivo_pdf": f"El archivo PDF está dañado o no tiene un formato válido: {str(e)}"
        })
    except Exception as e:
        raise ValidationError({
            "archivo_pdf": f"Error al abrir el documento PDF: {str(e)}"
        })

    # 3. Validar si está encriptado / con contraseña
    if reader.is_encrypted:
        try:
            decrypt_status = reader.decrypt("")
            if decrypt_status == 0:
                raise ValidationError({
                    "archivo_pdf": "El archivo PDF está protegido con contraseña. Por favor, suba un archivo sin protección."
                })
        except ValidationError:
            raise
        except Exception:
            raise ValidationError({
                "archivo_pdf": "El archivo PDF está protegido con contraseña y no se puede leer."
            })

    # 4. Validar número de páginas
    num_paginas = len(reader.pages)
    if num_paginas == 0:
        raise ValidationError({
            "archivo_pdf": "El archivo PDF no contiene ninguna página."
        })

    # 5. Extraer texto acumulado de todas las páginas preservando estructura de bloques
    textos_paginas = []
    for idx, pagina in enumerate(reader.pages):
        try:
            txt = ""
            try:
                txt = pagina.extract_text(extraction_mode="layout") or ""
            except Exception:
                txt = pagina.extract_text() or ""
            if txt.strip():
                textos_paginas.append(txt.strip())
        except Exception:
            raise ValidationError({
                "archivo_pdf": f"No se pudo extraer texto de la página {idx + 1} del PDF debido a datos corruptos."
            })

    texto_completo = "\n\n".join(textos_paginas)
    texto_normalizado = normalizar_texto_extraido(texto_completo)

    # 6. Detección de PDF escaneado (sin texto seleccionable)
    caracteres_legibles = re.findall(r'[A-Za-z0-9]', texto_normalizado)
    if len(caracteres_legibles) < 20:
        raise ValidationError({
            "archivo_pdf": (
                "El archivo PDF parece ser una imagen escaneada o no contiene texto digital seleccionable. "
                "Por favor, suba un documento digital editable o ingrese el texto del ensayo directamente."
            )
        })

    return texto_normalizado

