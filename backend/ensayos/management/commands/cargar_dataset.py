import csv
import io
import os
import re
import pandas as pd

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction

from ensayos.models import DatasetReferencia


class Command(BaseCommand):
    help = (
        "Carga y limpia el dataset IELTS Writing Scored Essays (rango completo 1.0 a 9.0) "
        "en el modelo DatasetReferencia para validación ground truth."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--csv-path",
            type=str,
            default=None,
            help="Ruta alternativa al archivo dataset.csv",
        )
        parser.add_argument(
            "--limpiar",
            action="store_true",
            help="Vacía los registros existentes en DatasetReferencia antes de cargar.",
        )
        parser.add_argument(
            "--no-input",
            action="store_true",
            help="Ejecuta sin pedir confirmación interactiva para --limpiar.",
        )

    def handle(self, *args, **options):
        # 1. Resolver ruta del archivo CSV
        csv_path = options.get("csv_path")
        if not csv_path:
            # Buscar en ubicaciones habituales según BASE_DIR
            posibles_rutas = [
                os.path.join(settings.BASE_DIR, "data", "ielts_essays", "dataset.csv"),
                os.path.join(settings.BASE_DIR, "backend", "data", "ielts_essays", "dataset.csv"),
                os.path.abspath("backend/data/ielts_essays/dataset.csv"),
                os.path.abspath("data/ielts_essays/dataset.csv"),
            ]
            for ruta in posibles_rutas:
                if os.path.isfile(ruta):
                    csv_path = ruta
                    break

        if not csv_path or not os.path.isfile(csv_path):
            self.stderr.write(
                self.style.ERROR(
                    f"Error: No se encontró el archivo CSV en la ruta esperada:\n"
                    f"  {csv_path or 'data/ielts_essays/dataset.csv'}\n"
                    f"Verifique la ubicación del archivo o use el argumento --csv-path <ruta>."
                )
            )
            return

        self.stdout.write(self.style.NOTICE(f"Leyendo dataset desde: {csv_path}"))

        # 2. Manejo de --limpiar con confirmación interactiva
        if options.get("limpiar"):
            total_existentes = DatasetReferencia.objects.count()
            if total_existentes > 0:
                if not options.get("no_input"):
                    mensaje_confirmacion = (
                        f"ADVERTENCIA: Se eliminarán los {total_existentes} registros actuales de DatasetReferencia.\n"
                        f"¿Está seguro de continuar? [s/N]: "
                    )
                    respuesta = input(mensaje_confirmacion).strip().lower()
                    if respuesta not in ["s", "si", "y", "yes"]:
                        self.stdout.write(
                            self.style.WARNING("Operación de limpieza cancelada por el usuario. Abortando carga.")
                        )
                        return

                DatasetReferencia.objects.all().delete()
                self.stdout.write(
                    self.style.SUCCESS(f"Se eliminaron {total_existentes} registros previos de DatasetReferencia.")
                )
            else:
                self.stdout.write("La tabla DatasetReferencia ya se encuentra vacía.")

        # 3. Lectura y reconstrucción del CSV con pandas
        try:
            with open(csv_path, "r", encoding="utf-8", errors="replace") as f:
                raw_lines = f.readlines()

            if not raw_lines:
                self.stderr.write(self.style.ERROR("Error: El archivo CSV está vacío."))
                return

            # Expresión para identificar el cierre de cada registro con su puntuación Overall
            end_score_re = re.compile(r",+([1-9](?:\.[0-9])?)\"?;+[\r\n]*$")

            records = []
            current_lines = []

            for line in raw_lines[1:]:  # Omitir cabecera
                current_lines.append(line)
                m = end_score_re.search(line)
                if m:
                    score = float(m.group(1))
                    records.append((score, "".join(current_lines)))
                    current_lines = []

            rows_list = []
            for score, block in records:
                # Normalizar terminadores ;;;
                clean_block = re.sub(r";+[\r\n]+", "\n", block).strip()

                # Si la fila completa vino envuelta en comillas externas
                if clean_block.startswith('"') and clean_block.endswith('"'):
                    inner = clean_block[1:-1].replace('""', '"')
                    clean_block = inner

                r = csv.reader(io.StringIO(clean_block))
                row_parts = list(r)

                if len(row_parts) == 1:
                    row = row_parts[0]
                    q = row[1].strip() if len(row) > 1 else ""
                    e = row[2].strip() if len(row) > 2 else ""
                    overall_val = score
                    if len(row) > 8 and row[8].strip():
                        try:
                            overall_val = float(row[8].strip())
                        except ValueError:
                            overall_val = score
                    rows_list.append({"question": q, "essay": e, "overall": overall_val})
                elif len(row_parts) > 1:
                    q = row_parts[0][1].strip() if len(row_parts[0]) > 1 else ""
                    essay_pieces = [row_parts[0][2].strip()] if len(row_parts[0]) > 2 else []
                    for mid in row_parts[1:-1]:
                        essay_pieces.append(" ".join(mid).strip())
                    last = row_parts[-1]
                    if len(last) > 0 and last[0].strip():
                        essay_pieces.append(last[0].strip())
                    essay = "\n\n".join(filter(None, essay_pieces))
                    rows_list.append({"question": q, "essay": essay, "overall": score})

            # Construir DataFrame de pandas
            df = pd.DataFrame(rows_list)
            if df.empty:
                self.stderr.write(self.style.ERROR("Error: No se pudieron extraer filas válidas del archivo CSV."))
                return

        except Exception as exc:
            self.stderr.write(
                self.style.ERROR(f"Error al procesar el archivo CSV con pandas: {str(exc)}")
            )
            return

        # 4. Filtrar filas donde Overall esté en el rango disponible (1.0 a 9.0)
        total_crudos = len(df)
        df_rango = df[(df["overall"] >= 1.0) & (df["overall"] <= 9.0)].copy()

        # 5. Limpieza:
        # a) Eliminar filas con Essay vacío o menor a 50 palabras
        df_rango["word_count"] = df_rango["essay"].apply(
            lambda x: len(str(x).split()) if pd.notna(x) and str(x).strip() else 0
        )
        df_clean = df_rango[df_rango["word_count"] >= 50].copy()

        # b) Eliminar duplicados por columna Essay
        df_final = df_clean.drop_duplicates(subset=["essay"]).copy()

        total_final = len(df_final)
        if total_final == 0:
            self.stdout.write(self.style.WARNING("No se encontraron ensayos que cumplan los criterios de filtrado."))
            return

        # 6. Guardar registros en DatasetReferencia
        self.stdout.write(f"Guardando {total_final} registros en el modelo DatasetReferencia...")

        objetos = [
            DatasetReferencia(
                question=row["question"],
                essay=row["essay"],
                overall=row["overall"],
            )
            for _, row in df_final.iterrows()
        ]

        with transaction.atomic():
            DatasetReferencia.objects.bulk_create(objetos, batch_size=500)

        # 7. Resumen estadístico
        promedio_overall = df_final["overall"].mean()
        min_overall = df_final["overall"].min()
        max_overall = df_final["overall"].max()
        promedio_palabras = df_final["word_count"].mean()

        self.stdout.write(self.style.SUCCESS("\n" + "=" * 55))
        self.stdout.write(self.style.SUCCESS("    RESUMEN DE CARGA DE DATASET REFERENCIA (1.0 - 9.0)   "))
        self.stdout.write(self.style.SUCCESS("=" * 55))
        self.stdout.write(f"- Total filas en CSV original:   {total_crudos}")
        self.stdout.write(f"- Total ensayos cargados:        {total_final}")
        self.stdout.write(f"- Promedio Overall:             {promedio_overall:.2f}")
        self.stdout.write(f"- Rango Overall:                [{min_overall:.1f} - {max_overall:.1f}]")
        self.stdout.write(f"- Longitud promedio de Essay:   {promedio_palabras:.1f} palabras")
        self.stdout.write(self.style.SUCCESS("=" * 55 + "\n"))

