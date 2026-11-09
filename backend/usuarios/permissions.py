from rest_framework.permissions import BasePermission, SAFE_METHODS

class EsAdministrador(BasePermission):
    """
    Permite acceso exclusivo al rol ADMINISTRADOR.
    """
    def has_permission(self, request, view):
        return bool(
            request.user and 
            request.user.is_authenticated and 
            request.user.rol and 
            request.user.rol.nombre == "ADMINISTRADOR"
        )


class EsAdministradorODocente(BasePermission):
    """
    Permite acceso a ADMINISTRADOR o DOCENTE.
    """
    def has_permission(self, request, view):
        return bool(
            request.user and 
            request.user.is_authenticated and 
            request.user.rol and 
            request.user.rol.nombre in ["ADMINISTRADOR", "DOCENTE"]
        )


class EsDocente(BasePermission):
    """
    Permite acceso a DOCENTE o ADMINISTRADOR.
    """
    def has_permission(self, request, view):
        return bool(
            request.user and 
            request.user.is_authenticated and 
            request.user.rol and 
            request.user.rol.nombre in ["DOCENTE", "ADMINISTRADOR"]
        )


class EsEstudiante(BasePermission):
    """
    Permite acceso exclusivo a ESTUDIANTE.
    """
    def has_permission(self, request, view):
        return bool(
            request.user and 
            request.user.is_authenticated and 
            request.user.rol and 
            request.user.rol.nombre == "ESTUDIANTE"
        )


class EsDocenteOEstudianteLectura(BasePermission):
    """
    Permite lectura (SAFE_METHODS) a Docentes, Administradores y Estudiantes autenticados.
    Permite creación/modificación a Docentes y Administradores.
    """
    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated and request.user.rol):
            return False
        if request.user.rol.nombre in ["DOCENTE", "ADMINISTRADOR"]:
            return True
        if request.user.rol.nombre == "ESTUDIANTE" and request.method in SAFE_METHODS:
            return True
        return False


class EsDocenteOEstudianteEntrega(BasePermission):
    """
    Permite a Docentes y Administradores gestionar y consultar ensayos.
    Permite a Estudiantes consultar sus ensayos (GET) y enviar nuevas entregas (POST).
    """
    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated and request.user.rol):
            return False
        if request.user.rol.nombre in ["DOCENTE", "ADMINISTRADOR"]:
            return True
        if request.user.rol.nombre == "ESTUDIANTE":
            if request.method in SAFE_METHODS or request.method == "POST":
                return True
        return False


class EsPropietarioODocenteEnsayo(BasePermission):
    """
    Permiso a nivel de objeto para Ensayos (RBAC Estricto - Anti IDOR):
    - Administrador: lectura/auditoría completa.
    - Docente: puede ver el ensayo únicamente si pertenece a un paralelo asignado a él.
    - Estudiante: únicamente puede ver su propio ensayo. No puede modificarlo tras entregarlo.
    """
    def has_object_permission(self, request, view, obj):
        if not (request.user and request.user.is_authenticated and request.user.rol):
            return False
        
        rol = request.user.rol.nombre
        if rol == "ADMINISTRADOR":
            return True
        
        if rol == "DOCENTE":
            # El docente solo puede ver ensayos de sus paralelos
            return bool(
                obj.consigna and
                obj.consigna.paralelo and
                obj.consigna.paralelo.docente_id == request.user.id
            )
        
        if rol == "ESTUDIANTE":
            # El estudiante solo puede ver su propio ensayo
            if request.method in SAFE_METHODS:
                return obj.estudiante_id == request.user.id
            # Modificación permitida únicamente en estado BORRADOR
            if request.method in ["PUT", "PATCH"]:
                return obj.estudiante_id == request.user.id and obj.estado == "BORRADOR"
            return False

        return False


class EsDocenteDeConsigna(BasePermission):
    """
    Permiso a nivel de objeto para Consignas:
    - Lectura (GET): permitido a administradores, docentes del paralelo y estudiantes inscritos.
    - Modificación / Eliminación: únicamente el docente asignado o administrador.
    """
    def has_object_permission(self, request, view, obj):
        if not (request.user and request.user.is_authenticated and request.user.rol):
            return False
        
        rol = request.user.rol.nombre
        if rol == "ADMINISTRADOR":
            return True
        
        if request.method in SAFE_METHODS:
            if rol == "DOCENTE":
                return bool(obj.paralelo and obj.paralelo.docente_id == request.user.id)
            if rol == "ESTUDIANTE":
                from ensayos.models import EstudianteParalelo
                return EstudianteParalelo.objects.filter(
                    estudiante=request.user,
                    paralelo=obj.paralelo
                ).exists()
        
        # Modificaciones
        if rol == "DOCENTE":
            return bool(obj.paralelo and obj.paralelo.docente_id == request.user.id)
        
        return False


class EsDocenteDeParalelo(BasePermission):
    """
    Permiso a nivel de objeto para Paralelos:
    - Modificación / Eliminación: únicamente el docente asignado o administrador.
    - Lectura: permitido a administradores, docente asignado o estudiantes inscritos.
    """
    def has_object_permission(self, request, view, obj):
        if not (request.user and request.user.is_authenticated and request.user.rol):
            return False
        
        rol = request.user.rol.nombre
        if rol == "ADMINISTRADOR":
            return True
        
        if request.method in SAFE_METHODS:
            if rol == "DOCENTE":
                return obj.docente_id == request.user.id
            if rol == "ESTUDIANTE":
                from ensayos.models import EstudianteParalelo
                return EstudianteParalelo.objects.filter(
                    estudiante=request.user,
                    paralelo=obj
                ).exists()
        
        # Mutaciones
        if rol == "DOCENTE":
            return obj.docente_id == request.user.id
        
        return False
