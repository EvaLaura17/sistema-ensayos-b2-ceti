from rest_framework import serializers
from django.db import connection
from .models import Consigna, Paralelo, Ensayo, Evaluacion
from usuarios.models import Usuario


class ParaleloSerializer(serializers.ModelSerializer):
    total_estudiantes = serializers.SerializerMethodField()
    total_consignas = serializers.SerializerMethodField()
    docente_id = serializers.UUIDField(required=False, allow_null=True, source='docente.id')
    docente_nombre = serializers.SerializerMethodField()
    docente_email = serializers.SerializerMethodField()

    class Meta:
        model = Paralelo
        fields = [
            'id', 'nombre', 'nivel_mcer', 'modalidad', 'bimestre', 'mes', 'gestion',
            'horario', 'dias',
            'docente_id', 'docente_nombre', 'docente_email',
            'activo', 'total_estudiantes', 'total_consignas', 'creado_en'
        ]
        read_only_fields = ['id', 'creado_en', 'total_estudiantes', 'total_consignas', 'docente_nombre', 'docente_email']

    def get_docente_nombre(self, obj):
        return obj.docente.get_full_name() if obj.docente else "Sin docente"

    def get_docente_email(self, obj):
        return obj.docente.email if obj.docente else ""

    def get_total_estudiantes(self, obj):
        with connection.cursor() as cursor:
            cursor.execute("SELECT COUNT(*) FROM estudiantes_paralelos WHERE paralelo_id = %s;", [str(obj.id)])
            row = cursor.fetchone()
            return row[0] if row else 0

    def get_total_consignas(self, obj):
        return obj.consignas.count()

# Alias para compatibilidad
GrupoSerializer = ParaleloSerializer


class ConsignaSerializer(serializers.ModelSerializer):
    nivel_mcer = serializers.SerializerMethodField()
    paralelo_nombre = serializers.SerializerMethodField()
    grupo_nombre = serializers.SerializerMethodField()
    grupo = serializers.PrimaryKeyRelatedField(
        source='paralelo',
        queryset=Paralelo.objects.all(),
        required=False,
        allow_null=True
    )

    class Meta:
        model = Consigna
        fields = [
            "id", "titulo", "enunciado", "nivel_mcer",
            "paralelo", "paralelo_nombre",
            "grupo", "grupo_nombre",
            "palabras_minimas", "palabras_maximas",
            "fecha_creacion", "fecha_limite",
        ]
        read_only_fields = ["id", "fecha_creacion", "paralelo_nombre", "grupo_nombre", "nivel_mcer"]

    def get_nivel_mcer(self, obj):
        return obj.nivel_mcer

    def get_paralelo_nombre(self, obj):
        return obj.paralelo.nombre if obj.paralelo else None

    def get_grupo_nombre(self, obj):
        return obj.paralelo.nombre if obj.paralelo else None


from .pdf_service import extraer_texto_pdf
from .validators import validar_calidad_ensayo, validar_archivo_pdf


class EnsayoSerializer(serializers.ModelSerializer):
    texto = serializers.CharField(required=False, allow_blank=True)
    archivo_pdf = serializers.FileField(required=False, allow_null=True)
    consigna_titulo = serializers.SerializerMethodField()
    paralelo_id = serializers.SerializerMethodField()
    paralelo_nombre = serializers.SerializerMethodField()
    estudiante_nombre = serializers.SerializerMethodField()
    estudiante_email = serializers.SerializerMethodField()
    estudiante_ci = serializers.SerializerMethodField()
    estudiante_codigo = serializers.SerializerMethodField()
    evaluacion = serializers.SerializerMethodField()

    class Meta:
        model = Ensayo
        fields = [
            "id",
            "consigna",
            "consigna_titulo",
            "paralelo_id",
            "paralelo_nombre",
            "estudiante",
            "estudiante_nombre",
            "estudiante_email",
            "estudiante_ci",
            "estudiante_codigo",
            "texto",
            "version_intento",
            "fuente",
            "archivo_pdf",
            "total_palabras",
            "estado",
            "tipo_test",
            "fecha_entrega",
            "evaluacion",
        ]
        read_only_fields = [
            "id",
            "estudiante",
            "estudiante_nombre",
            "estudiante_email",
            "estudiante_ci",
            "estudiante_codigo",
            "consigna_titulo",
            "paralelo_id",
            "paralelo_nombre",
            "total_palabras",
            "estado",
            "intentos_evaluacion",
            "error_evaluacion",
            "fecha_inicio_procesamiento",
            "fecha_entrega",
            "evaluacion",
        ]

    def validate(self, attrs):
        user = self.context.get("request").user if self.context.get("request") else None
        consigna = attrs.get('consigna')
        archivo_pdf = attrs.get('archivo_pdf')
        fuente = attrs.get('fuente', 'TEXTO_DIRECTO')
        texto = attrs.get('texto', '')
        tipo_test = attrs.get('tipo_test', 'PRACTICA')

        # 1. Seguridad: No se permite enviar a nombre de otro estudiante
        raw_estudiante = self.initial_data.get('estudiante')
        if raw_estudiante and user and user.is_authenticated:
            if str(raw_estudiante) != str(user.id):
                raise serializers.ValidationError({
                    "estudiante": "No está permitido enviar ensayos a nombre de otro estudiante."
                })

        # 1b. Cambio obligatorio de contraseña temporal antes de enviar ensayos
        if user and user.is_authenticated and getattr(user, 'debe_cambiar_password', False):
            raise serializers.ValidationError({
                "password_temporal": "Debe cambiar su contraseña temporal obligatoriamente antes de enviar ensayos al sistema."
            })

        # 2. Consentimiento Informado Vigente obligatorio para entregar ensayos
        if user and user.is_authenticated and getattr(user, 'rol', None) and user.rol.nombre == 'ESTUDIANTE':
            from .models import ConsentimientoInformado
            consentimiento_vigente = ConsentimientoInformado.objects.filter(
                estudiante=user,
                aceptado=True,
                fecha_retiro__isnull=True
            ).exists()
            if not consentimiento_vigente:
                raise serializers.ValidationError({
                    "consentimiento": "Se requiere un consentimiento informado vigente para enviar ensayos al sistema."
                })

        # 3. Procesamiento y soporte de archivo PDF o texto directo
        if archivo_pdf:
            validar_archivo_pdf(archivo_pdf)
            if not texto or not texto.strip():
                texto = extraer_texto_pdf(archivo_pdf)
                attrs['texto'] = texto
            attrs['fuente'] = 'PDF'
        elif fuente == 'PDF':
            raise serializers.ValidationError({
                "fuente": "La fuente PDF requiere adjuntar un archivo PDF válido o se encuentra desactivada para esta fase del piloto."
            })
        else:
            if not texto or not texto.strip():
                raise serializers.ValidationError({
                    "texto": "Debe ingresar el texto del ensayo o subir un documento PDF."
                })
            attrs['fuente'] = 'TEXTO_DIRECTO'

        # 4. Validación de tipo_test: Un POST_TEST exige obligatoriamente un PRE_TEST previo con estado EVALUADO
        if tipo_test == 'POST_TEST' and user and user.is_authenticated:
            tiene_pretest_evaluado = Ensayo.objects.filter(
                estudiante=user,
                tipo_test='PRE_TEST',
                estado='EVALUADO'
            ).exists()
            if not tiene_pretest_evaluado:
                raise serializers.ValidationError({
                    "tipo_test": "No puedes enviar el Post-Test sin haber completado y evaluado previamente tu Pre-Test."
                })

        # Control de calidad y verificación de longitud
        calidad = validar_calidad_ensayo(attrs['texto'], consigna=consigna)
        attrs['total_palabras'] = calidad['total_palabras']
        
        # 3. El servidor asigna EN_COLA de manera garantizada (inmutable desde el cliente)
        attrs['estado'] = 'EN_COLA'
        attrs['intentos_evaluacion'] = 0
        attrs['fecha_inicio_procesamiento'] = None
        attrs['error_evaluacion'] = None

        return attrs

    def get_consigna_titulo(self, obj):
        return obj.consigna.titulo if obj.consigna else None

    def get_paralelo_id(self, obj):
        return str(obj.consigna.paralelo_id) if (obj.consigna and obj.consigna.paralelo_id) else None

    def get_paralelo_nombre(self, obj):
        return obj.consigna.paralelo.nombre if (obj.consigna and obj.consigna.paralelo) else None

    def get_estudiante_nombre(self, obj):
        return obj.estudiante.get_full_name() if obj.estudiante else None

    def get_estudiante_email(self, obj):
        return obj.estudiante.email if obj.estudiante else None

    def get_estudiante_ci(self, obj):
        return str(obj.estudiante.ci) if (obj.estudiante and obj.estudiante.ci is not None) else None

    def get_estudiante_codigo(self, obj):
        if obj.estudiante and hasattr(obj.estudiante, "codigo_anonimo") and obj.estudiante.codigo_anonimo:
            return obj.estudiante.codigo_anonimo.codigo
        return None

    def get_evaluacion(self, obj):
        if hasattr(obj, 'evaluacion') and obj.evaluacion:
            ev = obj.evaluacion
            mcer_raw = ev.interpretacion_mcer
            if isinstance(mcer_raw, dict):
                mcer_val = mcer_raw.get("nivel_cercano") or mcer_raw.get("nivel") or "B2"
            elif isinstance(mcer_raw, str) and ("nivel_cercano" in mcer_raw or "{" in mcer_raw):
                import re
                m = re.search(r"['\"]nivel_cercano['\"]\s*:\s*['\"]([^'\"]+)['\"]", mcer_raw)
                if not m:
                    m = re.search(r"['\"]nivel['\"]\s*:\s*['\"]([^'\"]+)['\"]", mcer_raw)
                mcer_val = m.group(1) if m else "B2"
            else:
                mcer_val = str(mcer_raw or "B2")

            return {
                "id": str(ev.id),
                "indice_error": round(float(ev.indice_error), 2),
                "indice_error_exacto": float(ev.indice_error),
                "banda_cohesion": float(ev.banda_cohesion),
                "banda_coherencia": float(ev.banda_coherencia),
                "errores_gramaticales": ev.errores_gramaticales,
                "errores_lexicos": ev.errores_lexicos,
                "retroalimentacion_general": ev.retroalimentacion_general,
                "student_feedback": ev.student_feedback,
                "interpretacion_mcer": mcer_val,
                "detalle_errores": ev.detalle_errores,
                "tiempo_evaluacion_segundos": ev.tiempo_evaluacion_segundos,
                "total_palabras": ev.total_palabras,
                "e_g": float(ev.e_g) if ev.e_g is not None else 0.0,
                "e_l": float(ev.e_l) if ev.e_l is not None else 0.0,
                "e_ch": float(ev.e_ch) if ev.e_ch is not None else 0.0,
                "e_co": float(ev.e_co) if ev.e_co is not None else 0.0,
                "respuesta_llm_cruda": ev.respuesta_llm_cruda,
                "fecha_evaluacion": ev.fecha_evaluacion.isoformat() if ev.fecha_evaluacion else None
            }
        return None


class ExtraerPDFSerializer(serializers.Serializer):
    """
    Serializer para el endpoint de previsualización y extracción rápida de texto desde PDF.
    """
    archivo_pdf = serializers.FileField(required=True)
    consigna_id = serializers.UUIDField(required=False, allow_null=True)

