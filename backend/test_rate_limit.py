import os, sys, django, json
sys.path.insert(0, os.path.abspath('.'))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from django.test import Client
from django.core.cache import cache

cache.clear()
c = Client()
print("=== Prueba de Rate Limiting y Bloqueo de 15 Minutos ===")

for i in range(1, 6):
    r = c.post('/api/auth/login/', data=json.dumps({'username': '12345678', 'password': 'clave_incorrecta'}), content_type='application/json')
    print(f"Intento {i}: Status {r.status_code} -> {r.json()['detail']}")

# Intento 6 (mientras está bloqueado)
r_bloqueado = c.post('/api/auth/login/', data=json.dumps({'username': '12345678', 'password': 'test1234'}), content_type='application/json')
print(f"Intento 6 (Bloqueado): Status {r_bloqueado.status_code} -> {r_bloqueado.json()['detail']}")

cache.clear()
print("Prueba completada y cache restablecido exitosamente.")
