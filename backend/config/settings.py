from pathlib import Path
from datetime import timedelta
import os
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent

# Cargar variables de entorno desde .env en la raíz del proyecto
load_dotenv(BASE_DIR.parent / '.env')



def env_bool(nombre, por_defecto=False):
    """Lee una variable de entorno booleana ('true', '1', 't', 'yes', 'si')."""
    valor = os.getenv(nombre)
    if valor is None or valor.strip() == '':
        return por_defecto
    return valor.strip().lower() in ('true', '1', 't', 'yes', 'y', 'si', 'sí')


def env_list(nombre, por_defecto=''):
    """Lee una lista separada por comas desde una variable de entorno."""
    return [item.strip() for item in os.getenv(nombre, por_defecto).split(',') if item.strip()]


# ------------------------------------------------------------------------------
# Modo de ejecución. Valor seguro por defecto: DEBUG=False (producción).
# En la laptop de desarrollo/worker se define DEBUG=True en el .env local.
# ------------------------------------------------------------------------------
DEBUG = env_bool('DEBUG', False)

SECRET_KEY = os.getenv('SECRET_KEY', '')
if not SECRET_KEY:
    if DEBUG:
        SECRET_KEY = 'django-insecure-default-key-for-dev-only'
    else:
        raise ImproperlyConfigured('SECRET_KEY es obligatoria cuando DEBUG=False.')

# Hosts permitidos (lista separada por comas). Render expone RENDER_EXTERNAL_HOSTNAME.
ALLOWED_HOSTS = env_list('ALLOWED_HOSTS', 'localhost,127.0.0.1')
if DEBUG and 'testserver' not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append('testserver')
RENDER_EXTERNAL_HOSTNAME = os.getenv('RENDER_EXTERNAL_HOSTNAME', '')
if RENDER_EXTERNAL_HOSTNAME and RENDER_EXTERNAL_HOSTNAME not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(RENDER_EXTERNAL_HOSTNAME)

# Application definition
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

    # Third party apps
    'rest_framework',
    'rest_framework_simplejwt',
    'corsheaders',

    # Local apps
    'usuarios',
    'ensayos',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    # WhiteNoise sirve /static/ (Django) y el build de React (WHITENOISE_ROOT)
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'

# Database Connection directly to PostgreSQL on Supabase
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': os.getenv('DB_NAME', 'postgres'),
        'USER': os.getenv('DB_USER', 'postgres'),
        'PASSWORD': os.getenv('DB_PASSWORD', ''),
        'HOST': os.getenv('DB_HOST', 'localhost'),
        'PORT': os.getenv('DB_PORT', '5432'),
        'OPTIONS': {
            'sslmode': os.getenv(
                'DB_SSLMODE',
                'prefer' if os.getenv('DB_HOST', 'localhost') in ('127.0.0.1', 'localhost') else 'require'
            ),
        },
    }
}

# Custom User Model
AUTH_USER_MODEL = 'usuarios.Usuario'

# Password validation
AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]

# Internationalization
LANGUAGE_CODE = 'es-es'
TIME_ZONE = 'America/La_Paz'
USE_I18N = True
USE_TZ = True

# Static files (CSS, JavaScript, Images)
STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

STORAGES = {
    'default': {
        'BACKEND': 'django.core.files.storage.FileSystemStorage',
    },
    'staticfiles': {
        # En producción: archivos comprimidos y con hash (caché larga). En DEBUG: sin manifiesto.
        'BACKEND': (
            'django.contrib.staticfiles.storage.StaticFilesStorage' if DEBUG
            else 'whitenoise.storage.CompressedManifestStaticFilesStorage'
        ),
    },
}

# Build compilado de React/Vite (Dockerfile: /app/frontend/dist).
# WhiteNoise sirve sus archivos en la raíz (/assets/..., /vite.svg) y la vista
# spa_index (config/urls.py) devuelve index.html para las rutas internas de React.
FRONTEND_DIST_DIR = Path(os.getenv('FRONTEND_DIST_DIR', str(BASE_DIR.parent / 'frontend' / 'dist')))
WHITENOISE_ROOT = FRONTEND_DIST_DIR if FRONTEND_DIST_DIR.is_dir() else None
# Sin caché para archivos sin hash; caché "immutable" para los que llevan hash
# (Vite: /assets/nombre-XXXXXXXX.js | Django manifest: nombre.<12 hex>.css).
WHITENOISE_MAX_AGE = int(os.getenv('WHITENOISE_MAX_AGE', 0))
WHITENOISE_IMMUTABLE_FILE_TEST = r'/assets/.+-[A-Za-z0-9_-]{8}\.\w+$|\.[0-9a-f]{12}\.\w+$'

# Django REST Framework
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
}

# SimpleJWT Settings
SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(hours=4),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': False,
    'BLACKLIST_AFTER_ROTATION': False,
    'AUTH_HEADER_TYPES': ('Bearer',),
}

# CORS Settings (Frontend React)
# En producción el frontend se sirve desde el mismo origen que la API, por lo que
# CORS no es necesario: por defecto no se permite ningún origen externo.
CORS_ALLOW_ALL_ORIGINS = env_bool('CORS_ALLOW_ALL_ORIGINS', False)
CORS_ALLOWED_ORIGINS = env_list('CORS_ALLOWED_ORIGINS', '')
CORS_ALLOW_CREDENTIALS = env_bool('CORS_ALLOW_CREDENTIALS', True)
if CORS_ALLOW_ALL_ORIGINS and not DEBUG:
    raise ImproperlyConfigured('CORS_ALLOW_ALL_ORIGINS=True no está permitido con DEBUG=False.')

# Configuración de Envío de Correos Electrónicos (SMTP local + Puente HTTPS para Render)
GMAIL_WEBHOOK_URL = os.getenv('GMAIL_WEBHOOK_URL', '').strip()
GMAIL_WEBHOOK_SECRET = os.getenv('GMAIL_WEBHOOK_SECRET', '').strip()
EMAIL_BACKEND = os.getenv(
    'EMAIL_BACKEND',
    'config.email_backend.HybridEmailBackend'
    if (os.getenv('EMAIL_HOST_USER') or os.getenv('GMAIL_WEBHOOK_URL'))
    else 'django.core.mail.backends.console.EmailBackend'
)
EMAIL_HOST = os.getenv('EMAIL_HOST', 'smtp.gmail.com')
EMAIL_PORT = int(os.getenv('EMAIL_PORT', 587))
EMAIL_USE_TLS = os.getenv('EMAIL_USE_TLS', 'True').lower() in ('true', '1', 't')
EMAIL_HOST_USER = os.getenv('EMAIL_HOST_USER', '')
EMAIL_HOST_PASSWORD = os.getenv('EMAIL_HOST_PASSWORD', '')
EMAIL_TIMEOUT = int(os.getenv('EMAIL_TIMEOUT', 10))
DEFAULT_FROM_EMAIL = os.getenv('DEFAULT_FROM_EMAIL', 'EssayCoach • CETI <soporte@ceti.edu>')

# DeepL API Translation Integration
DEEPL_API_KEY = os.getenv('DEEPL_API_KEY', '')

# Media Files (Carga de PDFs de Ensayos)
MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

# Parámetros Configurables para Ensayos MCER B2
ENSAYO_MAX_PDF_SIZE_MB = int(os.getenv('ENSAYO_MAX_PDF_SIZE_MB', 10))
ENSAYO_MIN_PALABRAS = int(os.getenv('ENSAYO_MIN_PALABRAS', 150))
ENSAYO_MAX_PALABRAS = int(os.getenv('ENSAYO_MAX_PALABRAS', 200))

# ==============================================================================
# SEGURIDAD Y PROTECCIÓN DE DATOS (ACTIVIDAD 21: RBAC, CSRF Y CIFRADO DE DATOS)
# ==============================================================================

# Algoritmos de cifrado de contraseñas (PBKDF2 con SHA-256 + fallback Argon2)
PASSWORD_HASHERS = [
    'django.contrib.auth.hashers.PBKDF2PasswordHasher',
    'django.contrib.auth.hashers.PBKDF2SHA1PasswordHasher',
    'django.contrib.auth.hashers.Argon2PasswordHasher',
    'django.contrib.auth.hashers.BCryptSHA256PasswordHasher',
]

# Protección contra Clickjacking y Cross-Site Scripting (XSS)
SECURE_BROWSER_XSS_FILTER = True
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = 'DENY'

# Configuración de Sesión y Cookies Seguras
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = 'Lax'
CSRF_COOKIE_HTTPONLY = False  # Permite que clientes frontend lean el token para enviar en X-CSRFToken
CSRF_COOKIE_SAMESITE = 'Lax'
# Cookies solo por HTTPS fuera de desarrollo (valor seguro por defecto)
SESSION_COOKIE_SECURE = env_bool('SESSION_COOKIE_SECURE', not DEBUG)
CSRF_COOKIE_SECURE = env_bool('CSRF_COOKIE_SECURE', not DEBUG)

# HTTPS detrás del proxy de Render (termina TLS y envía X-Forwarded-Proto)
if env_bool('USE_X_FORWARDED_PROTO', not DEBUG):
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
SECURE_SSL_REDIRECT = env_bool('SECURE_SSL_REDIRECT', not DEBUG)
SECURE_HSTS_SECONDS = int(os.getenv('SECURE_HSTS_SECONDS', 0 if DEBUG else 3600))
SECURE_HSTS_INCLUDE_SUBDOMAINS = env_bool('SECURE_HSTS_INCLUDE_SUBDOMAINS', False)
SECURE_HSTS_PRELOAD = env_bool('SECURE_HSTS_PRELOAD', False)
SECURE_REFERRER_POLICY = 'same-origin'

# Confianza de orígenes para CSRF (lista separada por comas, con esquema https://)
CSRF_TRUSTED_ORIGINS = env_list('CSRF_TRUSTED_ORIGINS', '')
if DEBUG:
    CSRF_TRUSTED_ORIGINS += [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        'http://localhost:3000',
        'http://127.0.0.1:3000',
    ]
if RENDER_EXTERNAL_HOSTNAME:
    CSRF_TRUSTED_ORIGINS.append(f'https://{RENDER_EXTERNAL_HOSTNAME}')

# Logging a consola (stdout) para que los errores 500 aparezcan en los logs de Render
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'handlers': {
        'console': {'class': 'logging.StreamHandler'},
    },
    'root': {
        'handlers': ['console'],
        'level': os.getenv('LOG_LEVEL', 'INFO'),
    },
    'loggers': {
        'django': {
            'handlers': ['console'],
            'level': os.getenv('DJANGO_LOG_LEVEL', 'INFO'),
            'propagate': False,
        },
    },
}

