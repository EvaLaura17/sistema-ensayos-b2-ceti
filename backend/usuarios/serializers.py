from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework import exceptions
from .models import Usuario

class LoginSerializer(serializers.Serializer):
    username = serializers.CharField(required=False, allow_blank=True)
    email = serializers.CharField(required=False, allow_blank=True)
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        login_input = attrs.get('username') or attrs.get('email')
        password = attrs.get('password')

        if not login_input or not password:
            raise exceptions.AuthenticationFailed('Debe ingresar su usuario, C.I. o correo y su contraseña.')

        login_input = login_input.strip()
        user = None

        # 1. Si es numérico, buscar directamente por CI
        if login_input.isdigit():
            user = Usuario.objects.filter(ci=int(login_input)).first()

        # 2. Si contiene @, buscar por email exacto
        if not user and '@' in login_input:
            user = Usuario.objects.filter(email__iexact=login_input).first()

        # 3. Buscar por prefijo de correo o username
        if not user:
            user = Usuario.objects.filter(email__istartswith=f"{login_input}@").first()

        # 4. Buscar por coincidencia en nombre
        if not user:
            user = Usuario.objects.filter(nombre__iexact=login_input).first()

        if user and user.check_password(password):
            if not user.is_active:
                raise exceptions.AuthenticationFailed('Esta cuenta se encuentra inactiva.')
            
            refresh = self.get_token(user)
            return {
                'refresh': str(refresh),
                'access': str(refresh.access_token),
            }

        raise exceptions.AuthenticationFailed('Usuario, C.I. o contraseña incorrectos.')

    @classmethod
    def get_token(cls, user):
        token = RefreshToken.for_user(user)
        token["user_id"] = str(user.id)
        token["rol"] = user.rol.nombre if user.rol else "ESTUDIANTE"
        token["nombre"] = user.get_full_name()
        token["email"] = user.email
        token["ci"] = user.ci
        return token
