"""
backend/ensayos/consentimiento_texto.py
=======================================
ARCHIVO ÚNICO EDITABLE DEL TEXTO DE CONSENTIMIENTO INFORMADO (PILOTO CETI B2).
Puedes reemplazar libremente el contenido de `TITULO_CONSENTIMIENTO`,
`SECCIONES_CONSENTIMIENTO` y `DECLARACION_ACEPTACION` en este archivo;
tanto el backend como el modal del frontend leen el texto desde aquí.
"""

VERSION_DOCUMENTO_CONSENTIMIENTO = "v1.0-2026"

TITULO_CONSENTIMIENTO = (
    "Consentimiento Informado para el Uso del Sistema de Evaluación Formativa de Ensayos B2 (CETI)"
)

INTRODUCCION_CONSENTIMIENTO = (
    "Texto provisional (reemplazable por la investigadora). Antes de utilizar el redactor y enviar "
    "ensayos en la plataforma EssayCoach del Centro de Enseñanza y Traducción de Idiomas (CETI), "
    "por favor lee detenidamente las siguientes condiciones del estudio piloto:"
)

SECCIONES_CONSENTIMIENTO = [
    {
        "titulo": "1. Almacenamiento en la nube (AWS EE. UU.) y seudonimización",
        "contenido": (
            "Los textos de los ensayos y los resultados de evaluación se almacenan de forma segura "
            "y cifrada en tránsito (TLS/SSL) en infraestructura en la nube alojada en Amazon Web Services "
            "(AWS, región Estados Unidos — us-east-1) a través de Supabase PostgreSQL y Render. "
            "Para fines de análisis académico, tu identidad se protege mediante un código anónimo "
            "institucional sin exponer tu nombre ni documento de identidad."
        ),
    },
    {
        "titulo": "2. Registro de tiempo de redacción e intentos de pegado",
        "contenido": (
            "Durante el uso del editor, el sistema registra únicamente métricas pedagógicas de proceso: "
            "el tiempo de redacción activo en segundos, el conteo de intentos de pegado de texto externo "
            "y el guardado temporal de borradores, con el único propósito de resguardar la validez "
            "académica de las prácticas y pruebas del nivel B2."
        ),
    },
    {
        "titulo": "3. Carácter orientativo y formativo de los resultados",
        "contenido": (
            "El Índice de Error (IE), las bandas estimadas de coherencia y cohesión y los comentarios "
            "generados automáticamente por el sistema tienen carácter estrictamente orientativo y "
            "formativo para apoyar tu práctica de escritura en inglés. No sustituyen el criterio "
            "pedagógico ni la calificación oficial asignada por tu docente del CETI."
        ),
    },
    {
        "titulo": "4. Participación voluntaria y derecho de retiro",
        "contenido": (
            "Tu participación en el estudio es voluntaria. Puedes retirar tu consentimiento en cualquier "
            "momento desde la propia plataforma sin ningún perjuicio académico ni afectación a tus "
            "calificaciones en el curso. Al retirar el consentimiento, el envío y guardado de nuevos "
            "ensayos en la plataforma quedará deshabilitado hasta que decidas volver a aceptarlo."
        ),
    },
]

DECLARACION_ACEPTACION = (
    "He leído y comprendido la información anterior y acepto voluntariamente participar y utilizar "
    "el sistema bajo las condiciones descritas."
)


def obtener_documento_consentimiento() -> dict:
    """Devuelve la estructura completa del documento de consentimiento para el frontend."""
    return {
        "version_documento": VERSION_DOCUMENTO_CONSENTIMIENTO,
        "titulo": TITULO_CONSENTIMIENTO,
        "introduccion": INTRODUCCION_CONSENTIMIENTO,
        "secciones": SECCIONES_CONSENTIMIENTO,
        "declaracion_aceptacion": DECLARACION_ACEPTACION,
    }

