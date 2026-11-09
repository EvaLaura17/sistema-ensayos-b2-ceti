"""
backend/verificar_hashes.py
===========================
Verificador de integridad criptográfica (SHA-256) para los 6 módulos del pipeline
de evaluación en `backend/evaluaciones/` contra `backend/hashes_aprobados.json`.

REGLA DE GOBERNANZA Y CONGELAMIENTO:
------------------------------------
El manifiesto `backend/hashes_aprobados.json` SOLO se actualiza por decisión
explícita tras una auditoría formal de no regresión contra `sistema_validado_v3/`.
Ningún script, test o proceso automático debe sobrescribir `hashes_aprobados.json`.
Si cualquier archivo difiere del SHA-256 aprobado, el worker `procesar_cola`
aborta el arranque de inmediato y registra el estado de error en `worker_heartbeats`.
"""

import hashlib
import json
import sys
from pathlib import Path


class HashVerificationError(RuntimeError):
    """Excepción lanzada cuando uno o más archivos del pipeline no coinciden con hashes_aprobados.json."""
    pass


BASE_BACKEND_DIR = Path(__file__).resolve().parent
DEFAULT_MANIFEST_PATH = BASE_BACKEND_DIR / "hashes_aprobados.json"
DEFAULT_EVAL_DIR = BASE_BACKEND_DIR / "evaluaciones"


def calcular_sha256(ruta_archivo: Path) -> str:
    """Calcula el hash SHA-256 en hexadecimal de un archivo leyendo sus bytes exactos."""
    h = hashlib.sha256()
    with open(ruta_archivo, "rb") as f:
        for bloque in iter(lambda: f.read(65536), b""):
            h.update(bloque)
    return h.hexdigest()


def verificar_hashes_evaluaciones(
    manifest_path: Path = None,
    eval_dir: Path = None,
    raise_on_error: bool = True,
) -> dict:
    """
    Verifica los 6 archivos de `backend/evaluaciones/` contra `backend/hashes_aprobados.json`.

    Returns:
        dict con:
            - ok (bool): True si los 6 archivos coinciden exactamente.
            - verificados (dict[str, str]): Mapa archivo -> sha256 actual.
            - diferencias (list[dict]): Lista de discrepancias encontradas.
            - mensaje (str): Mensaje resumen del resultado.

    Raises:
        HashVerificationError: Si `raise_on_error=True` y existe alguna diferencia o falta un archivo.
    """
    ruta_manifiesto = Path(manifest_path) if manifest_path else DEFAULT_MANIFEST_PATH
    directorio_eval = Path(eval_dir) if eval_dir else DEFAULT_EVAL_DIR

    if not ruta_manifiesto.exists():
        msg = f"[INTEGRIDAD FALLIDA] No existe el manifiesto de hashes aprobados: {ruta_manifiesto}"
        if raise_on_error:
            raise HashVerificationError(msg)
        return {"ok": False, "verificados": {}, "diferencias": [{"archivo": str(ruta_manifiesto), "error": "MANIFIESTO_NO_ENCONTRADO"}], "mensaje": msg}

    with open(ruta_manifiesto, "r", encoding="utf-8") as f:
        manifiesto = json.load(f)

    archivos_aprobados = manifiesto.get("archivos", {})
    if not archivos_aprobados:
        msg = f"[INTEGRIDAD FALLIDA] El manifiesto {ruta_manifiesto} no contiene la clave 'archivos'."
        if raise_on_error:
            raise HashVerificationError(msg)
        return {"ok": False, "verificados": {}, "diferencias": [{"archivo": str(ruta_manifiesto), "error": "MANIFIESTO_VACIO"}], "mensaje": msg}

    verificados = {}
    diferencias = []

    for nombre_archivo, hash_esperado in archivos_aprobados.items():
        ruta_item = directorio_eval / nombre_archivo
        if not ruta_item.exists():
            diferencias.append({
                "archivo": nombre_archivo,
                "esperado": hash_esperado,
                "actual": None,
                "motivo": "ARCHIVO_FALTANTE",
            })
            continue

        hash_actual = calcular_sha256(ruta_item)
        verificados[nombre_archivo] = hash_actual

        if hash_actual.lower() != hash_esperado.lower():
            diferencias.append({
                "archivo": nombre_archivo,
                "esperado": hash_esperado,
                "actual": hash_actual,
                "motivo": "HASH_DIFERENTE",
            })

    if diferencias:
        lineas_detalle = [
            f"  - {d['archivo']}: esperado={d['esperado'][:16]}... | actual={(d['actual'][:16] + '...') if d['actual'] else 'FALTANTE'} ({d['motivo']})"
            for d in diferencias
        ]
        msg = (
            "[INTEGRIDAD FALLIDA] Se detectaron modificaciones no autorizadas en backend/evaluaciones/ "
            f"({len(diferencias)} archivo(s) difieren de hashes_aprobados.json):\n"
            + "\n".join(lineas_detalle)
            + "\nREGLA: El manifiesto hashes_aprobados.json solo se actualiza por decisión explícita."
        )
        if raise_on_error:
            raise HashVerificationError(msg)
        return {
            "ok": False,
            "verificados": verificados,
            "diferencias": diferencias,
            "mensaje": msg,
        }

    msg_ok = (
        f"[INTEGRIDAD OK] Los {len(verificados)} archivos de backend/evaluaciones/ coinciden "
        f"exactamente con hashes_aprobados.json ({manifiesto.get('version_manifiesto', 'v3.1')} - {manifiesto.get('fecha_aprobacion', '')})."
    )
    return {
        "ok": True,
        "verificados": verificados,
        "diferencias": [],
        "mensaje": msg_ok,
    }


if __name__ == "__main__":
    resultado = verificar_hashes_evaluaciones(raise_on_error=False)
    print(resultado["mensaje"])
    for nombre, sha in resultado["verificados"].items():
        print(f"  [OK] {nombre:<32} {sha}")
    sys.exit(0 if resultado["ok"] else 1)

