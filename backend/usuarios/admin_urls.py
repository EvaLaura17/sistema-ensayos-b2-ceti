from django.urls import path
from .admin_views import (
    AdminDocentesAPIView,
    AdminDocenteDetalleAPIView,
    AdminDocenteResetPasswordAPIView,
    AdminCursosAsignarDocenteAPIView,
    AdminEstadisticasAPIView
)

urlpatterns = [
    path("docentes/", AdminDocentesAPIView.as_view(), name="admin_docentes"),
    path("docentes/<uuid:pk>/", AdminDocenteDetalleAPIView.as_view(), name="admin_docente_detalle"),
    path("docentes/<uuid:pk>/reset-password/", AdminDocenteResetPasswordAPIView.as_view(), name="admin_docente_reset_password"),
    path("cursos/asignar-docente/", AdminCursosAsignarDocenteAPIView.as_view(), name="admin_cursos_asignar_docente"),
    path("estadisticas/", AdminEstadisticasAPIView.as_view(), name="admin_estadisticas"),
]
