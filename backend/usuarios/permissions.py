from rest_framework.permissions import BasePermission, SAFE_METHODS

class EsDocente(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user and 
            request.user.is_authenticated and 
            request.user.rol and 
            request.user.rol.nombre == "DOCENTE"
        )

class EsEstudiante(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user and 
            request.user.is_authenticated and 
            request.user.rol and 
            request.user.rol.nombre == "ESTUDIANTE"
        )

class EsDocenteOEstudianteLectura(BasePermission):
    """
    Permite lectura a Docentes y Estudiantes autenticados.
    Permite creación/modificación sólo a Docentes.
    """
    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated and request.user.rol):
            return False
        if request.user.rol.nombre == "DOCENTE":
            return True
        if request.user.rol.nombre == "ESTUDIANTE" and request.method in SAFE_METHODS:
            return True
        return False


class EsDocenteOEstudianteEntrega(BasePermission):
    """
    Permite a Docentes gestionar y consultar ensayos.
    Permite a Estudiantes consultar sus ensayos (GET) y enviar nuevas entregas (POST).
    """
    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated and request.user.rol):
            return False
        if request.user.rol.nombre == "DOCENTE":
            return True
        if request.user.rol.nombre == "ESTUDIANTE":
            if request.method in SAFE_METHODS or request.method == "POST":
                return True
        return False

