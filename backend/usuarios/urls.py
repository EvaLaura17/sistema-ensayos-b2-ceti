from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import LoginView, SolicitarRecuperacionPasswordView, RestablecerPasswordView, CambiarPasswordView

urlpatterns = [
    path("login/", LoginView.as_view(), name="login"),
    path("refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("solicitar-recuperacion/", SolicitarRecuperacionPasswordView.as_view(), name="solicitar_recuperacion"),
    path("restablecer-password/", RestablecerPasswordView.as_view(), name="restablecer_password"),
    path("cambiar-password/", CambiarPasswordView.as_view(), name="cambiar_password"),
]

