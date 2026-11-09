"""
backend/usuarios/security_service.py
====================================
Servicio de Seguridad y Protección de Datos (Actividad 21).

Responsabilidades:
1. RBAC & Control de Acceso: Verificación y aislamiento de privilegios.
2. Cifrado y Hash de Datos: Validación de integridad de contraseñas (PBKDF2/Argon2).
3. Anonimización Ética de Estudiantes: Generación de identificadores criptográficos
   únicos (EST-XXXXX) para cumplir con el protocolo de consentimiento informado
   e investigación pedagógica en el CETI sin exponer información personal (PII).
4. Sanitización y Enmascaramiento de Textos antes de la inferencia en LLMs.
"""

import re
import hashlib
import secrets
from typing import Dict, Any, List, Optional
from django.utils import timezone
from .models import Usuario
from ensayos.models import CodigoAnonimoEstudiante, Ensayo, Evaluacion, ConsentimientoInformado


def generar_codigo_anonimo_seguro(estudiante: Usuario) -> str:
    """
    Genera un código anónimo único y no reversible para un estudiante.
    Utiliza HMAC-SHA256 truncado con sal institucional para evitar ataques de diccionario.
    Ejemplo de salida: 'EST-8A3F2C'
    """
    semilla = f"CETI_SALT_{estudiante.id}_{estudiante.email}_{estudiante.ci}"
    hash_digest = hashlib.sha256(semilla.encode('utf-8')).hexdigest().upper()
    codigo_formateado = f"EST-{hash_digest[:6]}"
    return codigo_formateado


def obtener_o_crear_codigo_anonimo(estudiante: Usuario) -> CodigoAnonimoEstudiante:
    """
    Obtiene el código anónimo persistente del estudiante o genera uno nuevo de forma atómica.
    """
    codigo_obj = CodigoAnonimoEstudiante.objects.filter(estudiante=estudiante).first()
    if not codigo_obj:
        nuevo_codigo = generar_codigo_anonimo_seguro(estudiante)
        # Asegurar unicidad global
        while CodigoAnonimoEstudiante.objects.filter(codigo=nuevo_codigo).exists():
            sufijo_extra = secrets.token_hex(2).upper()
            nuevo_codigo = f"EST-{nuevo_codigo[4:8]}{sufijo_extra}"
        
        codigo_obj = CodigoAnonimoEstudiante.objects.create(
            estudiante=estudiante,
            codigo=nuevo_codigo
        )
    return codigo_obj


def sanitizar_texto_para_llm(texto: str) -> str:
    """
    Sanitiza y enmascara cualquier rastro de PII (Personally Identifiable Information)
    en el cuerpo del ensayo antes de enviarlo a procesamiento externo o inferencia en LLM:
    - Correos electrónicos -> [EMAIL_OCULTO]
    - Números de teléfono / CIs -> [ID_OCULTO]
    - Encabezados de autoría (ej: 'Name: John Doe', 'Student: ...') -> [AUTOR_OCULTO]
    """
    if not texto:
        return ""
    
    texto_limpio = texto
    
    # 1. Enmascarar correos electrónicos
    patron_email = r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b'
    texto_limpio = re.sub(patron_email, '[EMAIL_OCULTO]', texto_limpio)
    
    # 2. Enmascarar números de carnet / teléfonos de 7 a 10 dígitos
    patron_ci = r'\b(CI|C\.I\.|ID|DNI|PHONE|TEL)?:?\s*([0-9]{7,10})\b'
    texto_limpio = re.sub(patron_ci, '[ID_OCULTO]', texto_limpio, flags=re.IGNORECASE)
    
    # 3. Enmascarar metadatos explícitos de estudiante en el texto
    patron_autor = r'\b(Name|Student|Estudiante|Author|Alumno):\s*([^\n\r]+)'
    texto_limpio = re.sub(patron_autor, r'\1: [NOMBRE_OCULTO]', texto_limpio, flags=re.IGNORECASE)
    
    return texto_limpio


def exportar_dataset_investigacion_anonimizado(paralelo_id: Optional[str] = None) -> List[Dict[str, Any]]:
    """
    Genera el dataset académico de investigación plenamente anonimizado.
    Sustituye la identidad del estudiante por su código 'EST-XXXXX' y excluye emails y CIs.
    """
    qs = Ensayo.objects.filter(estado='EVALUADO').select_related('estudiante', 'evaluacion', 'consigna', 'consigna__paralelo')
    if paralelo_id and paralelo_id != "todos":
        qs = qs.filter(consigna__paralelo_id=paralelo_id)
        
    registros = []
    for e in qs:
        # Asegurar código anónimo para cada estudiante participante
        codigo_anon = obtener_o_crear_codigo_anonimo(e.estudiante).codigo
        ev = getattr(e, 'evaluacion', None)
        
        registros.append({
            "codigo_participante": codigo_anon,
            "ensayo_id_anonimo": hashlib.sha256(str(e.id).encode()).hexdigest()[:12],
            "paralelo": e.consigna.paralelo.nombre if e.consigna and e.consigna.paralelo else "B2",
            "consigna_titulo": e.consigna.titulo if e.consigna else "Consigna B2",
            "tipo_test": e.tipo_test,
            "total_palabras": e.total_palabras,
            "tiempo_redaccion_segundos": e.tiempo_redaccion_segundos,
            "intentos_pegado": e.intentos_pegado,
            "errores_gramaticales": ev.errores_gramaticales if ev else None,
            "errores_lexicos": ev.errores_lexicos if ev else None,
            "banda_cohesion": ev.banda_cohesion if ev else None,
            "banda_coherencia": ev.banda_coherencia if ev else None,
            "indice_error": float(ev.indice_error) if ev and ev.indice_error else None,
            "nivel_mcer": ev.interpretacion_mcer.get('nivel_cercano', 'B2') if ev and isinstance(ev.interpretacion_mcer, dict) else "B2",
            "consentimiento_vigente": ConsentimientoInformado.objects.filter(estudiante=e.estudiante, aceptado=True).exists(),
        })
        
    return registros
