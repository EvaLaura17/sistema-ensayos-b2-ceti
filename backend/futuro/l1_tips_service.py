"""
backend/futuro/l1_tips_service.py
=================================
Módulo aislado (fuera de `evaluaciones/` y sin importarse en ningún servicio activo)
para conservar `detectar_interferencias_l1_spanish()` de cara a trabajo futuro.

FALSOS POSITIVOS DETECTADOS EN LA REGRESIÓN CONTRA LOS 155 ENSAYOS VALIDADOS (v3):
----------------------------------------------------------------------------------
La regla #7 (`L1_SPANISH_CORRELATIVE_PARALLELISM`, patrón `r'\\bis\\s+not\\s+only\\s+([a-z]+)\\b'`)
excluye únicamente `['a', 'the', 'to']` y palabras terminadas en `-ing`, provocando
2 falsos positivos sobre construcciones gramaticalmente válidas en inglés:

1. Ensayo `e757a0de` (IELTS 7.0 / C1+):
   - Fragmento marcado erróneamente: `"is not only an"` (artículo indefinido `an` no incluido en la lista de exclusión).
   - Sugerencia errónea generada: `"is not only about aning"`.
   - Impacto en regresión: E_g subió de 1 -> 2, e_g de 0.3407 -> 0.5944, IE de 0.2512 -> 0.3146.

2. Ensayo `ca8cc537` (IELTS 7.0 / C1+):
   - Fragmento marcado erróneamente: `"is not only convenient"` (adjetivo predicativo `convenient` válido tras cópula).
   - Sugerencia errónea generada: `"is not only about convenienting"`.
   - Impacto en regresión: E_g subió de 1 -> 2, e_g de 0.3219 -> 0.5625, IE de 0.3305 -> 0.3906.
"""

import re


def detectar_interferencias_l1_spanish(texto: str) -> list:
    """
    Detecta patrones frecuentes de interferencia lingüística español-inglés (L1 transfer)
    típicos de estudiantes hispanohablantes en nivel B2 (MCER) que las reglas genéricas
    nativas de LanguageTool pasan por alto:
      1. Sustantivos incontables pluralizados erróneamente (feedbacks, academic contents, informations, etc.)
      2. Omisión de genitivo posesivo en sustantivos regulares plurales (students development, teachers role)
      3. Verbo base tras preposiciones en vez de gerundio (without eliminate, without depend)
      4. Régimen preposicional erróneo por transferencia literal del español (without depend of -> depend on, lack of -> lack)
      5. Confusión morfológica entre participios en -ing y -ed en estados emocionales humanos (is depressing -> is depressed)
      6. Estructura correlativa defectuosa tras cópula (is not only transmit -> is not only about transmitting)
      7. Concordancia de pronombre relativo con antecedente plural (abilities, which is -> which are)
      8. Redundancia retórica / pleonasmo de opinión (In my opinion I think that -> In my opinion, / I believe that)
    """
    if not texto:
        return []

    incidencias = []

    # 1. Sustantivos incontables pluralizados erróneamente
    incontables = [
        (
            r'\b(immediate\s+|positive\s+|constructive\s+)?feedbacks\b',
            'immediate feedback',
            'feedbacks',
            'LÉXICO — SUSTANTIVO INCONTABLE',
            'En inglés, "feedback" es un sustantivo incontable (*feedbacks). Influencia del español "retroalimentaciones".'
        ),
        (
            r'\bacademic\s+contents\b',
            'academic content',
            'academic contents',
            'LÉXICO — PRECISIÓN LÉXICA',
            'En inglés académico se utiliza "academic content" en singular incontable (influencia del español "contenidos académicos").'
        ),
        (
            r'\b(useful\s+|detailed\s+)?informations\b',
            'information',
            'informations',
            'LÉXICO — SUSTANTIVO INCONTABLE',
            '"Information" es incontable en inglés (*informations).'
        ),
        (
            r'\b(good\s+|valuable\s+)?advices\b',
            'advice',
            'advices',
            'LÉXICO — SUSTANTIVO INCONTABLE',
            '"Advice" es incontable en inglés (*advices).'
        ),
    ]
    for pat, sug_full, match_key, cat, msg in incontables:
        for m in re.finditer(pat, texto, flags=re.IGNORECASE):
            sug = sug_full if ('immediate' in m.group(0).lower() or 'academic' in m.group(0).lower()) else sug_full
            incidencias.append({
                'tipo': 'lexico',
                'regla': 'L1_SPANISH_UNCOUNTABLE_NOUN',
                'categoria': cat,
                'texto_error': m.group(0),
                'offset': m.start(),
                'longitud': len(m.group(0)),
                'mensaje': msg,
                'sugerencias': [sug],
                'es_consejo': False,
                'excluido_ie': False
            })

    # 2. Omisión de genitivo posesivo en sustantivos regulares en plural
    genitivos = [
        (r'\bstudents\s+development\b', "students' development", 'PUNTUACIÓN / MORFOSINTAXIS', 'Falta del apóstrofe de posesión en sustantivo plural regular ("students\' development").'),
        (r'\bteachers\s+(role|performance|guidance|rights)\b', r"teachers' \1", 'PUNTUACIÓN / MORFOSINTAXIS', 'Falta del apóstrofe de posesión en sustantivo plural regular ("teachers\'").'),
        (r'\bworkers\s+(rights|conditions|skills)\b', r"workers' \1", 'PUNTUACIÓN / MORFOSINTAXIS', 'Falta del apóstrofe de posesión en sustantivo plural regular ("workers\'").'),
    ]
    for pat, sug, cat, msg in genitivos:
        for m in re.finditer(pat, texto, flags=re.IGNORECASE):
            sug_val = re.sub(pat, sug, m.group(0), flags=re.IGNORECASE)
            incidencias.append({
                'tipo': 'gramatical',
                'regla': 'L1_SPANISH_MISSING_GENITIVE',
                'categoria': cat,
                'texto_error': m.group(0),
                'offset': m.start(),
                'longitud': len(m.group(0)),
                'mensaje': msg,
                'sugerencias': [sug_val],
                'es_consejo': False,
                'excluido_ie': False
            })

    # 3. without depend of (combina gerundio tras preposición + régimen on de depend)
    for m in re.finditer(r'\bwithout\s+depend\s+of\b', texto, flags=re.IGNORECASE):
        incidencias.append({
            'tipo': 'gramatical',
            'regla': 'L1_SPANISH_PREP_REGIME_GERUND',
            'categoria': 'SINTAXIS Y PREPOSICIONES',
            'texto_error': m.group(0),
            'offset': m.start(),
            'longitud': len(m.group(0)),
            'mensaje': 'Doble error por interferencia de L1: no aplicar gerundio tras preposición ("without depending") y traducir "depender de" como "depend of" en lugar de "depend on".',
            'sugerencias': ['without depending on'],
            'es_consejo': False,
            'excluido_ie': False
        })

    # 4. without + verbo base (omisión de gerundio tras preposición)
    for m in re.finditer(r'\bwithout\s+(eliminate|consider|take|make|have|use|provide)\b', texto, flags=re.IGNORECASE):
        v = m.group(1)
        v_ing = v[:-1] + 'ing' if v.endswith('e') and not v.endswith('ee') else v + 'ing'
        incidencias.append({
            'tipo': 'gramatical',
            'regla': 'L1_SPANISH_PREP_VERB_ING',
            'categoria': 'SINTAXIS — GERUNDIO TRAS PREPOSICIÓN',
            'texto_error': m.group(0),
            'offset': m.start(),
            'longitud': len(m.group(0)),
            'mensaje': f'Toda preposición en inglés ("without") exige que el verbo subordinado adopte la forma en gerundio (-ing): "without {v_ing}".',
            'sugerencias': [f'without {v_ing}'],
            'es_consejo': False,
            'excluido_ie': False
        })

    # 5. lack of como verbo transitivo (del español "carecer de")
    for m in re.finditer(r'\b(will|would|can|could|should|might|may|to|not)\s+lack\s+of\b', texto, flags=re.IGNORECASE):
        full = m.group(0)
        idx_lack = full.lower().find('lack of')
        incidencias.append({
            'tipo': 'gramatical',
            'regla': 'L1_SPANISH_LACK_OF_VERB',
            'categoria': 'INTERFERENCIA SINTÁCTICA',
            'texto_error': 'lack of',
            'offset': m.start() + idx_lack,
            'longitud': 7,
            'mensaje': 'Régimen preposicional superfluo: en español se dice "carecer de", lo que induce a añadir "of" al verbo transitivo "lack" (usar "lack essential abilities").',
            'sugerencias': ['lack'],
            'es_consejo': False,
            'excluido_ie': False
        })

    # 6. is depressing aplicado a personas (confusión participio en -ing vs -ed)
    for m in re.finditer(r'\b(teenager|person|student|child|he|she)\s+is\s+depressing\b', texto, flags=re.IGNORECASE):
        full = m.group(0)
        idx_dep = full.lower().find('is depressing')
        incidencias.append({
            'tipo': 'lexico',
            'regla': 'L1_SPANISH_PARTICIPLE_ED_ING',
            'categoria': 'MORFOLOGÍA ADJETIVAL',
            'texto_error': 'is depressing',
            'offset': m.start() + idx_dep,
            'longitud': len('is depressing'),
            'mensaje': 'Confusión entre participio en -ing y -ed: "depressing" describe lo que causa depresión; para el estado emocional de una persona se usa "is depressed".',
            'sugerencias': ['is depressed'],
            'es_consejo': False,
            'excluido_ie': False
        })

    # 7. is not only transmit (paralelismo y correlación defectuosa tras cópula)
    # NOTA DE FALSOS POSITIVOS (ver docstring del módulo):
    # Marcó erróneamente "is not only an" (ensayo e757a0de) e "is not only convenient" (ensayo ca8cc537).
    for m in re.finditer(r'\bis\s+not\s+only\s+([a-z]+)\b', texto, flags=re.IGNORECASE):
        v = m.group(1)
        if not v.endswith('ing') and v not in ['a', 'the', 'to']:
            v_ing = 'transmitting' if v.lower() == 'transmit' else (v[:-1] + 'ing' if v.endswith('e') and not v.endswith('ee') else v + 'ing')
            incidencias.append({
                'tipo': 'gramatical',
                'regla': 'L1_SPANISH_CORRELATIVE_PARALLELISM',
                'categoria': 'SINTAXIS ORACIONAL',
                'texto_error': m.group(0),
                'offset': m.start(),
                'longitud': len(m.group(0)),
                'mensaje': f'Estructura defectuosa tras cópula: imprecisión en el paralelismo sintáctico de la correlación "not only... but also" (usar "is not only about {v_ing}...").',
                'sugerencias': [f'is not only about {v_ing}'],
                'es_consejo': False,
                'excluido_ie': False
            })

    # 8. abilities, which is critical (concordancia de pronombre relativo con plural)
    for m in re.finditer(r'\b([a-z]+s),\s*which\s+is\b', texto, flags=re.IGNORECASE):
        incidencias.append({
            'tipo': 'gramatical',
            'regla': 'L1_SPANISH_RELATIVE_PRONOUN_AGREEMENT',
            'categoria': 'SINTAXIS / CONCORDANCIA',
            'texto_error': m.group(0),
            'offset': m.start(),
            'longitud': len(m.group(0)),
            'mensaje': f'Concordancia de pronombre relativo con antecedente plural: "which" refiere a "{m.group(1)}", exigiendo el verbo en plural ("which are").',
            'sugerencias': [f'{m.group(1)}, which are'],
            'es_consejo': False,
            'excluido_ie': False
        })

    # 9. In my opinion I think that (redundancia retórica / pleonasmo)
    for m in re.finditer(r'\bIn\s+my\s+opinion\s+(I\s+think|I\s+believe)(\s+that)?\b', texto, flags=re.IGNORECASE):
        incidencias.append({
            'tipo': 'cohesion',
            'regla': 'L1_SPANISH_DOUBLE_OPINION_MARKER',
            'categoria': 'COHESIÓN Y ESTILO',
            'texto_error': m.group(0),
            'offset': m.start(),
            'longitud': len(m.group(0)),
            'mensaje': 'Redundancia retórica: pleonasmo típico del paso de B1 a B2 al duplicar el marcador de opinión personal ("In my opinion" + "I think").',
            'sugerencias': ['In my opinion,', 'I believe that'],
            'es_consejo': False,
            'excluido_ie': False
        })

    return incidencias

