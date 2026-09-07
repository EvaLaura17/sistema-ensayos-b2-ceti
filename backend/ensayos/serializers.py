from rest_framework import serializers
from django.db import connection
from .models import Consigna, Grupo, PeriodoAcademico
from usuarios.models import Usuario

class PeriodoAcademicoSerializer(serializers.ModelSerializer):
    class Meta:
        model = PeriodoAcademico
        fields = ['id', 'codigo', 'fecha_inicio', 'fecha_fin', 'activo']


class GrupoSerializer(serializers.ModelSerializer):
    periodo_codigo = serializers.SerializerMethodField()
    total_estudiantes = serializers.SerializerMethodField()
    total_consignas = serializers.SerializerMethodField()

    class Meta:
        model = Grupo
        fields = [
            'id', 'nombre', 'nivel_mcer', 'activo',
            'periodo', 'periodo_codigo',
            'total_estudiantes', 'total_consignas', 'creado_en'
        ]
        read_only_fields = ['id', 'creado_en', 'periodo_codigo', 'total_estudiantes', 'total_consignas']

    def get_periodo_codigo(self, obj):
        return obj.periodo.codigo if obj.periodo else None

    def get_total_estudiantes(self, obj):
        with connection.cursor() as cursor:
            cursor.execute("SELECT COUNT(*) FROM estudiantes_grupos WHERE grupo_id = %s;", [str(obj.id)])
            row = cursor.fetchone()
            return row[0] if row else 0

    def get_total_consignas(self, obj):
        return obj.consignas.count()


class ConsignaSerializer(serializers.ModelSerializer):
    nivel_mcer = serializers.SerializerMethodField()
    grupo_nombre = serializers.SerializerMethodField()

    class Meta:
        model = Consigna
        fields = [
            "id", "titulo", "enunciado", "nivel_mcer",
            "grupo", "grupo_nombre", "rubrica",
            "palabras_minimas", "palabras_maximas",
            "fecha_creacion", "fecha_limite",
        ]
        read_only_fields = ["id", "fecha_creacion", "grupo_nombre", "nivel_mcer"]

    def get_nivel_mcer(self, obj):
        return obj.nivel_mcer

    def get_grupo_nombre(self, obj):
        return obj.grupo.nombre if obj.grupo else None
