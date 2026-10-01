"""
backend/calibrar_prompt.py
==========================
Script de calibración del prompt B2: evalúa 55 ensayos del DatasetReferencia con
Ollama (llama3:8b) y compara los puntajes generados contra el ground truth IELTS.

Garantías de robustez:
  - Los resultados ya calculados se imprimen en consola y se guardan de forma
    incremental en el CSV después de cada ensayo.
  - Si Ollama se desconecta a mitad del proceso, los ensayos ya evaluados
    quedan registrados tanto en pantalla como en el CSV (el archivo quedará
    parcialmente completo pero nunca vacío).

Uso:
    .\\venv\\Scripts\\python.exe calibrar_prompt.py
"""

import csv
import os
import random
import signal
import sys
import time

import django

# ──────────────────────────────────────────────────────────────────────────────
# Configuración de Django
# ──────────────────────────────────────────────────────────────────────────────
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from ensayos.models import DatasetReferencia  # noqa: E402  (debe ir después de setup)
from evaluaciones.llm_service import LLMEvaluationError, evaluar_ensayo  # noqa: E402

# ──────────────────────────────────────────────────────────────────────────────
# Constantes
# ──────────────────────────────────────────────────────────────────────────────
MUESTRA_N = 55
SEMILLA = 42
CSV_SALIDA = os.path.join(os.path.dirname(__file__), "resultados_calibracion.csv")
TOLERANCIA = 1.0  # banda de ±1.0 punto considerada aceptable

# Columnas del CSV (orden de exportación)
CSV_COLUMNAS = [
    "numero",
    "ensayo_id",
    "consigna_resumen",
    "overall_real",
    "overall_predicho",
    "error_absoluto",
    "diferencia_con_signo",
    "dentro_tolerancia_1_0",
    "task_response",
    "coherence_cohesion",
    "lexical_resource",
    "range_accuracy",
    "feedback",
    "tiempo_segundos",
    "estado",
]

# ──────────────────────────────────────────────────────────────────────────────
# Utilidades de presentación
# ──────────────────────────────────────────────────────────────────────────────
SEP_SIMPLE = "-" * 90
SEP_DOBLE  = "=" * 90


def _banner(texto: str) -> None:
    print(f"\n{SEP_DOBLE}")
    print(f"  {texto}")
    print(SEP_DOBLE)


def _imprimir_tabla(resultados: list[dict]) -> None:
    """Imprime la tabla resumen con todos los resultados disponibles hasta el momento."""
    if not resultados:
        print("  (sin resultados para mostrar)")
        return

    # Encabezado
    print(f"\n{'#':>3}  {'ID':10}  {'Real':>6}  {'Llama3':>7}  {'|Dif|':>6}  {'±1.0':>5}  {'Tiempo':>7}  Estado")
    print(SEP_SIMPLE)

    for r in resultados:
        banda = "✔ SI" if r["dentro_tolerancia_1_0"] == "SI" else "✘ NO"
        ensayo_id_corto = str(r["ensayo_id"])[:8]
        print(
            f"{r['numero']:>3}  {ensayo_id_corto:10}  "
            f"{r['overall_real']:>6.1f}  {r['overall_predicho']:>7}  "
            f"{r['error_absoluto']:>6}  {banda:>6}  "
            f"{r['tiempo_segundos']:>6.1f}s  {r['estado']}"
        )


def _imprimir_metricas(resultados: list[dict]) -> None:
    """Calcula e imprime MAE, bias, porcentaje en tolerancia."""
    evaluados = [r for r in resultados if r["estado"] == "OK"]
    if not evaluados:
        print("\n  No hay evaluaciones exitosas para calcular métricas.")
        return

    n = len(evaluados)
    errores = [float(r["error_absoluto"]) for r in evaluados]
    diferencias = [float(r["diferencia_con_signo"]) for r in evaluados]
    en_banda = sum(1 for r in evaluados if r["dentro_tolerancia_1_0"] == "SI")

    mae = sum(errores) / n
    bias = sum(diferencias) / n
    pct_banda = (en_banda / n) * 100

    print(f"\n  Ensayos evaluados exitosamente : {n} / {MUESTRA_N}")
    print(f"  Error Absoluto Medio (MAE)     : {mae:.3f} puntos")
    print(f"  Sesgo promedio (Bias)          : {bias:+.3f} puntos")
    print(f"    (+) Llama 3 sobreestima  (-) Llama 3 subestima")
    print(f"  Dentro de ±{TOLERANCIA} punto          : {en_banda} / {n}  ({pct_banda:.1f}%)")


# ──────────────────────────────────────────────────────────────────────────────
# Escritura incremental al CSV
# ──────────────────────────────────────────────────────────────────────────────
_csv_file = None
_csv_writer = None


def _inicializar_csv() -> None:
    """Abre el CSV y escribe el encabezado. El archivo permanece abierto para
    escrituras incrementales."""
    global _csv_file, _csv_writer
    _csv_file = open(CSV_SALIDA, "w", newline="", encoding="utf-8-sig")
    _csv_writer = csv.DictWriter(_csv_file, fieldnames=CSV_COLUMNAS, extrasaction="ignore")
    _csv_writer.writeheader()
    _csv_file.flush()


def _escribir_fila(fila: dict) -> None:
    """Escribe una fila al CSV y hace flush inmediato para no perder datos."""
    if _csv_writer is not None:
        _csv_writer.writerow(fila)
        _csv_file.flush()


def _cerrar_csv() -> None:
    global _csv_file
    if _csv_file and not _csv_file.closed:
        _csv_file.close()


# ──────────────────────────────────────────────────────────────────────────────
# Manejador de señales (Ctrl+C o señal de terminación)
# ──────────────────────────────────────────────────────────────────────────────
_resultados_globales: list[dict] = []  # acumulador compartido


def _manejador_interrupcion(sig, frame):
    """Asegura que si el usuario cancela con Ctrl+C, los resultados parciales
    se impriman y el CSV quede correctamente cerrado."""
    print("\n\n⚠  INTERRUPCIÓN DETECTADA (Ctrl+C o señal de terminación)")
    _mostrar_resultados_parciales()
    _cerrar_csv()
    sys.exit(1)


def _mostrar_resultados_parciales() -> None:
    print("\n" + SEP_DOBLE)
    print("  RESULTADOS PARCIALES (hasta el momento de la interrupción)")
    print(SEP_DOBLE)
    _imprimir_tabla(_resultados_globales)
    _imprimir_metricas(_resultados_globales)
    if _resultados_globales:
        print(f"\n  CSV guardado parcialmente en: {CSV_SALIDA}")
    print(SEP_DOBLE + "\n")


# ──────────────────────────────────────────────────────────────────────────────
# Proceso principal
# ──────────────────────────────────────────────────────────────────────────────
def main() -> None:
    signal.signal(signal.SIGINT, _manejador_interrupcion)
    signal.signal(signal.SIGTERM, _manejador_interrupcion)

    _banner(f"CALIBRACIÓN DEL PROMPT B2  |  Muestra: {MUESTRA_N} ensayos  |  Semilla: {SEMILLA}")

    # 1. Muestreo reproducible
    todos = list(DatasetReferencia.objects.order_by("id").values("id", "question", "essay", "overall"))
    if len(todos) < MUESTRA_N:
        print(f"  ERROR: Solo hay {len(todos)} ensayos en DatasetReferencia. Se necesitan {MUESTRA_N}.")
        sys.exit(1)

    random.seed(SEMILLA)
    muestra = random.sample(todos, MUESTRA_N)
    print(f"  Total en BD: {len(todos)} ensayos  →  Muestra seleccionada: {MUESTRA_N}")
    print(f"  CSV de salida: {CSV_SALIDA}\n")

    _inicializar_csv()

    tiempo_total_inicio = time.time()

    for i, ensayo in enumerate(muestra, start=1):
        ensayo_id  = ensayo["id"]
        essay_text = ensayo["essay"]
        real       = float(ensayo["overall"])
        consigna   = str(ensayo["question"])[:80]

        print(f"[{i:>2}/{MUESTRA_N}] Evaluando ensayo {str(ensayo_id)[:8]}... ", end="", flush=True)
        t_inicio = time.time()

        # Fila base (se completa según resultado)
        fila = {
            "numero": i,
            "ensayo_id": str(ensayo_id),
            "consigna_resumen": consigna,
            "overall_real": real,
            "overall_predicho": "",
            "error_absoluto": "",
            "diferencia_con_signo": "",
            "dentro_tolerancia_1_0": "",
            "task_response": "",
            "coherence_cohesion": "",
            "lexical_resource": "",
            "range_accuracy": "",
            "feedback": "",
            "tiempo_segundos": "",
            "estado": "ERROR",
        }

        try:
            resultado = evaluar_ensayo(essay_text)
            t_fin = time.time()
            segundos = round(t_fin - t_inicio, 1)

            predicho   = float(resultado["overall"])
            error_abs  = round(abs(real - predicho), 2)
            diferencia = round(predicho - real, 2)
            en_banda   = "SI" if error_abs <= TOLERANCIA else "NO"

            fila.update({
                "overall_predicho":      predicho,
                "error_absoluto":        error_abs,
                "diferencia_con_signo":  diferencia,
                "dentro_tolerancia_1_0": en_banda,
                "task_response":         resultado.get("task_response", ""),
                "coherence_cohesion":    resultado.get("coherence_cohesion", ""),
                "lexical_resource":      resultado.get("lexical_resource", ""),
                "range_accuracy":        resultado.get("range_accuracy", ""),
                "feedback":              resultado.get("feedback", ""),
                "tiempo_segundos":       segundos,
                "estado":                "OK",
            })

            banda_icon = "✔" if en_banda == "SI" else "✘"
            print(f"Real={real:.1f}  Predicho={predicho:.1f}  |Dif|={error_abs:.2f}  {banda_icon}  ({segundos}s)")

        except LLMEvaluationError as err:
            t_fin = time.time()
            segundos = round(t_fin - t_inicio, 1)
            fila["tiempo_segundos"] = segundos

            # Determinar si es una desconexión de Ollama (error crítico)
            mensaje = str(err)
            es_desconexion = "No se pudo conectar" in mensaje or "Tiempo de espera agotado" in mensaje

            print(f"ERROR ({segundos}s) → {mensaje[:80]}")

            if es_desconexion:
                # Error de infraestructura: detener el proceso pero preservar resultados
                print(f"\n  ⚠  DESCONEXIÓN DE OLLAMA detectada. Deteniendo proceso.")
                _escribir_fila(fila)
                _resultados_globales.append(fila)
                _mostrar_resultados_parciales()
                _cerrar_csv()
                sys.exit(2)

            # Error puntual de un ensayo: registrar y continuar con el siguiente
            fila["feedback"] = mensaje[:300]

        except Exception as err:
            t_fin = time.time()
            segundos = round(t_fin - t_inicio, 1)
            fila["tiempo_segundos"] = segundos
            fila["feedback"] = f"Error inesperado: {str(err)[:250]}"
            print(f"ERROR INESPERADO ({segundos}s) → {str(err)[:80]}")

        # ── Guardar resultado (OK o error puntual) de forma incremental ──────
        _escribir_fila(fila)
        _resultados_globales.append(fila)

    # ──────────────────────────────────────────────────────────────────────────
    # Resultados finales completos
    # ──────────────────────────────────────────────────────────────────────────
    tiempo_total = round(time.time() - tiempo_total_inicio, 1)
    _cerrar_csv()

    _banner("RESULTADOS FINALES DE CALIBRACIÓN")
    _imprimir_tabla(_resultados_globales)
    _imprimir_metricas(_resultados_globales)

    print(f"\n  Tiempo total del proceso       : {tiempo_total}s")
    evaluados_ok = sum(1 for r in _resultados_globales if r["estado"] == "OK")
    if evaluados_ok > 0:
        promedio = round(tiempo_total / evaluados_ok, 1)
        print(f"  Tiempo promedio por ensayo     : {promedio}s")
    print(f"\n  CSV guardado en: {CSV_SALIDA}")
    print(SEP_DOBLE + "\n")


if __name__ == "__main__":
    main()
