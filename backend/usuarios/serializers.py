import unicodedata
import re
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework import exceptions
from .models import Usuario

def normalizar_username(nombre, ci):
    if not nombre:
        return ""
    nombre_norm = unicodedata.normalize('NFKD', nombre.strip()).encode('ASCII', 'ignore').decode('utf-8').lower()
    partes = nombre_norm.split()
    prefijo = re.sub(r'[^a-z]', '', partes[0]) if partes else "est"
    ci_digitos = re.sub(r'[^0-9]', '', str(ci).strip()) if ci else ""
    ci_tres = ci_digitos[:3] if len(ci_digitos) >= 3 else ci_digitos
    return f"{prefijo}{ci_tres}"

class LoginSerializer(serializers.Serializer):
    username = serializers.CharField(required=False, allow_blank=True)
    email = serializers.CharField(required=False, allow_blank=True)
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        login_input = (attrs.get('username') or attrs.get('email') or '').strip()
        password = (attrs.get('password') or '').strip()

        if not login_input or not password:
            raise exceptions.AuthenticationFailed('Debe ingresar su usuario, C.I. o correo y su contraseña.')

        user = None

        # 1. Si es numérico, buscar directamente por CI
        if login_input.isdigit():
            user = Usuario.objects.filter(ci=int(login_input)).first()

        # 2. Si contiene @, buscar por email exacto
        if not user and '@' in login_input:
            user = Usuario.objects.filter(email__iexact=login_input).first()

        # 3. Buscar por código anónimo / institucional del estudiante (ej. EST-001)
        if not user:
            from ensayos.models import CodigoAnonimoEstudiante
            cod_obj = CodigoAnonimoEstudiante.objects.filter(codigo__iexact=login_input).select_related('estudiante').first()
            if cod_obj and cod_obj.estudiante:
                user = cod_obj.estudiante

        # 4. Buscar por prefijo de correo
        if not user:
            user = Usuario.objects.filter(email__istartswith=f"{login_input}@").first()

        # 5. Buscar por username institucional generado (ej. eva154)
        if not user:
            for u in Usuario.objects.all():
                if normalizar_username(u.nombre, u.ci) == login_input.lower():
                    user = u
                    break

        # 6. Buscar por coincidencia en nombre o apellido (para cuentas por código)
        if not user:
            user = (
                Usuario.objects.filter(apellido__iexact=login_input).first()
                or Usuario.objects.filter(nombre__iexact=login_input).first()
            )

        if user and user.check_password(password):
            if not user.is_active:
                raise exceptions.AuthenticationFailed('Esta cuenta se encuentra inactiva.')
            
            refresh = self.get_token(user)
            return {
                'refresh': str(refresh),
                'access': str(refresh.access_token),
                'debe_cambiar_password': user.debe_cambiar_password,
            }

        raise exceptions.AuthenticationFailed('Usuario, código o contraseña incorrectos.')

    @classmethod
    def get_token(cls, user):
        token = RefreshToken.for_user(user)
        token["user_id"] = str(user.id)
        token["rol"] = user.rol.nombre if user.rol else "ESTUDIANTE"
        token["nombre"] = user.get_full_name()
        token["email"] = user.email
        token["ci"] = user.ci
        token["debe_cambiar_password"] = user.debe_cambiar_password
        return token
