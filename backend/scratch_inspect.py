import os, sys, django
sys.path.insert(0, os.path.abspath('.'))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()
from django.db import connection

cursor = connection.cursor()
cursor.execute("SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = 'usuarios' ORDER BY ordinal_position;")
for col in cursor.fetchall():
    print(f"Columna: {col[0]} | Tipo: {col[1]} | Nullable: {col[2]}")
