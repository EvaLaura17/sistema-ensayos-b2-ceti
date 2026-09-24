from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include('usuarios.urls')),
    path('api/admin/', include('usuarios.admin_urls')),
    path('api/', include('ensayos.urls')),
]

