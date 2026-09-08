import secrets
from rest_framework import views, status, response
from rest_framework_simplejwt.views import TokenObtainPairView
from django.core.mail import send_mail
from django.conf import settings
from django.core.cache import cache
from .models import Usuario
from .serializers import LoginSerializer

def get_client_ip(request):
    """Obtiene la dirección IP real del cliente"""
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded_for:
        return x_forwarded_for.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR', '127.0.0.1')


class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer

    def post(self, request, *args, **kwargs):
        ip = get_client_ip(request)
        identificador = str(request.data.get('username') or request.data.get('email') or '').strip().lower()

        lockout_ip_key = f"login_lockout_ip_{ip}"
        lockout_user_key = f"login_lockout_user_{identificador}" if identificador else None

        # 1. Verificar si la IP o la cuenta están actualmente bloqueadas por 15 minutos
        if cache.get(lockout_ip_key) or (lockout_user_key and cache.get(lockout_user_key)):
            return response.Response(
                {
                    "detail": "Demasiados intentos fallidos. Su acceso ha sido bloqueado temporalmente durante 15 minutos por motivos de seguridad. Puede utilizar la opción '¿Olvidaste tu contraseña?' o esperar que expire el tiempo de bloqueo."
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS
            )

        # 2. Intentar autenticación estándar JWT
        serializer = self.get_serializer(data=request.data)
        try:
            serializer.is_valid(raise_exception=True)
            
            # Login exitoso: Limpiar cualquier contador de intentos fallidos previo
            cache.delete(f"failed_attempts_ip_{ip}")
            if identificador:
                cache.delete(f"failed_attempts_user_{identificador}")

            return response.Response(serializer.validated_data, status=status.HTTP_200_OK)

        except Exception as exc:
            # Login fallido: Incrementar contador de intentos en ventana de 5 minutos (300 segundos)
            failed_ip_key = f"failed_attempts_ip_{ip}"
            failed_user_key = f"failed_attempts_user_{identificador}" if identificador else None

            intentos_ip = (cache.get(failed_ip_key) or 0) + 1
            cache.set(failed_ip_key, intentos_ip, timeout=300)

            intentos_user = 0
            if failed_user_key:
                intentos_user = (cache.get(failed_user_key) or 0) + 1
                cache.set(failed_user_key, intentos_user, timeout=300)

            intentos_max = max(intentos_ip, intentos_user)

            # Si alcanza 5 intentos fallidos: Activar bloqueo de 15 minutos (900 segundos)
            if intentos_max >= 5:
                cache.set(lockout_ip_key, True, timeout=900)
                if lockout_user_key:
                    cache.set(lockout_user_key, True, timeout=900)
                
                cache.delete(failed_ip_key)
                if failed_user_key:
                    cache.delete(failed_user_key)

                return response.Response(
                    {
                        "detail": "Ha superado el límite de 5 intentos fallidos. Por seguridad, su acceso ha sido bloqueado durante 15 minutos."
                    },
                    status=status.HTTP_429_TOO_MANY_REQUESTS
                )

            intentos_restantes = 5 - intentos_max
            return response.Response(
                {
                    "detail": f"Credenciales incorrectas. Le quedan {intentos_restantes} intento(s) antes del bloqueo temporal de 15 minutos."
                },
                status=status.HTTP_401_UNAUTHORIZED
            )


class SolicitarRecuperacionPasswordView(views.APIView):
    permission_classes = []

    def post(self, request):
        identificador = request.data.get("identificador", "").strip()
        if not identificador:
            return response.Response(
                {"detail": "Debe ingresar su C.I., usuario o correo electrónico."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Buscar usuario por C.I., email o prefijo
        user = None
        if identificador.isdigit():
            user = Usuario.objects.filter(ci=int(identificador)).first()
        if not user and "@" in identificador:
            user = Usuario.objects.filter(email__iexact=identificador).first()
        if not user:
            user = Usuario.objects.filter(email__istartswith=f"{identificador}@").first()

        # Respuesta genérica por seguridad si no existe
        if not user:
            return response.Response(
                {"detail": "Si el usuario o C.I. existe en el sistema, se ha enviado un código de verificación a su correo."},
                status=status.HTTP_200_OK
            )

        # Generar código OTP criptográfico de 6 dígitos
        codigo_otp = str(secrets.randbelow(900000) + 100000)
        
        # Guardar en cache con vigencia de 15 minutos (900 segundos)
        cache_key = f"pwd_reset_otp_{user.id}"
        cache.set(cache_key, codigo_otp, timeout=900)

        # Asunto y cuerpo formal
        asunto = "CETI • Código de Recuperación de Contraseña"
        mensaje = (
            f"Estimado/a {user.get_full_name()},\n\n"
            f"Has solicitado restablecer tu contraseña en el Sistema de Evaluación de Ensayos CETI.\n\n"
            f"Tu código de seguridad temporal es:\n"
            f"👉 {codigo_otp} 👈\n\n"
            f"Usuario de acceso: {user.email.split('@')[0]}\n"
            f"C.I.: {user.ci or 'Registrado'}\n\n"
            f"Este código tiene una vigencia de 15 minutos.\n"
            f"Si no solicitaste este cambio, puedes ignorar este correo de forma segura.\n\n"
            f"Atentamente,\n"
            f"Centro de Enseñanza y Traducción de Idiomas (CETI)\n"
            f"Universidad Privada del Valle"
        )

        sender_email = getattr(settings, "EMAIL_HOST_USER", None) or getattr(settings, "DEFAULT_FROM_EMAIL", "soporte@ceti.edu")

        try:
            send_mail(
                subject=asunto,
                message=mensaje,
                from_email=sender_email,
                recipient_list=[user.email],
                fail_silently=False
            )
            print(f"[CETI Correo Enviado] Código {codigo_otp} enviado exitosamente a {user.email}")
        except Exception as e:
            print(f"[Error Envío Correo CETI]: {e}")

        # Ocultar parte del correo para la confirmación en pantalla
        partes = user.email.split("@")
        email_oculto = f"{partes[0][:3]}***@{partes[1]}" if len(partes) == 2 else user.email

        return response.Response({
            "detail": f"Código enviado exitosamente a {email_oculto}.",
            "user_id": str(user.id),
            "email_oculto": email_oculto
        }, status=status.HTTP_200_OK)


class RestablecerPasswordView(views.APIView):
    permission_classes = []

    def post(self, request):
        user_id = request.data.get("user_id", "").strip()
        codigo_ingresado = request.data.get("codigo", "").strip()
        nueva_password = request.data.get("nueva_password", "").strip()

        if not user_id or not codigo_ingresado or not nueva_password:
            return response.Response(
                {"detail": "Todos los campos son obligatorios (Código de verificación y Nueva Contraseña)."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if len(nueva_password) < 6:
            return response.Response(
                {"detail": "La nueva contraseña debe tener al menos 6 caracteres."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            user = Usuario.objects.get(pk=user_id)
        except Usuario.DoesNotExist:
            return response.Response(
                {"detail": "Usuario no encontrado o solicitud inválida."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Validar el código OTP en cache
        cache_key = f"pwd_reset_otp_{user.id}"
        codigo_guardado = cache.get(cache_key)

        if not codigo_guardado:
            return response.Response(
                {"detail": "El código de verificación ha expirado o no es válido. Solicite uno nuevo."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if codigo_guardado != codigo_ingresado:
            return response.Response(
                {"detail": "El código de verificación ingresado es incorrecto. Revise su bandeja de entrada."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Encriptar y actualizar en Supabase
        user.set_password(nueva_password)
        user.save()

        # Eliminar el código tras su uso
        cache.delete(cache_key)

        return response.Response(
            {"detail": "¡Contraseña actualizada exitosamente! Ya puedes iniciar sesión con tu nueva clave."},
            status=status.HTTP_200_OK
        )


class CambiarPasswordView(views.APIView):
    """
    Permite a un usuario autenticado cambiar su contraseña actual por una nueva.
    """
    def post(self, request):
        user = request.user
        if not user or not user.is_authenticated:
            return response.Response(
                {"detail": "Debe iniciar sesión para cambiar su contraseña."},
                status=status.HTTP_401_UNAUTHORIZED
            )

        password_actual = request.data.get("password_actual", "").strip()
        nueva_password = request.data.get("nueva_password", "").strip()
        confirmar_password = request.data.get("confirmar_password", "").strip()

        if not nueva_password:
            return response.Response(
                {"detail": "Debe ingresar una nueva contraseña."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if len(nueva_password) < 6:
            return response.Response(
                {"detail": "La nueva contraseña debe tener al menos 6 caracteres."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if confirmar_password and nueva_password != confirmar_password:
            return response.Response(
                {"detail": "Las contraseñas no coinciden."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Si envía contraseña actual, validar que sea correcta
        if password_actual:
            if not user.check_password(password_actual):
                return response.Response(
                    {"detail": "La contraseña actual ingresada es incorrecta."},
                    status=status.HTTP_400_BAD_REQUEST
                )

        user.set_password(nueva_password)
        user.save()

        return response.Response(
            {"detail": "¡Contraseña actualizada exitosamente! Recuerda utilizar tu nueva clave en tu próximo ingreso."},
            status=status.HTTP_200_OK
        )

