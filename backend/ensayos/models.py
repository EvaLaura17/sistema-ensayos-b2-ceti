import uuid
from django.db import models
from usuarios.models import Usuario

class PeriodoAcademico(models.Model):
    id = models.AutoField(primary_key=True)
    codigo = models.CharField(unique=True, max_length=20)
    fecha_inicio = models.DateField()
    fecha_fin = models.DateField()
    activo = models.BooleanField(default=True)

    class Meta:
        db_table = 'periodos_academicos'
        managed = False
        verbose_name = 'Periodo Académico'
        verbose_name_plural = 'Periodos Académicos'

    def __str__(self):
        return self.codigo


class Rubrica(models.Model):
    id = models.AutoField(primary_key=True)
    nombre = models.CharField(max_length=100)
    nivel_mcer = models.CharField(max_length=10, default="B2")
    descripcion = models.TextField(blank=True, null=True)
    activa = models.BooleanField(default=True)

    class Meta:
        db_table = 'rubricas'
        managed = False
        verbose_name = 'Rúbrica'
        verbose_name_plural = 'Rúbricas'

    def __str__(self):
        return f"{self.nombre} ({self.nivel_mcer})"


class Grupo(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    periodo = models.ForeignKey(PeriodoAcademico, on_delete=models.PROTECT, db_column='periodo_id', related_name='grupos')
    docente = models.ForeignKey(Usuario, on_delete=models.CASCADE, db_column='docente_id', related_name='grupos_docente')
    nombre = models.CharField(max_length=50)
    nivel_mcer = models.CharField(max_length=10, default="B2")
    activo = models.BooleanField(default=True)
    creado_en = models.DateTimeField(auto_now_add=True, db_column='creado_en', null=True, blank=True)

    class Meta:
        db_table = 'grupos'
        managed = False
        verbose_name = 'Grupo / Paralelo'
        verbose_name_plural = 'Grupos / Paralelos'

    def __str__(self):
        return f"{self.nombre} - {self.nivel_mcer} ({self.docente.get_full_name()})"


class EstudianteGrupo(models.Model):
    estudiante = models.ForeignKey(Usuario, on_delete=models.CASCADE, db_column='estudiante_id', related_name='inscripciones')
    grupo = models.ForeignKey(Grupo, on_delete=models.CASCADE, db_column='grupo_id', related_name='matriculas')
    fecha_inscripcion = models.DateTimeField(auto_now_add=True, db_column='fecha_inscripcion', null=True, blank=True)

    class Meta:
        db_table = 'estudiantes_grupos'
        managed = False
        unique_together = (('estudiante', 'grupo'),)
        verbose_name = 'Inscripción de Estudiante'
        verbose_name_plural = 'Inscripciones de Estudiantes'

    def __str__(self):
        return f"{self.estudiante.get_full_name()} -> {self.grupo.nombre}"


class Consigna(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    grupo = models.ForeignKey(Grupo, on_delete=models.CASCADE, db_column='grupo_id', null=True, blank=True, related_name='consignas')
    rubrica = models.ForeignKey(Rubrica, on_delete=models.SET_NULL, db_column='rubrica_id', null=True, blank=True, related_name='consignas')
    titulo = models.CharField(max_length=200)
    enunciado = models.TextField(db_column='consigna_prompt')
    palabras_minimas = models.IntegerField(default=150, null=True, blank=True)
    palabras_maximas = models.IntegerField(default=200, null=True, blank=True)
    fecha_limite = models.DateTimeField(null=True, blank=True)
    fecha_creacion = models.DateTimeField(auto_now_add=True, db_column='creado_en', null=True, blank=True)

    class Meta:
        db_table = 'temas_ensayo'
        managed = False
        verbose_name = 'Consigna / Tema de Ensayo'
        verbose_name_plural = 'Consignas / Temas de Ensayo'

    @property
    def nivel_mcer(self):
        if self.grupo:
            return self.grupo.nivel_mcer
        if self.rubrica:
            return self.rubrica.nivel_mcer
        return "B2"

    def __str__(self):
        return self.titulo
