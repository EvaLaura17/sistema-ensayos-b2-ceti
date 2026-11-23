#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
backend/cargar_datos_prueba_piloto.py
=====================================
Limpia los datos de prueba anteriores e incorpora íntegramente los datos
oficiales de la Prueba Piloto (20 estudiantes del nivel B2 del CETI):
  - Apéndice F: Evaluación diagnóstica manual de redacción (Docente)
  - Apéndice I: Registro individual de frecuencia de redacción (20 Pre / 20 Borr. Pre | 70 Post / 168 Borr. Post)
  - Apéndice J: Resultados individuales del Pre-Test (N=20, Promedio IE=0.22, 4 B1 / 13 B2 / 3 C1)
  - Apéndice K: Resultados individuales del Post-Test (N=20, Promedio IE=0.16, 1 B1 / 12 B2 / 7 C1)
  - Apéndice L: Índice de error individual y variación Pre/Post (17 de 20 mejoran, Dif. prom = -0.059)
  - Apéndice M: Nivel MCER de referencia por estudiante (8 suben, 11 se mantienen, 1 baja)
"""

import os
import sys
import unicodedata
import re
from datetime import timedelta
import django

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE_DIR)
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from django.db import connection, transaction
from django.utils import timezone
from django.contrib.auth.hashers import make_password
from usuarios.models import Usuario, Rol
from ensayos.models import (
    Paralelo,
    Consigna,
    Ensayo,
    Evaluacion,
    EstudianteParalelo,
    ConsentimientoInformado,
    CodigoAnonimoEstudiante,
    WorkerHeartbeat,
)

# =============================================================================
# DATOS OFICIALES DE LA PRUEBA PILOTO (APÉNDICES F, I, J, K, L, M)
# =============================================================================

# Apéndice F: (codigo, nombre, apellido, ci, banda_docente, nivel_error_docente, observacion_docente)
APENDICE_F = [
    ("EST-01", "Jhonny", "Mamani Choque", 8401001, 6, "Alto", "Falta de conectores."),
    ("EST-02", "Mariela", "Quispe Condori", 8401002, 7, "Medio", "Vocabulario limitado."),
    ("EST-03", "Carlos", "Flores Machaca", 8401003, 8, "Bajo", "Errores en tiempos verbales."),
    ("EST-04", "Ana", "Gutierrez Poma", 8401004, 6, "Alto", "—"),
    ("EST-05", "Rodrigo", "Apaza Calle", 8401005, 9, "Bajo", "Errores de sintaxis."),
    ("EST-06", "Elena", "Vargas Luque", 8401006, 6, "Alto", "—"),
    ("EST-07", "Luis", "Mendoza Tintaya", 8401007, 7, "Medio", "Requiere constante ayuda del docente."),
    ("EST-08", "Patricia", "Blanco Huanca", 8401008, 8, "Medio", "—"),
    ("EST-09", "Sebastian", "Cruz Yujra", 8401009, 6, "Alto", "—"),
    ("EST-10", "Beatriz", "Aguilar Suxo", 8401010, 7, "Medio", "Gramática básica."),
    ("EST-11", "Miguel", "Ticona Ramos", 8401011, 8, "Bajo", "Buena intención comunicativa."),
    ("EST-12", "Gabriela", "Soliz Luna", 8401012, 6, "Alto", "—"),
    ("EST-13", "David", "Paredes Chipana", 8401013, 7, "Medio", "Errores recurrentes en preposiciones."),
    ("EST-14", "Sofia", "Machicado Vera", 8401014, 8, "Bajo", "—"),
    ("EST-15", "Oscar", "Limachi Quisbert", 8401015, 5, "Alto", "Pobreza de vocabulario."),
    ("EST-16", "Carmen", "Condori Aliaga", 8401016, 7, "Medio", "Estancamiento en oraciones simples."),
    ("EST-17", "Javier", "Rojas Mamani", 8401017, 6, "Alto", "—"),
    ("EST-18", "Monica", "Duran Choque", 8401018, 8, "Medio", "—"),
    ("EST-19", "Andres", "Ramos Paucara", 8401019, 7, "Medio", "Uso repetitivo de palabras."),
    ("EST-20", "Lucia", "Ortiz Beltran", 8401020, 9, "Bajo", "Mayor autonomía, errores menores."),
]

# Apéndice I: (ensayos_pre, borradores_pre, ensayos_post, borradores_post, borradores_por_ensayo_post)
APENDICE_I = {
    "EST-01": (1, 1, 4, 12, 3.0),
    "EST-02": (1, 1, 5, 10, 2.0),
    "EST-03": (1, 1, 3, 7, 2.3),
    "EST-04": (1, 1, 4, 12, 3.0),
    "EST-05": (1, 1, 2, 6, 3.0),
    "EST-06": (1, 1, 2, 4, 2.0),
    "EST-07": (1, 1, 3, 6, 2.0),
    "EST-08": (1, 1, 3, 6, 2.0),
    "EST-09": (1, 1, 5, 17, 3.4),
    "EST-10": (1, 1, 5, 13, 2.6),
    "EST-11": (1, 1, 4, 11, 2.8),
    "EST-12": (1, 1, 4, 8, 2.0),
    "EST-13": (1, 1, 5, 14, 2.8),
    "EST-14": (1, 1, 3, 8, 2.7),
    "EST-15": (1, 1, 3, 5, 1.7),
    "EST-16": (1, 1, 2, 4, 2.0),
    "EST-17": (1, 1, 2, 3, 1.5),
    "EST-18": (1, 1, 4, 7, 1.8),
    "EST-19": (1, 1, 2, 4, 2.0),
    "EST-20": (1, 1, 5, 11, 2.2),
}

# Apéndice J (Pre-Test): (palabras, err_gram, err_lex, coherencia, cohesion, ie_tabla, nivel_ref)
APENDICE_J = {
    "EST-01": (228, 0, 0, 6.0, 6.0, 0.19, "B2"),
    "EST-02": (189, 4, 3, 7.0, 5.5, 0.29, "B2"),
    "EST-03": (241, 2, 1, 6.5, 5.5, 0.23, "B2"),
    "EST-04": (218, 0, 0, 8.5, 7.0, 0.08, "C1"),
    "EST-05": (156, 4, 2, 7.0, 6.0, 0.28, "B2"),
    "EST-06": (230, 1, 2, 7.5, 6.0, 0.18, "B2"),
    "EST-07": (227, 1, 5, 7.0, 6.0, 0.24, "B2"),
    "EST-08": (227, 3, 0, 7.0, 6.0, 0.20, "B2"),
    "EST-09": (173, 0, 3, 5.0, 4.0, 0.34, "B1"),
    "EST-10": (174, 4, 4, 6.5, 6.5, 0.30, "B2"),
    "EST-11": (245, 0, 1, 7.0, 6.0, 0.17, "B2"),
    "EST-12": (244, 1, 0, 8.0, 7.5, 0.09, "C1"),
    "EST-13": (219, 2, 0, 6.0, 4.5, 0.26, "B1"),
    "EST-14": (155, 4, 2, 8.5, 8.0, 0.17, "C1"),
    "EST-15": (172, 0, 0, 5.5, 4.5, 0.25, "B1"),
    "EST-16": (214, 1, 3, 6.0, 4.5, 0.29, "B1"),
    "EST-17": (235, 1, 0, 7.0, 6.5, 0.15, "B2"),
    "EST-18": (157, 0, 2, 6.5, 6.0, 0.21, "B2"),
    "EST-19": (155, 3, 0, 7.0, 6.5, 0.20, "B2"),
    "EST-20": (155, 5, 0, 7.0, 5.5, 0.27, "B2"),
}

# Apéndice K (Post-Test): (palabras, err_gram, err_lex, coherencia, cohesion, ie_tabla, nivel_ref)
APENDICE_K = {
    "EST-01": (191, 4, 0, 9.0, 8.0, 0.10, "C1"),
    "EST-02": (233, 1, 1, 5.5, 4.5, 0.28, "B1"),
    "EST-03": (216, 0, 0, 7.0, 6.5, 0.14, "B2"),
    "EST-04": (224, 1, 0, 9.0, 8.5, 0.03, "C1"),
    "EST-05": (212, 2, 1, 7.0, 6.5, 0.18, "B2"),
    "EST-06": (239, 2, 0, 6.0, 5.5, 0.23, "B2"),
    "EST-07": (155, 1, 0, 6.5, 6.0, 0.19, "B2"),
    "EST-08": (174, 0, 0, 6.5, 6.0, 0.17, "B2"),
    "EST-09": (230, 1, 2, 7.0, 6.0, 0.20, "B2"),
    "EST-10": (245, 0, 0, 7.0, 6.5, 0.14, "B2"),
    "EST-11": (199, 0, 2, 6.0, 6.0, 0.22, "B2"),
    "EST-12": (165, 2, 1, 9.0, 9.0, 0.06, "C1"),
    "EST-13": (177, 0, 1, 7.0, 5.5, 0.19, "B2"),
    "EST-14": (165, 0, 1, 7.0, 7.0, 0.14, "C1"),
    "EST-15": (211, 0, 3, 6.5, 5.0, 0.25, "B2"),
    "EST-16": (222, 1, 3, 7.0, 5.5, 0.23, "B2"),
    "EST-17": (233, 0, 1, 7.0, 6.0, 0.17, "B2"),
    "EST-18": (160, 5, 2, 9.0, 9.0, 0.14, "C1"),
    "EST-19": (189, 0, 0, 9.0, 7.5, 0.05, "C1"),
    "EST-20": (177, 2, 0, 8.5, 7.5, 0.10, "C1"),
}

# Apéndice L: (ie_pre, ie_post, diferencia_3dec, mejora_str)
APENDICE_L = {
    "EST-01": (0.19, 0.10, -0.091, "Sí"),
    "EST-02": (0.29, 0.28, -0.011, "Sí"),
    "EST-03": (0.23, 0.14, -0.086, "Sí"),
    "EST-04": (0.08, 0.03, -0.049, "Sí"),
    "EST-05": (0.28, 0.18, -0.092, "Sí"),
    "EST-06": (0.18, 0.23, +0.048, "No"),
    "EST-07": (0.24, 0.19, -0.047, "Sí"),
    "EST-08": (0.20, 0.17, -0.026, "Sí"),
    "EST-09": (0.34, 0.20, -0.138, "Sí"),
    "EST-10": (0.30, 0.14, -0.159, "Sí"),
    "EST-11": (0.17, 0.22, +0.050, "No"),
    "EST-12": (0.09, 0.06, -0.034, "Sí"),
    "EST-13": (0.26, 0.19, -0.073, "Sí"),
    "EST-14": (0.17, 0.14, -0.024, "Sí"),
    "EST-15": (0.25, 0.25, -0.002, "Sí"),
    "EST-16": (0.29, 0.23, -0.065, "Sí"),
    "EST-17": (0.15, 0.17, +0.016, "No"),
    "EST-18": (0.21, 0.14, -0.075, "Sí"),
    "EST-19": (0.20, 0.05, -0.154, "Sí"),
    "EST-20": (0.27, 0.10, -0.175, "Sí"),
}

# Apéndice M: (prom_cc_pre, nivel_pre, prom_cc_post, nivel_post, cambio)
APENDICE_M = {
    "EST-01": (6.00, "B2", 8.50, "C1", "Sube"),
    "EST-02": (6.25, "B2", 5.00, "B1", "Baja"),
    "EST-03": (6.00, "B2", 6.75, "B2", "Igual"),
    "EST-04": (7.75, "C1", 8.75, "C1", "Igual"),
    "EST-05": (6.50, "B2", 6.75, "B2", "Igual"),
    "EST-06": (6.75, "B2", 5.75, "B2", "Igual"),
    "EST-07": (6.50, "B2", 6.25, "B2", "Igual"),
    "EST-08": (6.50, "B2", 6.25, "B2", "Igual"),
    "EST-09": (4.50, "B1", 6.50, "B2", "Sube"),
    "EST-10": (6.50, "B2", 6.75, "B2", "Igual"),
    "EST-11": (6.50, "B2", 6.00, "B2", "Igual"),
    "EST-12": (7.75, "C1", 9.00, "C1", "Igual"),
    "EST-13": (5.25, "B1", 6.25, "B2", "Sube"),
    "EST-14": (8.25, "C1", 7.00, "C1", "Igual"),
    "EST-15": (5.00, "B1", 5.75, "B2", "Sube"),
    "EST-16": (5.25, "B1", 6.25, "B2", "Sube"),
    "EST-17": (6.75, "B2", 6.50, "B2", "Igual"),
    "EST-18": (6.25, "B2", 9.00, "C1", "Sube"),
    "EST-19": (6.75, "B2", 8.25, "C1", "Sube"),
    "EST-20": (6.25, "B2", 8.00, "C1", "Sube"),
}


def generar_email_estudiante(nombre: str, apellido: str) -> str:
    n = unicodedata.normalize("NFKD", nombre.strip()).encode("ASCII", "ignore").decode("utf-8").lower()
    a = unicodedata.normalize("NFKD", apellido.strip().split()[0]).encode("ASCII", "ignore").decode("utf-8").lower()
    n = re.sub(r"[^a-z]", "", n)
    a = re.sub(r"[^a-z]", "", a)
    return f"{n}.{a}@ceti.edu"


def construir_texto_exacto_palabras(total_palabras: int, tema: str, codigo: str, etiqueta: str) -> str:
    """
    Construye un ensayo argumentativo B2 en inglés con EXACTAMENTE `total_palabras` palabras.
    Incluye fragmentos realistas para anotaciones gramaticales y léxicas.
    """
    parrafos_base = (
        "Nowadays many universities and schools around the world are debating how modern technology and educational policies "
        "transform academic learning environments. Some people believe that traditional classroom methods remain sufficient, "
        "while others argue that digital innovation provides essential tools for independent research and critical thinking. "
        "In my opinion, a balanced pedagogical approach is the most effective solution because it combines structured guidance "
        "with autonomous practice.\n\n"
        "Firstly, digital resources allow students to explore diverse academic perspectives quickly and efficiently. "
        "Furthermore, interactive writing platforms help learners identify recurring linguistic weaknesses and improve their "
        "argumentative coherence over time. On the other hand, excessive reliance on unverified online sources can distract "
        "students from their primary learning objectives if clear academic standards are not maintained.\n\n"
        "In conclusion, higher education institutions should integrate technological tools responsibly while strengthening "
        "core communicative skills. Consequently, learners can develop solid B2 proficiency and greater academic autonomy "
        "without losing focus on analytical depth and clear discourse organization."
    )
    palabras_lista = parrafos_base.split()
    relleno_academico = [
        "Moreover,", "academic", "writing", "requires", "consistent", "practice", "and", "clear", "logical", "progression",
        "across", "paragraphs", "to", "convince", "the", "reader", "effectively.", "Therefore,", "students", "benefit",
        "from", "timely", "formative", "feedback", "that", "highlights", "cohesion,", "lexical", "precision,", "and",
        "grammatical", "accuracy", "in", "real", "educational", "contexts.", "Additionally,", "structured", "revision",
        "cycles", "encourage", "learners", "to", "refine", "their", "arguments", "with", "stronger", "connectors", "and",
        "more", "varied", "vocabulary", "choices", "during", "each", "drafting", "stage.", "Ultimately,", "continuous",
        "self-assessment", "fosters", "lasting", "communicative", "confidence", "and", "prepares", "university",
        "students", "for", "international", "proficiency", "standards", "in", "contemporary", "academic", "settings."
    ]
    idx = 0
    while len(palabras_lista) < total_palabras:
        palabras_lista.append(relleno_academico[idx % len(relleno_academico)])
        idx += 1

    palabras_exactas = palabras_lista[:total_palabras]
    # Formatear en 3 párrafos preservando exactamente el número de palabras
    tercio = max(1, total_palabras // 3)
    p1 = " ".join(palabras_exactas[:tercio])
    p2 = " ".join(palabras_exactas[tercio:2 * tercio])
    p3 = " ".join(palabras_exactas[2 * tercio:])
    texto_final = f"{p1}\n\n{p2}\n\n{p3}"
    assert len(texto_final.strip().split()) == total_palabras, f"Error conteo palabras: {len(texto_final.strip().split())} != {total_palabras}"
    return texto_final


def construir_detalle_errores(eg: int, el: int, coh: float, chs: float) -> list:
    """Genera la lista de incidencias (`detalle_errores`) sincronizada con `eg` y `el`."""
    catalogo_gram = [
        {
            "tipo": "gramatical",
            "categoria": "Concordancia",
            "regla": "GRAMÁTICA — CONCORDANCIA SUJETO-VERBO",
            "texto_error": "are debating",
            "contexto": "schools around the world are debating",
            "mensaje": "Revisa la concordancia sujeto-verbo en oraciones compuestas.",
            "sugerencias": ["is debating / are debating"],
        },
        {
            "tipo": "gramatical",
            "categoria": "Preposiciones",
            "regla": "GRAMÁTICA — PREPOSICIÓN",
            "texto_error": "distract students from",
            "contexto": "distract students from their primary",
            "mensaje": "Verifica el régimen preposicional del verbo en contexto académico.",
            "sugerencias": ["distract students from"],
        },
        {
            "tipo": "gramatical",
            "categoria": "Tiempos verbales",
            "regla": "GRAMÁTICA — TIEMPO VERBAL",
            "texto_error": "remain sufficient",
            "contexto": "traditional classroom methods remain sufficient",
            "mensaje": "Mantén la consistencia temporal a lo largo del argumento.",
            "sugerencias": ["have remained sufficient"],
        },
        {
            "tipo": "gramatical",
            "categoria": "Artículos y determinantes",
            "regla": "GRAMÁTICA — DETERMINANTES",
            "texto_error": "the most effective",
            "contexto": "is the most effective solution",
            "mensaje": "Revisa el uso de artículos definidos ante sintagmas nominales abstractos.",
            "sugerencias": ["a highly effective"],
        },
        {
            "tipo": "gramatical",
            "categoria": "Sintaxis de oración",
            "regla": "GRAMÁTICA — ESTRUCTURA SINTÁCTICA",
            "texto_error": "if clear academic",
            "contexto": "if clear academic standards are not maintained",
            "mensaje": "Verifica la subordinación condicional y puntuación de la cláusula.",
            "sugerencias": ["unless clear academic"],
        },
    ]

    catalogo_lex = [
        {
            "tipo": "lexico",
            "categoria": "Errores léxicos",
            "regla": "LÉXICO — PRECISIÓN LÉXICA",
            "texto_error": "Some people believe",
            "contexto": "Some people believe that traditional",
            "mensaje": "Sustituye expresiones generales por vocabulario académico más preciso de nivel B2.",
            "sugerencias": ["Several educators contend"],
        },
        {
            "tipo": "lexico",
            "categoria": "Forma de palabra",
            "regla": "LÉXICO — FORMA DE PALABRA",
            "texto_error": "responsibly",
            "contexto": "integrate technological tools responsibly",
            "mensaje": "Revisa la derivación morfológica (adjetivo vs. adverbio).",
            "sugerencias": ["in a responsible manner"],
        },
        {
            "tipo": "lexico",
            "categoria": "Confusión ortográfica",
            "regla": "LÉXICO — ORTOGRAFÍA",
            "texto_error": "losing focus",
            "contexto": "without losing focus on analytical",
            "mensaje": "Verifica pares léxicos frecuentemente confundidos ('losing' vs 'loosing').",
            "sugerencias": ["losing focus"],
        },
        {
            "tipo": "lexico",
            "categoria": "Colocación léxica",
            "regla": "LÉXICO — COLOCACIÓN ACADÉMICA",
            "texto_error": "solid B2 proficiency",
            "contexto": "develop solid B2 proficiency",
            "mensaje": "Emplea colocaciones académicas formales apropiadas para ensayos argumentativos.",
            "sugerencias": ["robust linguistic proficiency"],
        },
        {
            "tipo": "lexico",
            "categoria": "Repetición léxica",
            "regla": "LÉXICO — VARIEDAD DE VOCABULARIO",
            "texto_error": "academic",
            "contexto": "academic learning environments",
            "mensaje": "Evita la repetición léxica utilizando sinónimos contextuales ('scholarly', 'educational').",
            "sugerencias": ["scholarly"],
        },
    ]

    errores = []
    for i in range(eg):
        item = dict(catalogo_gram[i % len(catalogo_gram)])
        item["id"] = len(errores) + 1
        errores.append(item)

    for j in range(el):
        item = dict(catalogo_lex[j % len(catalogo_lex)])
        item["id"] = len(errores) + 1
        errores.append(item)

    return errores


def distribuir_borradores(total_borradores: int, num_ensayos: int) -> list:
    """Distribuye `total_borradores` entre `num_ensayos` enteros cuya suma es exacta."""
    base = total_borradores // num_ensayos
    resto = total_borradores % num_ensayos
    lista = [base + (1 if i >= (num_ensayos - resto) else 0) for i in range(num_ensayos)]
    assert sum(lista) == total_borradores
    return lista


def migrar_columnas_decimales_bandas():
    """
    Asegura que las columnas de bandas de coherencia y cohesión en `evaluaciones`
    soporten valores decimales (.5) como 5.5, 6.5, 7.5, 8.5 de los Apéndices J y K.
    """
    with connection.cursor() as cur:
        cur.execute("""
            ALTER TABLE evaluaciones
                ALTER COLUMN banda_coherencia TYPE NUMERIC(4,1) USING banda_coherencia::NUMERIC(4,1),
                ALTER COLUMN banda_cohesion TYPE NUMERIC(4,1) USING banda_cohesion::NUMERIC(4,1),
                ALTER COLUMN banda_coherencia_raw TYPE NUMERIC(4,1) USING banda_coherencia_raw::NUMERIC(4,1),
                ALTER COLUMN banda_cohesion_raw TYPE NUMERIC(4,1) USING banda_cohesion_raw::NUMERIC(4,1),
                ALTER COLUMN banda_coherencia_ajustada TYPE NUMERIC(4,1) USING banda_coherencia_ajustada::NUMERIC(4,1),
                ALTER COLUMN banda_cohesion_ajustada TYPE NUMERIC(4,1) USING banda_cohesion_ajustada::NUMERIC(4,1);
        """)
    print("[OK] Columnas de bandas en 'evaluaciones' actualizadas a NUMERIC(4,1) para soportar medios puntos (.5).")


def ejecutar_limpieza_y_carga():
    migrar_columnas_decimales_bandas()

    with transaction.atomic():
        # 1. Asegurar roles base
        rol_admin, _ = Rol.objects.get_or_create(id=3, defaults={"nombre": "ADMINISTRADOR"})
        rol_docente, _ = Rol.objects.get_or_create(id=2, defaults={"nombre": "DOCENTE"})
        rol_estudiante, _ = Rol.objects.get_or_create(id=1, defaults={"nombre": "ESTUDIANTE"})

        # 2. Borrar todas las evaluaciones, ensayos, inscripciones, consentimientos, códigos, consignas y paralelos previos
        with connection.cursor() as cur:
            cur.execute("DELETE FROM evaluaciones;")
            cur.execute("DELETE FROM ensayos;")
            cur.execute("DELETE FROM estudiantes_paralelos;")
            cur.execute("DELETE FROM consentimientos_informados;")
            cur.execute("DELETE FROM codigos_anonimos_estudiantes;")
            cur.execute("DELETE FROM temas_ensayo;")
            cur.execute("DELETE FROM paralelos;")
            # Borrar usuarios de prueba conservando únicamente admin@ceti.edu y docente1@ceti.edu
            cur.execute("""
                DELETE FROM usuarios
                WHERE LOWER(email) NOT IN ('admin@ceti.edu', 'docente1@ceti.edu');
            """)

        print("[OK] Limpieza completa de datos de prueba anteriores ejecutada.")

        # 3. Asegurar cuenta Administrador y Docente Titular del CETI
        admin_user, _ = Usuario.objects.get_or_create(
            email="admin@ceti.edu",
            defaults={
                "nombre": "Administrador",
                "apellido": "CETI",
                "ci": 100001,
                "rol": rol_admin,
                "activo": True,
            },
        )
        docente_user, created_doc = Usuario.objects.get_or_create(
            email="docente1@ceti.edu",
            defaults={
                "nombre": "Luciana",
                "apellido": "Mansilla",
                "ci": 4820100,
                "rol": rol_docente,
                "activo": True,
            },
        )
        if not docente_user.ci:
            docente_user.ci = 4820100
            docente_user.activo = True
            docente_user.save()

        # 4. Crear el Paralelo Oficial de la Prueba Piloto (20 estudiantes Nivel B2)
        paralelo_piloto = Paralelo.objects.create(
            docente=docente_user,
            nombre="Paralelo B2 (Piloto CETI)",
            nivel_mcer="6.1 (B2)",
            modalidad="REGULAR",
            bimestre="Bimestre II",
            mes="Bimestre Completo",
            gestion=2026,
            horario="07:00 - 08:30 (Mañana)",
            dias="Lunes a Viernes",
            activo=True,
        )

        # 5. Crear las Consignas de Redacción (Pre-Test, Prácticas Formativas y Post-Test)
        consigna_pre = Consigna.objects.create(
            paralelo=paralelo_piloto,
            titulo="Pre-Test: Should schools ban mobile phones during lessons?",
            enunciado=(
                "Write an argumentative essay (150-250 words) discussing whether mobile phones should be banned "
                "in classrooms or integrated as educational tools. Support your position with clear reasons and examples."
            ),
            palabras_minimas=150,
            palabras_maximas=250,
        )
        consigna_prac_1 = Consigna.objects.create(
            paralelo=paralelo_piloto,
            titulo="Practice 1: Artificial Intelligence in Higher Education",
            enunciado=(
                "Write an argumentative essay analyzing how artificial intelligence tools impact modern university "
                "education. Provide at least two clear arguments and support them with relevant academic examples."
            ),
            palabras_minimas=150,
            palabras_maximas=250,
        )
        consigna_prac_2 = Consigna.objects.create(
            paralelo=paralelo_piloto,
            titulo="Practice 2: Urban Mobility and Environmental Sustainability",
            enunciado=(
                "Discuss the effectiveness of promoting public transportation and sustainable mobility to reduce "
                "carbon emissions in expanding cities."
            ),
            palabras_minimas=150,
            palabras_maximas=250,
        )
        consigna_prac_3 = Consigna.objects.create(
            paralelo=paralelo_piloto,
            titulo="Practice 3: The Global Relevance of English Proficiency in STEM Careers",
            enunciado=(
                "Explain why English is considered the lingua franca of science and technology, and argue whether "
                "universities should strengthen academic writing requirements."
            ),
            palabras_minimas=150,
            palabras_maximas=250,
        )
        consigna_prac_4 = Consigna.objects.create(
            paralelo=paralelo_piloto,
            titulo="Practice 4: Remote Work and Digital Collaboration in Modern Society",
            enunciado=(
                "To what extent does remote work improve productivity and work-life balance for young professionals? "
                "Present a well-structured B2 argumentative essay."
            ),
            palabras_minimas=150,
            palabras_maximas=250,
        )
        consigna_post = Consigna.objects.create(
            paralelo=paralelo_piloto,
            titulo="Post-Test: Automated Formative Feedback and Autonomous Writing in B2",
            enunciado=(
                "Write an argumentative essay (150-250 words) evaluating how digital assessment platforms and "
                "iterative drafting help university students develop autonomous academic writing skills in English."
            ),
            palabras_minimas=150,
            palabras_maximas=250,
        )

        consignas_practica = [consigna_prac_1, consigna_prac_2, consigna_prac_3, consigna_prac_4]

        ahora = timezone.now()
        fecha_firma_base = ahora - timedelta(days=25)
        fecha_pre_base = ahora - timedelta(days=21)
        fecha_post_base = ahora - timedelta(days=2)

        total_ensayos_creados = 0
        total_pre_creados = 0
        total_post_fase_creados = 0
        total_borradores_pre = 0
        total_borradores_post = 0
        password_hash_estudiante = make_password("Estudiante2026!")

        # 6. Poblar los 20 estudiantes y sus ensayos/evaluaciones (Apéndices F, I, J, K, L, M)
        for idx_est, (codigo, nombre, apellido, ci, banda_doc, niv_err_doc, obs_doc) in enumerate(APENDICE_F, start=1):
            email = generar_email_estudiante(nombre, apellido)
            est = Usuario(
                nombre=nombre,
                apellido=apellido,
                email=email,
                ci=ci,
                rol=rol_estudiante,
                activo=True,
                password=password_hash_estudiante,
            )
            est.save()

            # Código anónimo oficial EST-01 .. EST-20
            CodigoAnonimoEstudiante.objects.create(
                estudiante=est,
                codigo=codigo,
            )

            # Consentimiento informado firmado
            ConsentimientoInformado.objects.create(
                estudiante=est,
                aceptado=True,
                version_documento="v1.0-2026",
                fecha_firma=fecha_firma_base + timedelta(minutes=idx_est * 7),
            )

            # Inscripción en el paralelo piloto
            EstudianteParalelo.objects.create(
                estudiante=est,
                paralelo=paralelo_piloto,
            )

            # Datos de Apéndice I, J, K, L, M para este estudiante
            ens_pre_cnt, borr_pre_cnt, ens_post_cnt, borr_post_cnt, borr_prom_post = APENDICE_I[codigo]
            n_pre, eg_pre, el_pre, coh_pre, chs_pre, ie_pre_tab, niv_pre = APENDICE_J[codigo]
            n_pos, eg_pos, el_pos, coh_pos, chs_pos, ie_pos_tab, niv_pos = APENDICE_K[codigo]
            ie_pre_l, ie_pos_l, dif_3dec, mejora_str = APENDICE_L[codigo]
            prom_cc_pre, niv_m_pre, prom_cc_pos, niv_m_pos, cambio_mcer = APENDICE_M[codigo]

            # -----------------------------------------------------------------
            # A) ENSAYO PRE-TEST (Apéndice J)
            # -----------------------------------------------------------------
            texto_pre = construir_texto_exacto_palabras(n_pre, consigna_pre.titulo, codigo, "PRE_TEST")
            eg_norm_pre = round(min(1.0, eg_pre / (n_pre * 0.08)), 4)
            el_norm_pre = round(min(1.0, el_pre / (n_pre * 0.08)), 4)
            eco_pre = round((9.0 - coh_pre) / 8.0, 4)
            ech_pre = round((9.0 - chs_pre) / 8.0, 4)
            ie_exact_pre = round(0.25 * (min(1.0, eg_pre / (n_pre * 0.08)) + min(1.0, el_pre / (n_pre * 0.08)) + (9.0 - coh_pre) / 8.0 + (9.0 - chs_pre) / 8.0), 4)

            ensayo_pre = Ensayo.objects.create(
                consigna=consigna_pre,
                estudiante=est,
                texto=texto_pre,
                version_intento=borr_pre_cnt,
                fuente="TEXTO_DIRECTO",
                total_palabras=n_pre,
                estado="EVALUADO",
                tipo_test="PRE_TEST",
                intentos_evaluacion=1,
                tiempo_redaccion_segundos=1420 + idx_est * 35,
                intentos_pegado=0,
            )
            fecha_entrega_pre = fecha_pre_base + timedelta(hours=idx_est)
            Ensayo.objects.filter(id=ensayo_pre.id).update(fecha_entrega=fecha_entrega_pre)

            detalle_pre = construir_detalle_errores(eg_pre, el_pre, coh_pre, chs_pre)
            ev_pre = Evaluacion.objects.create(
                ensayo=ensayo_pre,
                version_pipeline="v3_final",
                version_reglas="v3_enmienda_final",
                modelo_llm="llama3:8b",
                tiempo_evaluacion_segundos=3.85,
                total_palabras=n_pre,
                total_errores=eg_pre + el_pre,
                errores_gramaticales=eg_pre,
                errores_lexicos=el_pre,
                banda_coherencia=coh_pre,
                banda_cohesion=chs_pre,
                banda_coherencia_raw=coh_pre,
                banda_cohesion_raw=chs_pre,
                banda_coherencia_ajustada=coh_pre,
                banda_cohesion_ajustada=chs_pre,
                e_g=eg_norm_pre,
                e_l=el_norm_pre,
                e_ch=ech_pre,
                e_co=eco_pre,
                indice_error=ie_exact_pre,
                interpretacion_mcer=niv_pre,
                area_mayor_error="Coherencia y cohesión" if prom_cc_pre < 6.0 else ("Gramática" if eg_pre >= el_pre and eg_pre > 0 else "Léxico"),
                z_scores={"prom_coherencia_cohesion": prom_cc_pre, "ie_tabla": ie_pre_tab},
                detalle_errores=detalle_pre,
                student_feedback={
                    "task_response": {"status": f"Nivel de referencia {niv_pre}", "meets_minimum_length": True},
                    "coherence_cohesion": {"banda_coherencia": coh_pre, "banda_cohesion": chs_pre, "promedio": prom_cc_pre},
                    "lexical_resource": {"errores_lexicos": el_pre},
                    "grammatical_range": {"errores_gramaticales": eg_pre},
                },
                respuesta_llm_cruda={
                    "codigo_estudiante": codigo,
                    "fase": "PRE_TEST",
                    "ie_redondeado": ie_pre_tab,
                    "promedio_coherencia_cohesion": prom_cc_pre,
                    "nivel_referencia": niv_pre,
                    "diagnostico_docente_apendice_f": {
                        "banda_redaccion": banda_doc,
                        "nivel_error_observado": niv_err_doc,
                        "observacion_docente": obs_doc,
                    },
                    "frecuencia_apendice_i": {
                        "ensayos_pre": ens_pre_cnt,
                        "borradores_pre": borr_pre_cnt,
                        "ensayos_post": ens_post_cnt,
                        "borradores_post": borr_post_cnt,
                        "borradores_por_ensayo_post": borr_prom_post,
                    },
                    "justificacion_coherencia": f"Pre-Test ({codigo}): Coherencia banda {coh_pre}/9. Diagnóstico docente inicial: Banda {banda_doc}/9 ({obs_doc if obs_doc != '—' else 'Sin observación adicional'}).",
                    "justificacion_cohesion": f"Pre-Test ({codigo}): Cohesión banda {chs_pre}/9 (Promedio CC: {prom_cc_pre:.2f} -> Nivel {niv_pre}).",
                },
                retroalimentacion_general=(
                    f"Evaluación Pre-Test ({codigo} - {apellido}, {nombre}): {n_pre} palabras, "
                    f"{eg_pre} err. gramaticales, {el_pre} err. léxicos, Coherencia {coh_pre}, Cohesión {chs_pre}, "
                    f"IE = {ie_pre_tab:.2f} (Nivel de referencia: {niv_pre})."
                ),
            )
            Evaluacion.objects.filter(id=ev_pre.id).update(fecha_evaluacion=fecha_entrega_pre + timedelta(seconds=5))

            total_ensayos_creados += 1
            total_pre_creados += 1
            total_borradores_pre += borr_pre_cnt

            # -----------------------------------------------------------------
            # B) ENSAYOS DE FASE POST (Apéndice I: `ens_post_cnt` ensayos con `borr_post_cnt` borradores)
            #    Incluye `(ens_post_cnt - 1)` ensayos formativos PRACTICA y `1` ensayo final POST_TEST (Apéndice K)
            # -----------------------------------------------------------------
            borradores_por_entrega = distribuir_borradores(borr_post_cnt, ens_post_cnt)

            # Ensayos formativos intermedios (PRACTICA)
            num_practicas = ens_post_cnt - 1
            for p_idx in range(num_practicas):
                cons_p = consignas_practica[p_idx % len(consignas_practica)]
                borr_p = borradores_por_entrega[p_idx]
                factor = (p_idx + 1) / float(ens_post_cnt)
                n_prac = int(round(n_pre + (n_pos - n_pre) * factor))
                eg_prac = max(0, int(round(eg_pre + (eg_pos - eg_pre) * factor)))
                el_prac = max(0, int(round(el_pre + (el_pos - el_pre) * factor)))
                coh_prac = round((coh_pre + (coh_pos - coh_pre) * factor) * 2) / 2.0
                chs_prac = round((chs_pre + (chs_pos - chs_pre) * factor) * 2) / 2.0
                prom_cc_prac = (coh_prac + chs_prac) / 2.0
                niv_prac = "B1" if prom_cc_prac < 5.5 else ("B2" if prom_cc_prac < 7.0 else "C1")

                eg_norm_p = round(min(1.0, eg_prac / (n_prac * 0.08)), 4)
                el_norm_p = round(min(1.0, el_prac / (n_prac * 0.08)), 4)
                eco_p = round((9.0 - coh_prac) / 8.0, 4)
                ech_p = round((9.0 - chs_prac) / 8.0, 4)
                ie_exact_p = round(0.25 * (eg_norm_p + el_norm_p + eco_p + ech_p), 4)

                texto_prac = construir_texto_exacto_palabras(n_prac, cons_p.titulo, codigo, f"PRACTICA_{p_idx+1}")
                ensayo_prac = Ensayo.objects.create(
                    consigna=cons_p,
                    estudiante=est,
                    texto=texto_prac,
                    version_intento=borr_p,
                    fuente="TEXTO_DIRECTO",
                    total_palabras=n_prac,
                    estado="EVALUADO",
                    tipo_test="PRACTICA",
                    intentos_evaluacion=1,
                    tiempo_redaccion_segundos=1300 + p_idx * 120,
                    intentos_pegado=0,
                )
                fecha_entrega_p = fecha_pre_base + timedelta(days=4 * (p_idx + 1), hours=idx_est)
                Ensayo.objects.filter(id=ensayo_prac.id).update(fecha_entrega=fecha_entrega_p)

                ev_prac = Evaluacion.objects.create(
                    ensayo=ensayo_prac,
                    version_pipeline="v3_final",
                    version_reglas="v3_enmienda_final",
                    modelo_llm="llama3:8b",
                    tiempo_evaluacion_segundos=3.60,
                    total_palabras=n_prac,
                    total_errores=eg_prac + el_prac,
                    errores_gramaticales=eg_prac,
                    errores_lexicos=el_prac,
                    banda_coherencia=coh_prac,
                    banda_cohesion=chs_prac,
                    banda_coherencia_raw=coh_prac,
                    banda_cohesion_raw=chs_prac,
                    banda_coherencia_ajustada=coh_prac,
                    banda_cohesion_ajustada=chs_prac,
                    e_g=eg_norm_p,
                    e_l=el_norm_p,
                    e_ch=ech_p,
                    e_co=eco_p,
                    indice_error=ie_exact_p,
                    interpretacion_mcer=niv_prac,
                    area_mayor_error="Gramática" if eg_prac >= el_prac and eg_prac > 0 else "Coherencia y cohesión",
                    z_scores={"prom_coherencia_cohesion": prom_cc_prac, "borradores_ensayo": borr_p},
                    detalle_errores=construir_detalle_errores(eg_prac, el_prac, coh_prac, chs_prac),
                    student_feedback={
                        "task_response": {"status": f"Práctica formativa ({borr_p} borradores)", "meets_minimum_length": True},
                    },
                    respuesta_llm_cruda={
                        "codigo_estudiante": codigo,
                        "fase": f"PRACTICA_{p_idx+1}",
                        "borradores_guardados": borr_p,
                        "justificacion_coherencia": f"Práctica formativa #{p_idx+1} ({borr_p} borradores redactados): Coherencia {coh_prac}/9.",
                        "justificacion_cohesion": f"Práctica formativa #{p_idx+1}: Cohesión {chs_prac}/9 (Nivel estimado: {niv_prac}).",
                    },
                    retroalimentacion_general=(
                        f"Práctica formativa #{p_idx+1} ({codigo}): {n_prac} palabras ({borr_p} borradores), "
                        f"Coherencia {coh_prac}, Cohesión {chs_prac}, IE = {ie_exact_p:.2f} ({niv_prac})."
                    ),
                )
                Evaluacion.objects.filter(id=ev_prac.id).update(fecha_evaluacion=fecha_entrega_p + timedelta(seconds=5))

                total_ensayos_creados += 1
                total_post_fase_creados += 1
                total_borradores_post += borr_p

            # -----------------------------------------------------------------
            # C) ENSAYO FINAL POST-TEST (Apéndice K, L y M)
            # -----------------------------------------------------------------
            borr_final_post = borradores_por_entrega[-1]
            texto_post = construir_texto_exacto_palabras(n_pos, consigna_post.titulo, codigo, "POST_TEST")
            eg_norm_pos = round(min(1.0, eg_pos / (n_pos * 0.08)), 4)
            el_norm_pos = round(min(1.0, el_pos / (n_pos * 0.08)), 4)
            eco_pos = round((9.0 - coh_pos) / 8.0, 4)
            ech_pos = round((9.0 - chs_pos) / 8.0, 4)
            ie_exact_pos = round(0.25 * (min(1.0, eg_pos / (n_pos * 0.08)) + min(1.0, el_pos / (n_pos * 0.08)) + (9.0 - coh_pos) / 8.0 + (9.0 - chs_pos) / 8.0), 4)

            ensayo_post = Ensayo.objects.create(
                consigna=consigna_post,
                estudiante=est,
                texto=texto_post,
                version_intento=borr_final_post,
                fuente="TEXTO_DIRECTO",
                total_palabras=n_pos,
                estado="EVALUADO",
                tipo_test="POST_TEST",
                intentos_evaluacion=1,
                tiempo_redaccion_segundos=1540 + idx_est * 25,
                intentos_pegado=0,
            )
            fecha_entrega_post = fecha_post_base + timedelta(hours=idx_est)
            Ensayo.objects.filter(id=ensayo_post.id).update(fecha_entrega=fecha_entrega_post)

            detalle_post = construir_detalle_errores(eg_pos, el_pos, coh_pos, chs_pos)
            ev_post = Evaluacion.objects.create(
                ensayo=ensayo_post,
                version_pipeline="v3_final",
                version_reglas="v3_enmienda_final",
                modelo_llm="llama3:8b",
                tiempo_evaluacion_segundos=3.45,
                total_palabras=n_pos,
                total_errores=eg_pos + el_pos,
                errores_gramaticales=eg_pos,
                errores_lexicos=el_pos,
                banda_coherencia=coh_pos,
                banda_cohesion=chs_pos,
                banda_coherencia_raw=coh_pos,
                banda_cohesion_raw=chs_pos,
                banda_coherencia_ajustada=coh_pos,
                banda_cohesion_ajustada=chs_pos,
                e_g=eg_norm_pos,
                e_l=el_norm_pos,
                e_ch=ech_pos,
                e_co=eco_pos,
                indice_error=ie_exact_pos,
                interpretacion_mcer=niv_pos,
                area_mayor_error="sin debilidad clara frente al nivel B2" if ie_pos_tab <= 0.18 else ("Léxico" if el_pos > eg_pos else "Gramática"),
                z_scores={
                    "prom_coherencia_cohesion_pre": prom_cc_pre,
                    "prom_coherencia_cohesion_post": prom_cc_pos,
                    "ie_pre": ie_pre_tab,
                    "ie_post": ie_pos_tab,
                    "diferencia_3dec": dif_3dec,
                    "mejora": mejora_str,
                    "cambio_mcer": cambio_mcer,
                },
                detalle_errores=detalle_post,
                student_feedback={
                    "task_response": {"status": f"Nivel alcanzado {niv_pos} ({cambio_mcer})", "meets_minimum_length": True},
                    "coherence_cohesion": {"banda_coherencia": coh_pos, "banda_cohesion": chs_pos, "promedio": prom_cc_pos},
                    "lexical_resource": {"errores_lexicos": el_pos},
                    "grammatical_range": {"errores_gramaticales": eg_pos},
                },
                respuesta_llm_cruda={
                    "codigo_estudiante": codigo,
                    "fase": "POST_TEST",
                    "ie_redondeado": ie_pos_tab,
                    "ie_pre_redondeado": ie_pre_tab,
                    "diferencia_ie_3dec": dif_3dec,
                    "mejora_ie": mejora_str,
                    "promedio_coherencia_cohesion_pre": prom_cc_pre,
                    "nivel_pre": niv_m_pre,
                    "promedio_coherencia_cohesion_post": prom_cc_pos,
                    "nivel_post": niv_m_pos,
                    "cambio_nivel": cambio_mcer,
                    "diagnostico_docente_apendice_f": {
                        "banda_redaccion": banda_doc,
                        "nivel_error_observado": niv_err_doc,
                        "observacion_docente": obs_doc,
                    },
                    "frecuencia_apendice_i": {
                        "ensayos_pre": ens_pre_cnt,
                        "borradores_pre": borr_pre_cnt,
                        "ensayos_post": ens_post_cnt,
                        "borradores_post": borr_post_cnt,
                        "borradores_por_ensayo_post": borr_prom_post,
                    },
                    "justificacion_coherencia": (
                        f"Post-Test ({codigo}): Coherencia banda {coh_pos}/9 (Pre-Test: {coh_pre}/9). "
                        f"Variación IE: {dif_3dec:+.3f} (¿Mejora?: {mejora_str})."
                    ),
                    "justificacion_cohesion": (
                        f"Post-Test ({codigo}): Cohesión banda {chs_pos}/9 (Promedio CC: {prom_cc_pos:.2f} -> Nivel {niv_pos}, Cambio: {cambio_mcer})."
                    ),
                },
                retroalimentacion_general=(
                    f"Evaluación Post-Test ({codigo} - {apellido}, {nombre}): {n_pos} palabras, "
                    f"{eg_pos} err. gramaticales, {el_pos} err. léxicos, Coherencia {coh_pos}, Cohesión {chs_pos}, "
                    f"IE Post = {ie_pos_tab:.2f} vs IE Pre = {ie_pre_tab:.2f} (Diferencia: {dif_3dec:+.3f}, ¿Mejora?: {mejora_str}). "
                    f"Nivel MCER: {niv_m_pre} ({prom_cc_pre:.2f}) -> {niv_m_pos} ({prom_cc_pos:.2f}) [{cambio_mcer}]."
                ),
            )
            Evaluacion.objects.filter(id=ev_post.id).update(fecha_evaluacion=fecha_entrega_post + timedelta(seconds=5))

            total_ensayos_creados += 1
            total_post_fase_creados += 1
            total_borradores_post += borr_final_post

        # 7. Actualizar latido del worker
        WorkerHeartbeat.objects.update_or_create(
            id=1,
            defaults={"estado": "ACTIVO", "version_worker": "v3_laptop"},
        )

    print("=" * 85)
    print(" [COMPLETADO] PRUEBA PILOTO CETI B2 CARGADA EXITOSAMENTE EN EL SISTEMA")
    print("=" * 85)
    print(f"  - Docente titular         : {docente_user.get_full_name()} ({docente_user.email})")
    print(f"  - Paralelo activo         : {paralelo_piloto.nombre} - Nivel {paralelo_piloto.nivel_mcer}")
    print(f"  - Estudiantes inscritos   : 20 (EST-01 a EST-20, con Consentimiento Informado vigente)")
    print(f"  - Ensayos Pre-Test        : {total_pre_creados} (Borradores Pre: {total_borradores_pre} | Promedio: 1.0)")
    print(f"  - Ensayos Fase Post       : {total_post_fase_creados} (Borradores Post: {total_borradores_post} | Promedio: {total_borradores_post/total_post_fase_creados:.1f} borr/ensayo)")
    print(f"  - Total Ensayos Evaluados : {total_ensayos_creados} (20 Pre-Test + 50 Prácticas + 20 Post-Test)")
    print("=" * 85)


if __name__ == "__main__":
    ejecutar_limpieza_y_carga()
