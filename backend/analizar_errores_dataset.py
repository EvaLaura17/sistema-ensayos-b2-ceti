"""
backend/analizar_errores_dataset.py
===================================
Script para analizar la relación entre los errores detectados por LanguageTool
y la calificación real (overall_real) de los ensayos en DatasetReferencia.

Proceso:
  1. Muestrea 30 ensayos de DatasetReferencia con semilla fija (SEMILLA=42).
  2. Ejecuta detectar_errores(essay) en cada uno.
  3. Guarda los resultados en un CSV (backend/analizar_errores_dataset.csv).
  4. Imprime una tabla detallada y calcula la correlación de Pearson entre
     el overall real y el total de errores (así como errores gramaticales y léxicos).

Uso:
    .\\venv\\Scripts\\python.exe analizar_errores_dataset.py
"""

import csv
import math
import os
import random
import sys
import time

import django

# ──────────────────────────────────────────────────────────────────────────────
# Configuración del entorno Django
# ──────────────────────────────────────────────────────────────────────────────
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from ensayos.models import DatasetReferencia  # noqa: E402
from evaluaciones.grammar_service import GrammarServiceError, detectar_errores  # noqa: E402

# ──────────────────────────────────────────────────────────────────────────────
# Parámetros y constantes
# ──────────────────────────────────────────────────────────────────────────────
MUESTRA_N = 30
SEMILLA = 42
CSV_SALIDA = os.path.join(os.path.dirname(__file__), "analizar_errores_dataset.csv")

CSV_COLUMNAS = [
    "numero",
    "ensayo_id",
    "overall_real",
    "total_errores",
    "errores_gramaticales",
    "errores_lexicos",
    "total_palabras",
    "tasa_errores_100_palabras",
    "tiempo_segundos",
    "estado",
]

SEP_SIMPLE = "-" * 88
SEP_DOBLE = "=" * 88


def _banner(texto: str) -> None:
    print(f"\n{SEP_DOBLE}")
    print(f"  {texto}")
    print(SEP_DOBLE)


def calcular_correlacion_pearson(x: list[float], y: list[float]) -> float:
    """
    Calcula el coeficiente de correlación de Pearson r entre dos listas de valores.
    Retorna un float entre -1.0 y 1.0.
    """
    n = len(x)
    if n < 2 or len(y) != n:
        return 0.0

    media_x = sum(x) / n
    media_y = sum(y) / n

    numerador = sum((xi - media_x) * (yi - media_y) for xi, yi in zip(x, y))
    denom_x = sum((xi - media_x) ** 2 for xi, yi in zip(x, y))
    denom_y = sum((yi - media_y) ** 2 for xi, yi in zip(x, y))

    denominador = math.sqrt(denom_x * denom_y)
    if denominador == 0:
        return 0.0

    return numerador / denominador


def _imprimir_tabla(resultados: list[dict]) -> None:
    """Imprime una tabla de resultados por ensayo en la consola."""
    print(f"\n{'#':>3}  {'ID Ensayo':10}  {'Real':>6}  {'Tot. Err':>9}  {'Gramat.':>8}  {'Léxicos':>8}  {'Palabras':>9}  {'Tiempo':>7}  Estado")
    print(SEP_SIMPLE)

    for r in resultados:
        ensayo_id_corto = str(r["ensayo_id"])[:8]
        real_str = f"{r['overall_real']:.1f}" if r["overall_real"] != "" else "-"
        total_str = str(r["total_errores"]) if r["total_errores"] != "" else "-"
        gram_str = str(r["errores_gramaticales"]) if r["errores_gramaticales"] != "" else "-"
        lex_str = str(r["errores_lexicos"]) if r["errores_lexicos"] != "" else "-"
        pal_str = str(r["total_palabras"]) if r["total_palabras"] != "" else "-"
        t_str = f"{r['tiempo_segundos']:.1f}s" if r["tiempo_segundos"] != "" else "-"

        print(
            f"{r['numero']:>3}  {ensayo_id_corto:10}  "
            f"{real_str:>6}  {total_str:>9}  {gram_str:>8}  {lex_str:>8}  "
            f"{pal_str:>9}  {t_str:>7}  {r['estado']}"
        )


def _imprimir_analisis_estadistico(resultados: list[dict]) -> None:
    """Calcula y muestra estadísticas descriptivas y correlaciones."""
    exitosos = [r for r in resultados if r["estado"] == "OK"]
    if len(exitosos) < 3:
        print("\n  No hay suficientes evaluaciones exitosas para calcular la correlación.")
        return

    overalls = [float(r["overall_real"]) for r in exitosos]
    totales_err = [float(r["total_errores"]) for r in exitosos]
    gramat_err = [float(r["errores_gramaticales"]) for r in exitosos]
    lexicos_err = [float(r["errores_lexicos"]) for r in exitosos]

    tasas_err = [float(r["tasa_errores_100_palabras"]) for r in exitosos]

    # Correlaciones simples (Pearson r)
    r_total = calcular_correlacion_pearson(overalls, totales_err)
    r_gram = calcular_correlacion_pearson(overalls, gramat_err)
    r_lex = calcular_correlacion_pearson(overalls, lexicos_err)
    r_tasa = calcular_correlacion_pearson(overalls, tasas_err)

    n = len(exitosos)
    media_overall = sum(overalls) / n
    media_total_err = sum(totales_err) / n
    media_gram_err = sum(gramat_err) / n
    media_lex_err = sum(lexicos_err) / n
    media_tasa = sum(tasas_err) / n

    print("\n" + SEP_DOBLE)
    print("  ANALISIS ESTADISTICO Y CORRELACION (Ground Truth vs Errores)")
    print(SEP_DOBLE)
    print(f"  Muestra analizada                : {n} ensayos exitosos")
    print(f"  Promedio Overall Real (IELTS)   : {media_overall:.2f} pts (Min: {min(overalls):.1f}, Max: {max(overalls):.1f})")
    print(f"  Promedio Total Errores          : {media_total_err:.1f} errores/ensayo")
    print(f"  Promedio Errores Gramaticales   : {media_gram_err:.1f} errores/ensayo")
    print(f"  Promedio Errores Lexicos        : {media_lex_err:.1f} errores/ensayo")
    print(f"  Promedio Tasa Errores/100 pal.  : {media_tasa:.2f} errores cada 100 palabras")

    print("\n  Coeficientes de Correlacion Lineal (Pearson r):")
    print(f"  -------------------------------------------------------------")
    print(f"  * Overall Real vs TOTAL Errores       : r = {r_total:+.4f} (R2 = {r_total**2:.4f})")
    print(f"  * Overall Real vs Errores Gramaticales: r = {r_gram:+.4f} (R2 = {r_gram**2:.4f})")
    print(f"  * Overall Real vs Errores Lexicos     : r = {r_lex:+.4f} (R2 = {r_lex**2:.4f})")
    print(f"  * Overall Real vs Tasa (Err/100 pal.) : r = {r_tasa:+.4f} (R2 = {r_tasa**2:.4f})")

    print("\n  Interpretacion academica:")
    if r_total < 0:
        print(f"  [OK] Correlacion NEGATIVA confirmada con Total Errores (r = {r_total:+.4f}):")
        print("       A mayor cantidad de errores totales, menor nota asignada por los evaluadores.")
    else:
        print(f"  [INFO] Correlacion con Total Errores absolutos: r = {r_total:+.4f}")
        print("         (Nota: los ensayos de mayor longitud pueden acumular mas errores brutos).")

    if r_tasa < 0:
        print(f"  [OK] Correlacion NEGATIVA confirmada con Densidad de Errores (r = {r_tasa:+.4f}):")
        print("       Al normalizar por longitud, a mayor densidad de errores por cada 100 palabras,")
        print("       menor es la calificacion del ensayo.")
    print(SEP_DOBLE)


def main() -> None:
    _banner(f"ANÁLISIS DE ERRORES EN DATASET DE REFERENCIA  |  Muestra: {MUESTRA_N}  |  Semilla: {SEMILLA}")

    # 1. Obtener ensayos de DatasetReferencia de forma reproducible
    todos = list(DatasetReferencia.objects.order_by("id").values("id", "essay", "overall"))
    total_db = len(todos)
    if total_db < MUESTRA_N:
        print(f"  ERROR: Solo hay {total_db} ensayos en DatasetReferencia. Se requieren {MUESTRA_N}.")
        sys.exit(1)

    random.seed(SEMILLA)
    muestra = random.sample(todos, MUESTRA_N)

    print(f"  Total ensayos en BD : {total_db}")
    print(f"  Muestra a procesar  : {MUESTRA_N} ensayos")
    print(f"  Archivo de salida   : {CSV_SALIDA}\n")

    # 2. Inicializar CSV
    archivo_csv = open(CSV_SALIDA, "w", newline="", encoding="utf-8-sig")
    writer = csv.DictWriter(archivo_csv, fieldnames=CSV_COLUMNAS)
    writer.writeheader()
    archivo_csv.flush()

    resultados: list[dict] = []
    t_global_inicio = time.time()

    try:
        for i, item in enumerate(muestra, start=1):
            ensayo_id = item["id"]
            texto = item["essay"] or ""
            overall_real = float(item["overall"])
            palabras = len(texto.split())

            print(f"[{i:>2}/{MUESTRA_N}] Analizando ensayo {str(ensayo_id)[:8]} ({palabras} palabras)... ", end="", flush=True)
            t_inicio = time.time()

            fila = {
                "numero": i,
                "ensayo_id": str(ensayo_id),
                "overall_real": overall_real,
                "total_errores": "",
                "errores_gramaticales": "",
                "errores_lexicos": "",
                "total_palabras": palabras,
                "tasa_errores_100_palabras": "",
                "tiempo_segundos": "",
                "estado": "ERROR",
            }

            try:
                res_errores = detectar_errores(texto)
                t_fin = time.time()
                duracion = round(t_fin - t_inicio, 2)

                tot = res_errores["total_errores"]
                gram = res_errores["errores_gramaticales"]
                lex = res_errores["errores_lexicos"]
                tasa = round((tot / palabras) * 100, 2) if palabras > 0 else 0.0

                fila.update({
                    "total_errores": tot,
                    "errores_gramaticales": gram,
                    "errores_lexicos": lex,
                    "tasa_errores_100_palabras": tasa,
                    "tiempo_segundos": duracion,
                    "estado": "OK",
                })

                print(f"Real={overall_real:.1f} | Tot={tot} (G:{gram}, L:{lex}) | {duracion}s")

            except GrammarServiceError as err:
                t_fin = time.time()
                duracion = round(t_fin - t_inicio, 2)
                fila["tiempo_segundos"] = duracion
                print(f"ERROR: {err}")

            except Exception as err:
                t_fin = time.time()
                duracion = round(t_fin - t_inicio, 2)
                fila["tiempo_segundos"] = duracion
                print(f"ERROR INESPERADO: {err}")

            # Guardar fila incrementalmente
            writer.writerow(fila)
            archivo_csv.flush()
            resultados.append(fila)

    finally:
        archivo_csv.close()

    tiempo_total = round(time.time() - t_global_inicio, 1)

    # 3. Presentar tabla resumen y análisis estadístico
    _banner("TABLA RESUMEN DE RESULTADOS")
    _imprimir_tabla(resultados)
    _imprimir_analisis_estadistico(resultados)

    print(f"\n  Tiempo total de procesamiento: {tiempo_total} segundos")
    print(f"  Resultados exportados en     : {CSV_SALIDA}\n")


if __name__ == "__main__":
    main()
