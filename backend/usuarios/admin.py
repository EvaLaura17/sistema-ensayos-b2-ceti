from django.contrib import admin
from .models import Usuario, Rol

@admin.register(Usuario)
class UsuarioAdmin(admin.ModelAdmin):
    list_display = ['email', 'nombre', 'apellido', 'rol', 'activo', 'creado_en']
    list_filter = ['rol', 'activo']
    search_fields = ['email', 'nombre', 'apellido']

@admin.register(Rol)
class RolAdmin(admin.ModelAdmin):
    list_display = ['id', 'nombre', 'descripcion']
