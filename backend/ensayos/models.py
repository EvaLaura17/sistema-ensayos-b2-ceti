import uuid
from django.db import models
from usuarios.models import Usuario


class Paralelo(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    docente = models.ForeignKey(
        Usuario,
        on_delete=models.CASCADE,
        db_column='docente_id',
        related_name='paralelos_docente'
    )
    nombre = models.CharField(max_length=50)
    nivel_mcer = models.CharField(max_length=20, default="6.1")
    modalidad = models.CharField(max_length=20, default="REGULAR")  # REGULAR o ACELERADO
    bimestre = models.CharField(max_length=50, default="Bimestre I")  # Bimestre I, II, III, IV, V, VI
    mes = models.CharField(max_length=30, default="Bimestre Completo", blank=True, null=True)  # Bimestre Completo, Mes 1, Mes 2
    gestion = models.IntegerField(default=2026)
    horario = models.CharField(max_length=100, default="07:00 - 08:30", blank=True, null=True)
    dias = models.CharField(max_length=50, default="Lunes a Viernes", blank=True, null=True)
    activo = models.BooleanField(default=True)
    creado_en = models.DateTimeField(auto_now_add=True, db_column='creado_en', null=True, blank=True)

    class Meta:
        db_table = 'paralelos'
        managed = False
        verbose_name = 'Paralelo'
        verbose_name_plural = 'Paralelos'

    def __str__(self):
        return f"{self.nombre} - {self.nivel_mcer} ({self.docente.get_full_name()})"


# Alias para compatibilidad con codigo existente
Grupo = Paralelo


class EstudianteParalelo(models.Model):
    estudiante = models.OneToOneField(
        Usuario,
        on_delete=models.CASCADE,
        db_column='estudiante_id',
        primary_key=True,
        related_name='inscripciones'
    )
    paralelo = models.ForeignKey(
        Paralelo,
        on_delete=models.CASCADE,
        db_column='paralelo_id',
        related_name='matriculas'
    )
    fecha_inscripcion = models.DateTimeField(
        auto_now_add=True, db_column='fecha_inscripcion', null=True, blank=True
    )

    class Meta:
        db_table = 'estudiantes_paralelos'
        managed = False
        unique_together = (('estudiante', 'paralelo'),)
        verbose_name = 'Inscripcion de Estudiante en Paralelo'
        verbose_name_plural = 'Inscripciones de Estudiantes en Paralelos'

    def __str__(self):
        return f"{self.estudiante.get_full_name()} -> {self.paralelo.nombre}"


# Alias para compatibilidad
EstudianteGrupo = EstudianteParalelo


class Consigna(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    paralelo = models.ForeignKey(
        Paralelo,
        on_delete=models.CASCADE,
        db_column='paralelo_id',
        null=True,
        blank=True,
        related_name='consignas'
    )
    titulo = models.CharField(max_length=200)
    enunciado = models.TextField(db_column='consigna_prompt')
    palabras_minimas = models.IntegerField(default=150, null=True, blank=True)
    palabras_maximas = models.IntegerField(default=200, null=True, blank=True)
    fecha_limite = models.DateTimeField(null=True, blank=True)
    fecha_creacion = models.DateTimeField(
        auto_now_add=True, db_column='creado_en', null=True, blank=True
    )

    class Meta:
        db_table = 'temas_ensayo'
        managed = False
        verbose_name = 'Consigna / Tema de Ensayo'
        verbose_name_plural = 'Consignas / Temas de Ensayo'

    @property
    def grupo(self):
        return self.paralelo

    @property
    def nivel_mcer(self):
        if self.paralelo:
            return self.paralelo.nivel_mcer
        return "B2"

    def __str__(self):
        return self.titulo


class Ensayo(models.Model):
    FUENTE_CHOICES = [
        ("TEXTO_DIRECTO", "Texto Directo"),
        ("PDF", "Documento PDF"),
    ]
    TIPO_TEST_CHOICES = [
        ("PRE_TEST", "Pre-Test"),
        ("POST_TEST", "Post-Test"),
        ("PRACTICA", "Practica"),
    ]
    ESTADO_CHOICES = [
        ("BORRADOR", "Borrador"),
        ("ENVIADO", "Enviado"),
        ("EN_COLA", "En Cola"),
        ("PROCESANDO", "Procesando"),
        ("EVALUADO", "Evaluado"),
        ("ERROR", "Error"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    consigna = models.ForeignKey(
        Consigna,
        on_delete=models.CASCADE,
        related_name="ensayos",
        db_column="consigna_id"
    )
    estudiante = models.ForeignKey(
        Usuario,
        on_delete=models.CASCADE,
        related_name="ensayos",
        db_column="estudiante_id",
        limit_choices_to={"rol__nombre": "ESTUDIANTE"}
    )
    texto = models.TextField()
    version_intento = models.IntegerField(default=1, null=True, blank=True, db_column="version_intento")
    fuente = models.CharField(max_length=20, choices=FUENTE_CHOICES, default="TEXTO_DIRECTO")
    archivo_pdf = models.FileField(upload_to="ensayos_pdf/", null=True, blank=True)
    total_palabras = models.PositiveIntegerField(default=0)
    estado = models.CharField(max_length=20, choices=ESTADO_CHOICES, default="EN_COLA", blank=True, null=True)
    tipo_test = models.CharField(max_length=20, choices=TIPO_TEST_CHOICES, default="PRACTICA")
    intentos_evaluacion = models.IntegerField(default=0)
    fecha_inicio_procesamiento = models.DateTimeField(null=True, blank=True)
    error_evaluacion = models.TextField(null=True, blank=True)
    tiempo_redaccion_segundos = models.IntegerField(null=True, blank=True)
    intentos_pegado = models.IntegerField(null=True, blank=True)
    ultimo_guardado_borrador = models.DateTimeField(null=True, blank=True)
    fecha_entrega = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "ensayos"
        managed = False
        ordering = ["-fecha_entrega"]
        verbose_name = "Ensayo"
        verbose_name_plural = "Ensayos"

    def save(self, *args, **kwargs):
        if not self.total_palabras:
            if self.texto:
                self.total_palabras = len(self.texto.strip().split())
            else:
                self.total_palabras = 0
        super().save(*args, **kwargs)

    def __str__(self):
        return (
            f"Ensayo de {self.estudiante.get_full_name()} "
            f"- {self.consigna.titulo} ({self.total_palabras} palabras)"
        )


class WorkerHeartbeat(models.Model):
    id = models.IntegerField(primary_key=True, default=1)
    ultimo_latido = models.DateTimeField(auto_now=True)
    estado = models.CharField(max_length=20, default="ACTIVO")
    version_worker = models.CharField(max_length=30, default="v3_laptop")

    class Meta:
        db_table = "worker_heartbeats"
        managed = False
        verbose_name = "Latido de Worker"
        verbose_name_plural = "Latidos de Worker"


class ConsentimientoInformado(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    estudiante = models.OneToOneField(
        Usuario,
        on_delete=models.CASCADE,
        related_name="consentimiento",
        db_column="estudiante_id"
    )
    aceptado = models.BooleanField(default=False)
    version_documento = models.CharField(max_length=20, default="v1.0-2026")
    fecha_firma = models.DateTimeField(null=True, blank=True)
    fecha_retiro = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "consentimientos_informados"
        managed = False
        verbose_name = "Consentimiento Informado"
        verbose_name_plural = "Consentimientos Informados"


class CodigoAnonimoEstudiante(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    estudiante = models.OneToOneField(
        Usuario,
        on_delete=models.CASCADE,
        related_name="codigo_anonimo",
        db_column="estudiante_id"
    )
    codigo = models.CharField(max_length=30, unique=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "codigos_anonimos_estudiantes"
        managed = False
        verbose_name = "Código Anónimo de Estudiante"
        verbose_name_plural = "Códigos Anónimos de Estudiantes"


class Evaluacion(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    ensayo = models.OneToOneField(
        Ensayo,
        on_delete=models.CASCADE,
        db_column='ensayo_id',
        related_name='evaluacion'
    )
    version_pipeline = models.CharField(max_length=20, null=True, blank=True)
    version_reglas = models.CharField(max_length=20, null=True, blank=True)
    modelo_llm = models.CharField(max_length=50, null=True, blank=True)
    tiempo_evaluacion_segundos = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    total_palabras = models.PositiveIntegerField(null=True, blank=True)
    total_errores = models.IntegerField(null=True, blank=True)
    errores_gramaticales = models.IntegerField()
    errores_lexicos = models.IntegerField()
    banda_coherencia = models.FloatField()
    banda_cohesion = models.FloatField()
    banda_coherencia_raw = models.FloatField(null=True, blank=True)
    banda_cohesion_raw = models.FloatField(null=True, blank=True)
    banda_coherencia_ajustada = models.FloatField(null=True, blank=True)
    banda_cohesion_ajustada = models.FloatField(null=True, blank=True)
    e_g = models.DecimalField(max_digits=6, decimal_places=4, null=True, blank=True)
    e_l = models.DecimalField(max_digits=6, decimal_places=4, null=True, blank=True)
    e_ch = models.DecimalField(max_digits=6, decimal_places=4, null=True, blank=True)
    e_co = models.DecimalField(max_digits=6, decimal_places=4, null=True, blank=True)
    indice_error = models.DecimalField(max_digits=6, decimal_places=4)
    interpretacion_mcer = models.CharField(max_length=50, null=True, blank=True)
    area_mayor_error = models.CharField(max_length=100, null=True, blank=True)
    z_scores = models.JSONField(null=True, blank=True)
    detalle_errores = models.JSONField(null=True, blank=True)
    student_feedback = models.JSONField(null=True, blank=True)
    respuesta_llm_cruda = models.JSONField(null=True, blank=True)
    retroalimentacion_general = models.TextField(null=True, blank=True)
    fecha_evaluacion = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'evaluaciones'
        managed = False
        verbose_name = 'Evaluacion'
        verbose_name_plural = 'Evaluaciones'

    @classmethod
    def calcular_indice(cls, errores_gramaticales, errores_lexicos,
                        banda_cohesion, banda_coherencia, total_palabras):
        """
        Calcula indice_error delegando en el servicio oficial calcular_indice_error.
        Garantiza consistencia absoluta con la Figura 1.2.
        """
        from evaluaciones.indice_error_service import calcular_indice_error
        res = calcular_indice_error(
            errores_gramaticales=errores_gramaticales,
            errores_lexicos=errores_lexicos,
            banda_cohesion=banda_cohesion,
            banda_coherencia=banda_coherencia,
            total_palabras=total_palabras
        )
        return res["indice_error"]

    def __str__(self):
        return f"Evaluacion de {self.ensayo.estudiante.get_full_name()} | IE={self.indice_error}"



class DatasetReferencia(models.Model):
    """
    Ground truth de validación con ensayos puntuados de IELTS (nivel B2 aprox. 5.5 - 6.5).
    Se mantiene aislado de los ensayos y usuarios reales del sistema.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    question = models.TextField(help_text="Consigna o pregunta del ensayo IELTS")
    essay = models.TextField(help_text="Texto del ensayo de referencia")
    overall = models.DecimalField(
        max_digits=3,
        decimal_places=1,
        help_text="Puntuación Overall IELTS (5.5 - 6.5)"
    )
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'dataset_referencia'
        verbose_name = 'Dataset de Referencia'
        verbose_name_plural = 'Datasets de Referencia'
        ordering = ['-creado_en']

    def __str__(self):
        return f"Referencia B2 ({self.overall}) - {self.question[:50]}..."

