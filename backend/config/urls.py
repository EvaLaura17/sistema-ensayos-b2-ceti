from django.contrib import admin
from django.urls import path, include, re_path
from django.conf import settings
from django.conf.urls.static import static

from django.http import JsonResponse, HttpResponse, Http404
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET

def health_check(request):
    return JsonResponse({"status": "ok", "service": "ceti-ensayos-api"})


@never_cache
@require_GET
def spa_index(request):
    """
    Devuelve index.html del build de React/Vite para las rutas internas del SPA
    (/login, /docente, /estudiante, /evaluacion/<id>, /admin sin barra final...),
    de modo que recargar el navegador en esas rutas no produzca 404.
    Los archivos reales del build (/assets/*, /vite.svg) los sirve WhiteNoise antes de llegar aquí.
    """
    index_file = settings.FRONTEND_DIST_DIR / 'index.html'
    if not index_file.is_file():
        raise Http404("Frontend no compilado (falta frontend/dist/index.html).")
    return HttpResponse(index_file.read_bytes(), content_type='text/html; charset=utf-8')


urlpatterns = [
    path('admin/', admin.site.urls),
    path('health', health_check, name='health_root_no_slash'),
    path('health/', health_check, name='health_root'),
    path('api/health/', health_check, name='health_check'),
    path('api/auth/', include('usuarios.urls')),
    path('api/admin/', include('usuarios.admin_urls')),
    path('api/seguridad/', include('usuarios.security_urls')),
    path('api/', include('ensayos.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

# Catch-all del SPA (debe ir al final). No captura /api/, /admin/, /health, /static/ ni /media/,
# ni rutas que parezcan archivos (con extensión), para que esos casos sigan devolviendo 404 reales.
urlpatterns += [
    re_path(
        r'^(?!api(?:/|$)|admin/|health(?:/|$)|static/|media/)(?!.*\.[A-Za-z0-9]{1,8}/?$).*$',
        spa_index,
        name='spa_index',
    ),
]
