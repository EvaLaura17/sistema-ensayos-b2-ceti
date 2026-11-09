import uuid
import secrets
from django.db import models
from django.contrib.auth.hashers import make_password
from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin, BaseUserManager

class Rol(models.Model):
    id = models.AutoField(primary_key=True)
    nombre = models.CharField(unique=True, max_length=50) # ESTUDIANTE, DOCENTE, ADMINISTRADOR
    descripcion = models.CharField(max_length=255, blank=True, null=True)

    class Meta:
        db_table = 'roles'
        managed = False
        verbose_name = 'Rol'
        verbose_name_plural = 'Roles'

    def __str__(self):
        return self.nombre


class UsuarioManager(BaseUserManager):
    def create_user(self, email, password=None, nombre="", apellido="", rol=None, ci=None, **extra_fields):
        if not email:
            raise ValueError("El correo electrónico es obligatorio")
        email = self.normalize_email(email)
        
        if isinstance(rol, str):
            rol_obj = Rol.objects.get(nombre=rol)
        else:
            rol_obj = rol

        user = self.model(
            email=email,
            nombre=nombre,
            apellido=apellido,
            ci=ci,
            rol=rol_obj,
            activo=True,
            **extra_fields
        )
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        rol_admin, _ = Rol.objects.get_or_create(nombre="ADMINISTRADOR")
        return self.create_user(
            email=email,
            password=password,
            nombre="Admin",
            apellido="CETI",
            rol=rol_admin,
            **extra_fields
        )


class Usuario(AbstractBaseUser, PermissionsMixin):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    rol = models.ForeignKey(Rol, on_delete=models.PROTECT, db_column='rol_id', related_name='usuarios')
    nombre = models.CharField(max_length=100)
    apellido = models.CharField(max_length=100)
    ci = models.IntegerField(null=True, blank=True, db_column='ci')
    email = models.EmailField(unique=True, max_length=150)
    password = models.CharField(db_column='password_hash', max_length=255)
    activo = models.BooleanField(default=True, db_column='activo')
    creado_en = models.DateTimeField(auto_now_add=True, db_column='creado_en', null=True, blank=True)

    last_login = None
    groups = None
    user_permissions = None

    objects = UsuarioManager()

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['nombre', 'apellido']
    class Meta:
        db_table = 'usuarios'
        managed = False
        verbose_name = 'Usuario'
        verbose_name_plural = 'Usuarios'

    @property
    def is_active(self):
        return bool(self.activo)

    @property
    def is_staff(self):
        return bool(self.rol and self.rol.nombre in ['DOCENTE', 'ADMINISTRADOR'])

    @property
    def is_superuser(self):
        return bool(self.rol and self.rol.nombre == 'ADMINISTRADOR')

    @property
    def debe_cambiar_password(self):
        """
        Indica si el usuario tiene una contraseña temporal pendiente de cambio obligatorio.
        Se codifica mediante el prefijo 'TMP_' en la sal PBKDF2 de password_hash, sin
        requerir columnas adicionales en la tabla usuarios.
        """
        return bool(self.password and "$TMP_" in self.password)

    def set_temporary_password(self, raw_password):
        """
        Hashea una contraseña temporal con PBKDF2-SHA256 usando una sal aleatoria
        de alta entropía (>= 28 chars) con prefijo 'TMP_', marcando la cuenta para
        cambio obligatorio en el primer ingreso sin que check_password() la regenere.
        """
        salt = f"TMP_{secrets.token_hex(12)}"
        self.password = make_password(raw_password, salt=salt)

    def get_full_name(self):
        return f"{self.nombre} {self.apellido}".strip()

    def get_short_name(self):
        return self.nombre

    def __str__(self):
        rol_name = self.rol.nombre if self.rol else "Sin Rol"
        return f"{self.get_full_name()} ({rol_name}) - {self.email}"
