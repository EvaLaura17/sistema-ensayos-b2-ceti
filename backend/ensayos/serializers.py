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
            "texto",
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
            "consigna_titulo",
            "paralelo_id",
            "paralelo_nombre",
            "total_palabras",
            "fecha_entrega",
            "evaluacion",
        ]

    def validate(self, attrs):
        consigna = attrs.get('consigna')
        archivo_pdf = attrs.get('archivo_pdf')
        texto = attrs.get('texto', '')

        # Caso 1: Se sube un archivo PDF
        if archivo_pdf:
            # Extraer texto validando tipo, tamaño, encriptación y texto seleccionable
            texto_extraido = extraer_texto_pdf(archivo_pdf)
            attrs['texto'] = texto_extraido
            attrs['fuente'] = 'PDF'
        elif not texto or not texto.strip():
            # Si no hay PDF ni texto ingresado
            raise serializers.ValidationError({
                "texto": "Debe ingresar el texto del ensayo o adjuntar un archivo PDF con texto seleccionable."
            })
        else:
            attrs['fuente'] = attrs.get('fuente', 'TEXTO_DIRECTO')

        # Control de calidad y verificación de longitud
        calidad = validar_calidad_ensayo(attrs['texto'], consigna=consigna)
        attrs['total_palabras'] = calidad['total_palabras']
        
        # Estado inicial garantizado
        if not attrs.get('estado'):
            attrs['estado'] = 'ENVIADO'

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

    def get_evaluacion(self, obj):
        if hasattr(obj, 'evaluacion') and obj.evaluacion:
            ev = obj.evaluacion
            return {
                "id": str(ev.id),
                "indice_error": float(ev.indice_error),
                "banda_cohesion": ev.banda_cohesion,
                "banda_coherencia": ev.banda_coherencia,
                "errores_gramaticales": ev.errores_gramaticales,
                "errores_lexicos": ev.errores_lexicos,
                "retroalimentacion_general": ev.retroalimentacion_general,
                "fecha_evaluacion": ev.fecha_evaluacion.isoformat() if ev.fecha_evaluacion else None
            }
        return None


class ExtraerPDFSerializer(serializers.Serializer):
    """
    Serializer para el endpoint de previsualización y extracción rápida de texto desde PDF.
    """
    archivo_pdf = serializers.FileField(required=True)
    consigna_id = serializers.UUIDField(required=False, allow_null=True)

