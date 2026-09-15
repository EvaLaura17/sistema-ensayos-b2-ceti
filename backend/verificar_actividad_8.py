import os
import sys
import django

# Configurar entorno Django
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from rest_framework.test import APIClient
from rest_framework import status
from usuarios.models import Usuario, Rol
from ensayos.models import Consigna, Ensayo, Paralelo

def run_tests():
    print("=" * 65)
    print("🚀 INICIANDO PRUEBAS DE VERIFICACIÓN - ACTIVIDAD 8 (CETI)")
    print("=" * 65)

    # 1. Obtener usuario estudiante y consigna de prueba
    estudiante = Usuario.objects.filter(rol__nombre="ESTUDIANTE", activo=True).first()
    consigna = Consigna.objects.first()

    if not estudiante or not consigna:
        print("❌ Error: No se encontró estudiante o consigna para pruebas en la base de datos.")
        return

    print(f"👤 Estudiante de prueba: {estudiante.get_full_name()} ({estudiante.email})")
    print(f"📝 Consigna de prueba:   {consigna.titulo} (Mín: {consigna.palabras_minimas}, Máx: {consigna.palabras_maximas})")
    print("-" * 65)

    client = APIClient()
    client.force_authenticate(user=estudiante)

    # -------------------------------------------------------------
    # PRUEBA 1: Envío directo con fijación automática de fuente y tipo_test
    # -------------------------------------------------------------
    print("\n🔹 [PRUEBA 1] Envío de ensayo en texto directo e inmutabilidad de campos...")
    texto_prueba = (
        "In today's interconnected global landscape, technological innovation plays a vital role in higher education. "
        "Firstly, digital platforms provide students with immediate access to scientific research and interactive resources. "
        "Furthermore, collaborative learning environments enhance communication skills and foster critical thinking among university peers. "
        "However, academic institutions must address digital inequality to guarantee fair educational opportunities for all learners. "
        "In conclusion, integrating modern technology within university curriculums significantly improves overall academic competence."
    )
    palabras_reales = len(texto_prueba.strip().split())

    # Intento malicioso simulado: enviar tipo_test='POST_TEST' y fuente='PDF' desde el cliente
    payload = {
        "consigna": str(consigna.id),
        "texto": texto_prueba,
        "fuente": "PDF",            # Intento de alterar fuente
        "tipo_test": "POST_TEST"     # Intento de alterar tipo_test
    }

    response = client.post("/api/ensayos/", payload, format="json")
    
    assert response.status_code == status.HTTP_201_CREATED, f"Esperado 201, recibido {response.status_code}: {response.data}"
    data = response.data
    ensayo_id = data["id"]
    
    print(f"   ✅ HTTP {response.status_code} CREATED")
    print(f"   ✅ total_palabras calculado: {data['total_palabras']} (palabras reales: {palabras_reales})")
    assert data["total_palabras"] == palabras_reales, "El conteo de palabras no coincide."

    # Verificar en BD que el backend forzó TEXTO_DIRECTO y PRACTICA
    ensayo_db = Ensayo.objects.get(id=ensayo_id)
    print(f"   ✅ BD 'fuente': {ensayo_db.fuente} (Debe ser TEXTO_DIRECTO, aunque se envió PDF)")
    print(f"   ✅ BD 'tipo_test': {ensayo_db.tipo_test} (Debe ser PRACTICA, aunque se envió POST_TEST)")
    
    assert ensayo_db.fuente == "TEXTO_DIRECTO", f"Se esperaba TEXTO_DIRECTO, pero se guardó {ensayo_db.fuente}"
    assert ensayo_db.tipo_test == "PRACTICA", f"Se esperaba PRACTICA, pero se guardó {ensayo_db.tipo_test}"
    assert ensayo_db.estudiante.id == estudiante.id, "El estudiante asignado no coincide con el autenticado."

    # -------------------------------------------------------------
    # PRUEBA 2: Endpoint 'mis-entregas/' del estudiante
    # -------------------------------------------------------------
    print("\n🔹 [PRUEBA 2] Consulta de historial en /api/ensayos/mis-entregas/...")
    res_mis = client.get("/api/ensayos/mis-entregas/")
    assert res_mis.status_code == status.HTTP_200_OK, f"Esperado 200, recibido {res_mis.status_code}"
    entregas = res_mis.data
    print(f"   ✅ HTTP 200 OK - Total de entregas registradas para el estudiante: {len(entregas)}")
    
    ids_en_mis = [e["id"] for e in entregas]
    assert str(ensayo_id) in ids_en_mis, "El ensayo recién enviado no aparece en mis-entregas."
    print("   ✅ El ensayo recién creado figura correctamente en el listado del estudiante.")

    # -------------------------------------------------------------
    # PRUEBA 3: Privacidad y aislamiento entre estudiantes
    # -------------------------------------------------------------
    print("\n🔹 [PRUEBA 3] Verificación de privacidad entre diferentes estudiantes...")
    otro_estudiante = Usuario.objects.filter(rol__nombre="ESTUDIANTE", activo=True).exclude(id=estudiante.id).first()
    if otro_estudiante:
        client_otro = APIClient()
        client_otro.force_authenticate(user=otro_estudiante)
        res_otro = client_otro.get("/api/ensayos/mis-entregas/")
        ids_otro = [e["id"] for e in res_otro.data]
        assert str(ensayo_id) not in ids_otro, "ALERTA DE SEGURIDAD: Otro estudiante pudo ver el ensayo."
        print(f"   ✅ El estudiante '{otro_estudiante.get_full_name()}' NO tiene acceso a los ensayos de '{estudiante.get_full_name()}'.")
    else:
        print("   ℹ️ No hay un segundo estudiante en BD para probar aislamiento, omitido.")

    # Limpiar el ensayo de prueba
    ensayo_db.delete()
    print("\n🧹 Ensayo de prueba eliminado limpiamente de la BD.")

    print("\n" + "=" * 65)
    print("🎉 TODAS LAS PRUEBAS DE LA ACTIVIDAD 8 PASARON EXITOSAMENTE (100%)")
    print("=" * 65)

if __name__ == "__main__":
    run_tests()
