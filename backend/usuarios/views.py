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
                {"detail": "Please enter your registered email address, student ID or username."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # 1. Buscar usuario por email registrado exacto (sin distinción de mayúsculas)
        user = Usuario.objects.filter(email__iexact=identificador).first()

        # 2. Si no se encontró y es numérico, buscar por C.I.
        if not user and identificador.isdigit():
            user = Usuario.objects.filter(ci=int(identificador)).first()

        # 3. Buscar por prefijo de correo institucional
        if not user:
            user = Usuario.objects.filter(email__istartswith=f"{identificador}@").first()

        # 4. Buscar por username generado (ej. maria123)
        if not user:
            from .serializers import normalizar_username
            for u in Usuario.objects.all():
                if normalizar_username(u.nombre, u.ci) == identificador.lower():
                    user = u
                    break

        if not user:
            return response.Response(
                {"detail": f"No account found with '{identificador}'. Please verify the exact email address registered by your teacher."},
                status=status.HTTP_404_NOT_FOUND
            )

        if not user.email or "@" not in user.email:
            return response.Response(
                {"detail": "The registered account does not have a valid email configured. Please contact your instructor."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Generar código OTP criptográfico de 6 dígitos
        codigo_otp = str(secrets.randbelow(900000) + 100000)
        
        # Guardar en cache con vigencia de 15 minutos (900 segundos)
        cache_key = f"pwd_reset_otp_{user.id}"
        cache.set(cache_key, codigo_otp, timeout=900)
        cache.set(f"pwd_reset_otp_email_{user.email.lower()}", codigo_otp, timeout=900)

        # Asunto y cuerpo formal en inglés con EssayCoach
        asunto = "EssayCoach • Password Recovery Verification Code"
        mensaje = (
            f"Dear {user.get_full_name()},\n\n"
            f"You have requested to reset your password for \"EssayCoach, Sistema de Evaluación de ensayos B2\" (CETI - Univalle).\n\n"
            f"Your 6-digit security verification code is:\n"
            f"👉 {codigo_otp} 👈\n\n"
            f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n"
            f"📧 Registered Email: {user.email}\n"
            f"👤 Student / User ID: {user.ci or user.email.split('@')[0]}\n"
            f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n"
            f"This code will expire in 15 minutes.\n"
            f"If you did not request this password reset, you can safely ignore this email.\n\n"
            f"Best regards,\n"
            f"EssayCoach Academic Team\n"
            f"Centro de Enseñanza y Traducción de Idiomas (CETI)\n"
            f"Universidad Privada del Valle"
        )

        sender_email = f"EssayCoach • CETI <{settings.EMAIL_HOST_USER}>" if getattr(settings, "EMAIL_HOST_USER", None) else getattr(settings, "DEFAULT_FROM_EMAIL", "soporte@ceti.edu")

        try:
            send_mail(
                subject=asunto,
                message=mensaje,
                from_email=sender_email,
                recipient_list=[user.email],
                fail_silently=False
            )
            print(f"[EssayCoach Correo Recuperación Enviado] Código {codigo_otp} enviado a {user.email}")
        except Exception as e:
            print(f"[Error Envío Correo EssayCoach Recuperación]: {e}")

        # Ocultar parte del correo para confirmación visual segura
        partes = user.email.split("@")
        email_oculto = f"{partes[0][:3]}***@{partes[1]}" if len(partes) == 2 else user.email

        return response.Response({
            "detail": f"Verification code successfully sent to your registered email: {email_oculto}",
            "user_id": str(user.id),
            "email": user.email,
            "email_oculto": email_oculto
        }, status=status.HTTP_200_OK)


class RestablecerPasswordView(views.APIView):
    permission_classes = []

    def post(self, request):
        user_id = request.data.get("user_id", "").strip()
        email_input = request.data.get("email", "").strip()
        codigo_ingresado = request.data.get("codigo", "").strip()
        nueva_password = request.data.get("nueva_password", "").strip()

        if not codigo_ingresado or not nueva_password:
            return response.Response(
                {"detail": "All fields are required (Verification Code and New Password)."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if len(nueva_password) < 6:
            return response.Response(
                {"detail": "The new password must be at least 6 characters long."},
                status=status.HTTP_400_BAD_REQUEST
            )

        user = None
        if user_id:
            try:
                user = Usuario.objects.get(pk=user_id)
            except Usuario.DoesNotExist:
                user = None

        if not user and email_input:
            user = Usuario.objects.filter(email__iexact=email_input).first()

        if not user:
            return response.Response(
                {"detail": "User not found or recovery session expired. Please request a new code."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Validar el código OTP en cache
        cache_key = f"pwd_reset_otp_{user.id}"
        codigo_guardado = cache.get(cache_key) or cache.get(f"pwd_reset_otp_email_{user.email.lower()}")

        if not codigo_guardado:
            return response.Response(
                {"detail": "The verification code has expired or is invalid. Please request a new one."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if codigo_guardado != codigo_ingresado:
            return response.Response(
                {"detail": "The verification code is incorrect. Please check your email inbox."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Encriptar y actualizar contraseña
        user.set_password(nueva_password)
        user.save()

        # Eliminar el código tras su uso
        cache.delete(cache_key)
        cache.delete(f"pwd_reset_otp_email_{user.email.lower()}")

        return response.Response(
            {"detail": "Password successfully updated! You can now log in with your new password."},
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

        # No permitir reutilizar la misma contraseña temporal o actual
        if user.check_password(nueva_password):
            return response.Response(
                {"detail": "La nueva contraseña debe ser diferente a la contraseña temporal o actual."},
                status=status.HTTP_400_BAD_REQUEST
            )

        user.set_password(nueva_password)
        user.save()

        # Emitir nuevo par de tokens JWT con debe_cambiar_password=False
        refresh = LoginSerializer.get_token(user)

        return response.Response(
            {
                "detail": "¡Contraseña actualizada exitosamente! Recuerda utilizar tu nueva clave en tu próximo ingreso.",
                "debe_cambiar_password": False,
                "access": str(refresh.access_token),
                "refresh": str(refresh),
            },
            status=status.HTTP_200_OK
        )

