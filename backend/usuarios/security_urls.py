"""
backend/usuarios/security_urls.py
=================================
Rutas para la Actividad 21: Seguridad del sistema (RBAC, CSRF y cifrado de datos).
"""

from django.urls import path
from .security_views import (
    ObtenerCSRFView,
    ExportarDatosAnonimizadosView,
    SanitizarTextoView,
    AuditoriaSeguridadView,
)

urlpatterns = [
    path("csrf/", ObtenerCSRFView.as_view(), name="seguridad_csrf"),
    path("exportar-anonimizado/", ExportarDatosAnonimizadosView.as_view(), name="seguridad_exportar_anonimizado"),
    path("sanitizar/", SanitizarTextoView.as_view(), name="seguridad_sanitizar"),
    path("auditoria/", AuditoriaSeguridadView.as_view(), name="seguridad_auditoria"),
]
