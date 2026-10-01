"""
backend/validar_correlacion_amplia.py
=====================================
ESTUDIO EXPLORATORIO EXTERNO:
Este script realiza una validación econométrica/estadística independiente
utilizando el dataset completo de IELTS (1,435 ensayos) en un espectro amplio
de competencia (B1 a C1, puntuaciones 4.0 a 8.5), sin alterar la tabla ni el
dataset de producción calibrado para B2 (5.5 - 6.5).

Objetivo de tesis:
  Demostrar que a nivel global en la escala IELTS, una mayor tasa relativa
  de errores gramaticales/léxicos (densidad de error por 100 palabras) se
  correlaciona inversamente (negativamente) con la calificación general (Overall).

Salidas generadas:
  - backend/validacion_correlacion_amplia.csv (Datos tabulares con métricas)
  - backend/grafico_correlacion_amplia.png    (Gráfico de dispersión con línea de tendencia para la tesis)

Uso:
    .\\venv\\Scripts\\python.exe validar_correlacion_amplia.py
"""

import csv
import io
import math
import os
import re
import sys
import time

import django
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy.stats import pearsonr

# ──────────────────────────────────────────────────────────────────────────────
# Configuración del entorno Django
# ──────────────────────────────────────────────────────────────────────────────
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from evaluaciones.grammar_service import GrammarServiceError, detectar_errores  # noqa: E402

# ──────────────────────────────────────────────────────────────────────────────
# Parámetros y constantes
# ──────────────────────────────────────────────────────────────────────────────
MUESTRA_N = 50
SEMILLA = 42
RANGO_MIN = 4.0
RANGO_MAX = 8.5
MIN_PALABRAS = 50

BASE_DIR = os.path.dirname(__file__)
DATASET_CSV = os.path.join(BASE_DIR, "data", "ielts_essays", "dataset.csv")
CSV_SALIDA = os.path.join(BASE_DIR, "validacion_correlacion_amplia.csv")
GRAFICO_SALIDA = os.path.join(BASE_DIR, "grafico_correlacion_amplia.png")

CSV_COLUMNAS = [
    "numero",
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


def cargar_dataset_crudo(ruta_csv: str) -> pd.DataFrame:
    """
    Lee y procesa el archivo CSV crudo de IELTS respetando los registros
    multilínea y la puntuación de cierre delimitada por punto y coma.
    """
    if not os.path.exists(ruta_csv):
        raise FileNotFoundError(f"No se encontró el archivo de dataset en: {ruta_csv}")

    with open(ruta_csv, mode="r", encoding="utf-8", errors="replace") as f:
        raw_lines = f.readlines()

    if not raw_lines:
        raise ValueError("El archivo CSV está vacío.")

    end_score_re = re.compile(r",+([1-9](?:\.[0-9])?)\"?;+[\r\n]*$")

    records = []
    current_lines = []

    for line in raw_lines[1:]:
        current_lines.append(line)
        m = end_score_re.search(line)
        if m:
            score = float(m.group(1))
            records.append((score, "".join(current_lines)))
            current_lines = []

    rows_list = []
    for score, block in records:
        clean_block = re.sub(r";+[\r\n]+", "\n", block).strip()
        if clean_block.startswith('"') and clean_block.endswith('"'):
            clean_block = clean_block[1:-1].replace('""', '"')

        r = csv.reader(io.StringIO(clean_block))
        row_parts = list(r)

        if len(row_parts) == 1:
            row = row_parts[0]
            e = row[2].strip() if len(row) > 2 else ""
            overall_val = score
            if len(row) > 8 and row[8].strip():
                try:
                    overall_val = float(row[8].strip())
                except ValueError:
                    overall_val = score
            rows_list.append({"essay": e, "overall": overall_val})

        elif len(row_parts) > 1:
            essay_pieces = [row_parts[0][2].strip()] if len(row_parts[0]) > 2 else []
            for mid in row_parts[1:-1]:
                essay_pieces.append(" ".join(mid).strip())
            last = row_parts[-1]
            if len(last) > 0 and last[0].strip():
                essay_pieces.append(last[0].strip())
            essay = "\n\n".join(filter(None, essay_pieces))
            rows_list.append({"essay": essay, "overall": score})

    df = pd.DataFrame(rows_list)
    return df


def calcular_pearson(x: list[float], y: list[float]) -> float:
    """Calcula el coeficiente de correlación lineal r de Pearson."""
    n = len(x)
    if n < 2 or len(y) != n:
        return 0.0

    mx = sum(x) / n
    my = sum(y) / n

    num = sum((xi - mx) * (yi - my) for xi, yi in zip(x, y))
    dx = sum((xi - mx) ** 2 for xi in x)
    dy = sum((yi - my) ** 2 for yi in y)
    den = math.sqrt(dx * dy)
    return num / den if den != 0 else 0.0


def generar_grafico_dispersion(
    overalls: list[float],
    tasas: list[float],
    r_corr: float,
    p_val: float,
    ruta_guardado: str,
) -> None:
    """
    Genera un gráfico de dispersión con línea de tendencia lineal,
    diseñado para ser adjuntado como figura/evidencia en la tesis.
    """
    x = np.array(overalls)
    y = np.array(tasas)

    # Ajuste de regresión lineal (m * x + b)
    m, b = np.polyfit(x, y, deg=1)
    r2 = r_corr ** 2

    plt.figure(figsize=(9, 6), dpi=300)
    plt.style.use("seaborn-v0_8-whitegrid" if "seaborn-v0_8-whitegrid" in plt.style.available else "default")

    # Puntos de dispersión
    plt.scatter(
        x,
        y,
        color="#1f77b4",
        edgecolor="#0d3b66",
        s=65,
        alpha=0.8,
        label=f"Muestra de ensayos (N={len(x)})",
        zorder=3,
    )

    # Línea de tendencia
    x_vals = np.linspace(min(x) - 0.2, max(x) + 0.2, 100)
    y_vals = m * x_vals + b
    plt.plot(
        x_vals,
        y_vals,
        color="#d62728",
        linestyle="--",
        linewidth=2,
        label=f"Tendencia lineal (y = {m:.2f}x + {b:.2f})",
        zorder=4,
    )

    plt.title(
        "Correlación entre Calificación IELTS y Densidad de Errores (LanguageTool)\n"
        "Estudio exploratorio en rango amplio (Bandas 4.0 - 8.5)",
        fontsize=13,
        pad=15,
        fontweight="bold",
    )
    plt.xlabel("Calificación Real del Ensayo (Overall IELTS Ground Truth)", fontsize=11, labelpad=10)
    plt.ylabel("Tasa de Errores por cada 100 palabras (Densidad de Error)", fontsize=11, labelpad=10)

    # Caja con métricas estadísticas
    significancia_str = "(p < 0.05, significativo)" if p_val < 0.05 else "(p >= 0.05)"
    texto_stats = (
        f"Correlación Pearson (r): {r_corr:+.4f}\n"
        f"Valor p (p-value): {p_val:.4f} {significancia_str}\n"
        f"Coeficiente R²: {r2:.4f}\n"
        f"Pendiente (m): {m:.2f} err/banda\n"
        f"Muestra: {len(x)} ensayos (B1 - C1)"
    )
    plt.text(
        0.04,
        0.94,
        texto_stats,
        transform=plt.gca().transAxes,
        fontsize=10,
        verticalalignment="top",
        bbox=dict(boxstyle="round,pad=0.6", facecolor="#f8f9fa", edgecolor="#ced4da", alpha=0.9),
    )

    plt.grid(True, linestyle=":", alpha=0.6)
    plt.legend(loc="upper right", frameon=True)
    plt.tight_layout()

    plt.savefig(ruta_guardado, dpi=300)
    plt.close()


def main() -> None:
    _banner("ESTUDIO EXPLORATORIO: VALIDACIÓN DE CORRELACIÓN EN RANGO AMPLIO (B1 a C1)")
    print("  AVISO METODOLÓGICO:")
    print("  Este script opera sobre el dataset original de IELTS (1,435 ensayos)")
    print("  en un rango amplio de 4.0 a 8.5. Es una investigación exploratoria")
    print("  separada de la base de producción calibrada para B2.\n")

    t_inicio_total = time.time()

    # 1. Cargar y filtrar dataset con pandas
    print("1. Cargando y parseando dataset crudo con pandas...")
    df_raw = cargar_dataset_crudo(DATASET_CSV)
    print(f"   Total registros extraídos del CSV: {len(df_raw)}")

    # Filtro amplio de Overall (4.0 a 8.5)
    df_amplio = df_raw[(df_raw["overall"] >= RANGO_MIN) & (df_raw["overall"] <= RANGO_MAX)].copy()
    print(f"   Registros con Overall entre {RANGO_MIN} y {RANGO_MAX}: {len(df_amplio)}")

    # Filtro de longitud y duplicados
    df_amplio["word_count"] = df_amplio["essay"].apply(
        lambda x: len(str(x).split()) if pd.notna(x) and str(x).strip() else 0
    )
    df_filtrado = df_amplio[df_amplio["word_count"] >= MIN_PALABRAS].copy()
    df_filtrado = df_filtrado.drop_duplicates(subset=["essay"]).copy()
    print(f"   Registros válidos (>= {MIN_PALABRAS} palabras, sin duplicados): {len(df_filtrado)}")

    if len(df_filtrado) < MUESTRA_N:
        print(f"   ERROR: No hay suficientes ensayos ({len(df_filtrado)}) para la muestra de {MUESTRA_N}.")
        sys.exit(1)

    # 2. Muestreo reproducible
    print(f"\n2. Extrayendo muestra aleatoria de {MUESTRA_N} ensayos (semilla={SEMILLA})...")
    muestra_df = df_filtrado.sample(n=MUESTRA_N, random_state=SEMILLA).copy()

    # Distribución de la muestra
    print("   Distribución de bandas en la muestra:")
    conteos_bandas = muestra_df["overall"].value_counts().sort_index()
    for banda, cant in conteos_bandas.items():
        print(f"     • Banda {banda:.1f}: {cant} ensayos")

    # 3. Inicializar CSV
    archivo_csv = open(CSV_SALIDA, "w", newline="", encoding="utf-8-sig")
    writer = csv.DictWriter(archivo_csv, fieldnames=CSV_COLUMNAS)
    writer.writeheader()
    archivo_csv.flush()

    # 4. Procesar ensayos con LanguageTool
    _banner(f"PROCESANDO {MUESTRA_N} ENSAYOS CON LANGUAGETOOL LOCAL (picky mode)")
    print("  Nota de rendimiento: Al ejecutarse en el servidor local de Java,")
    print("  cada ensayo toma ~0.2 a 0.4s. Todo el proceso tardará ~15-25 segundos.\n")

    resultados: list[dict] = []

    try:
        for idx, (_, row) in enumerate(muestra_df.iterrows(), start=1):
            texto = row["essay"]
            overall = float(row["overall"])
            palabras = int(row["word_count"])

            print(f"[{idx:>2}/{MUESTRA_N}] Banda {overall:.1f} ({palabras:>3} pal)... ", end="", flush=True)
            t_ensayo_ini = time.time()

            fila = {
                "numero": idx,
                "overall_real": overall,
                "total_errores": "",
                "errores_gramaticales": "",
                "errores_lexicos": "",
                "total_palabras": palabras,
                "tasa_errores_100_palabras": "",
                "tiempo_segundos": "",
                "estado": "ERROR",
            }

            try:
                analisis = detectar_errores(texto)
                t_ensayo_fin = time.time()
                duracion = round(t_ensayo_fin - t_ensayo_ini, 2)

                tot = analisis["total_errores"]
                gram = analisis["errores_gramaticales"]
                lex = analisis["errores_lexicos"]
                tasa = round((tot / palabras) * 100, 2) if palabras > 0 else 0.0

                fila.update({
                    "total_errores": tot,
                    "errores_gramaticales": gram,
                    "errores_lexicos": lex,
                    "tasa_errores_100_palabras": tasa,
                    "tiempo_segundos": duracion,
                    "estado": "OK",
                })

                print(f"Tot={tot:>2} (G:{gram:>2}, L:{lex:>2}) | Tasa={tasa:>5.2f}% | {duracion}s")

            except GrammarServiceError as err:
                duracion = round(time.time() - t_ensayo_ini, 2)
                fila["tiempo_segundos"] = duracion
                print(f"ERROR: {err}")

            except Exception as err:
                duracion = round(time.time() - t_ensayo_ini, 2)
                fila["tiempo_segundos"] = duracion
                print(f"ERROR INESPERADO: {err}")

            writer.writerow(fila)
            archivo_csv.flush()
            resultados.append(fila)

    finally:
        archivo_csv.close()

    # 5. Análisis estadístico y correlaciones con scipy.stats.pearsonr
    exitosos = [r for r in resultados if r["estado"] == "OK"]
    if len(exitosos) < 5:
        print("ERROR: No hubo suficientes resultados exitosos para correlación.")
        return

    overalls = [float(r["overall_real"]) for r in exitosos]
    totales_err = [float(r["total_errores"]) for r in exitosos]
    tasas_err = [float(r["tasa_errores_100_palabras"]) for r in exitosos]
    gramat_err = [float(r["errores_gramaticales"]) for r in exitosos]
    lexicos_err = [float(r["errores_lexicos"]) for r in exitosos]

    # Cálculo exacto de r y p-value mediante scipy.stats.pearsonr
    res_tasa = pearsonr(overalls, tasas_err)
    r_tasa, p_tasa = float(res_tasa[0]), float(res_tasa[1])

    res_gram = pearsonr(overalls, gramat_err)
    r_gram, p_gram = float(res_gram[0]), float(res_gram[1])

    res_lex = pearsonr(overalls, lexicos_err)
    r_lex, p_lex = float(res_lex[0]), float(res_lex[1])

    res_total = pearsonr(overalls, totales_err)
    r_total, p_total = float(res_total[0]), float(res_total[1])

    _banner("RESULTADOS ESTADÍSTICOS DEL ESTUDIO EN RANGO AMPLIO (N=50)")
    print(f"  Ensayos analizados con éxito  : {len(exitosos)} / {MUESTRA_N}")
    print(f"  Rango de calificaciones       : {min(overalls):.1f} a {max(overalls):.1f} Overall IELTS")
    print(f"  Promedio Overall de la muestra: {sum(overalls)/len(overalls):.2f}")
    print(f"  Promedio Densidad de Errores  : {sum(tasas_err)/len(tasas_err):.2f} errores / 100 palabras\n")

    print("  COEFICIENTES DE CORRELACIÓN DE PEARSON Y P-VALUES (scipy.stats.pearsonr):")
    print("  " + "-" * 75)
    sig_tasa = "ESTADÍSTICAMENTE SIGNIFICATIVO (p < 0.05)" if p_tasa < 0.05 else "NO SIGNIFICATIVO (p >= 0.05)"
    sig_gram = "ESTADÍSTICAMENTE SIGNIFICATIVO (p < 0.05)" if p_gram < 0.05 else "NO SIGNIFICATIVO (p >= 0.05)"
    sig_lex  = "ESTADÍSTICAMENTE SIGNIFICATIVO (p < 0.05)" if p_lex < 0.05 else "NO SIGNIFICATIVO (p >= 0.05)"
    sig_tot  = "ESTADÍSTICAMENTE SIGNIFICATIVO (p < 0.05)" if p_total < 0.05 else "NO SIGNIFICATIVO (p >= 0.05)"

    print(f"  • Overall Real vs TASA DE ERRORES / 100 PALABRAS:")
    print(f"      r = {r_tasa:+.4f} | R² = {r_tasa**2:.4f} | p-value = {p_tasa:.4f}  -> {sig_tasa}")
    print(f"  • Overall Real vs Errores Gramaticales:")
    print(f"      r = {r_gram:+.4f} | R² = {r_gram**2:.4f} | p-value = {p_gram:.4f}  -> {sig_gram}")
    print(f"  • Overall Real vs Errores Léxicos:")
    print(f"      r = {r_lex:+.4f} | R² = {r_lex**2:.4f} | p-value = {p_lex:.4f}  -> {sig_lex}")
    print(f"  • Overall Real vs Total de Errores Brutos:")
    print(f"      r = {r_total:+.4f} | R² = {r_total**2:.4f} | p-value = {p_total:.4f}  -> {sig_tot}\n")

    print("  INTERPRETACIÓN CIENTÍFICA PARA LA TESIS:")
    if r_tasa < 0 and p_tasa < 0.05:
        print(f"  [CONFIRMADO] Correlación NEGATIVA ESTADÍSTICAMENTE SIGNIFICATIVA (r = {r_tasa:+.4f}, p = {p_tasa:.4f}):")
        print("  Existe evidencia estadística suficiente (p < 0.05) para rechazar la hipótesis nula.")
        print("  A mayor densidad de errores por cada 100 palabras, menor es la calificación del ensayo.")
    elif r_tasa < 0:
        print(f"  [OBSERVADO] Correlación negativa (r = {r_tasa:+.4f}), con p-value = {p_tasa:.4f}.")
    else:
        print(f"  [RESULTADO] Correlación obtenida: r = {r_tasa:+.4f}, p = {p_tasa:.4f}")

    # 6. Generar gráfico PNG obligatorio con matplotlib
    print("\n6. Generando gráfico de dispersión con línea de tendencia (PNG 300 DPI)...")
    generar_grafico_dispersion(overalls, tasas_err, r_tasa, p_tasa, GRAFICO_SALIDA)
    print(f"   [OK] Gráfico guardado exitosamente en: {GRAFICO_SALIDA}")

    tiempo_total = round(time.time() - t_inicio_total, 1)
    print(f"\n  Tiempo total de ejecución: {tiempo_total} segundos")
    print(f"  Datos exportados en CSV  : {CSV_SALIDA}")
    print(SEP_DOBLE + "\n")


if __name__ == "__main__":
    main()
