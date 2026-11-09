"""
backend/usuarios/management/commands/cargar_estudiantes_csv.py
==============================================================
Comando de carga masiva de cuentas de estudiantes desde un archivo CSV para el piloto CETI B2.

REGLAS DE SEGURIDAD Y PRIVACIDAD:
1. El CSV de entrada solo requiere:
   - `codigo` (ej. EST-001)
   - `paralelo` (nombre o UUID del paralelo; o vía argumento `--paralelo`)
   - `email` / `correo` (opcional: si no se incluye, se genera `<codigo>@estudiante.ceti.edu`)
   - NO utiliza ni almacena C.I. (`ci = None`).
2. Genera contraseñas temporales criptográficamente aleatorias (`Coach-XXXXXXXX`) y
   almacena ÚNICAMENTE su hash PBKDF2-SHA256 con marca de cambio obligatorio
   (`set_temporary_password` -> `debe_cambiar_password = True`).
3. El CSV de salida con las credenciales temporales se guarda FUERA del repositorio
   y FUERA de OneDrive (por defecto en `C:\\ceti_respaldos\\credenciales_estudiantes_<timestamp>.csv`).
4. NUNCA imprime contraseñas en consola (`stdout`/`stderr`) ni en logs.
5. Soporta `--dry-run` para validar el archivo y simular la carga sin modificar la BD ni crear el CSV de salida.
"""

import csv
import re
import secrets
from datetime import datetime
from pathlib import Path
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import connection, transaction
from usuarios.models import Usuario, Rol
from ensayos.models import Paralelo, CodigoAnonimoEstudiante


ALFABETO_PASSWORD = "23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ"
CARPETA_SALIDA_SEGURA_DEFAULT = Path(r"C:\ceti_respaldos")


def generar_password_temporal_segura(longitud: int = 8) -> str:
    """Genera una contraseña temporal aleatoria criptográfica (ej. Coach-8k3m9p2x)."""
    sufijo = "".join(secrets.choice(ALFABETO_PASSWORD) for _ in range(longitud))
    return f"Coach-{sufijo}"


def validar_ruta_salida_segura(ruta_salida: Path) -> Path:
    """
    Verifica que el archivo CSV de salida NO esté dentro del repositorio ni en OneDrive.
    Lanza CommandError si la ruta viola la política de seguridad.
    """
    ruta_abs = ruta_salida.resolve()
    repo_root = Path(settings.BASE_DIR).resolve().parent

    # 1. Prohibir guardar dentro del repositorio
    try:
        ruta_abs.relative_to(repo_root)
        raise CommandError(
            f"SEGURIDAD: La ruta de salida '{ruta_abs}' está dentro del repositorio ('{repo_root}'). "
            "Use una carpeta local fuera del repo y de OneDrive (ej. C:\\ceti_respaldos)."
        )
    except ValueError:
        pass

    # 2. Prohibir guardar dentro de cualquier carpeta sincronizada con OneDrive
    partes_lower = [p.lower() for p in ruta_abs.parts]
    if any("onedrive" in p for p in partes_lower):
        raise CommandError(
            f"SEGURIDAD: La ruta de salida '{ruta_abs}' se encuentra dentro de OneDrive. "
            "Las credenciales temporales nunca deben guardarse en carpetas sincronizadas en la nube. "
            "Use C:\\ceti_respaldos."
        )

    return ruta_abs


def normalizar_codigo_para_email(codigo: str) -> str:
    limpio = re.sub(r"[^a-zA-Z0-9._-]", "", codigo.strip()).lower()
    return limpio or "estudiante"


class Command(BaseCommand):
    help = (
        "Carga cuentas de estudiantes desde un CSV (codigo, paralelo[, email]) con "
        "contraseñas temporales aleatorias hasheadas y cambio obligatorio en el primer inicio de sesión."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--csv",
            dest="csv_path",
            type=str,
            required=True,
            help="Ruta al archivo CSV de entrada (columnas: codigo, paralelo y opcionalmente email/nombre/apellido).",
        )
        parser.add_argument(
            "--paralelo",
            dest="paralelo_default",
            type=str,
            default=None,
            help="Nombre o UUID del paralelo por defecto si el CSV no incluye columna 'paralelo'.",
        )
        parser.add_argument(
            "--output",
            dest="output_path",
            type=str,
            default=None,
            help="Ruta del CSV de salida con credenciales (por defecto: C:\\ceti_respaldos\\credenciales_estudiantes_<timestamp>.csv).",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            default=False,
            help="Valida el CSV y simula la creación/actualización sin modificar la base de datos ni escribir el CSV de salida.",
        )

    def _resolver_paralelo(self, valor_paralelo: str, cache_paralelos: dict) -> Paralelo:
        clave = valor_paralelo.strip()
        if not clave:
            raise CommandError("Se encontró una fila sin paralelo especificado.")
        if clave in cache_paralelos:
            return cache_paralelos[clave]

        paralelo = Paralelo.objects.filter(nombre__iexact=clave).first()
        if not paralelo:
            try:
                paralelo = Paralelo.objects.filter(id=clave).first()
            except Exception:
                paralelo = None

        if not paralelo:
            disponibles = list(Paralelo.objects.values_list("nombre", flat=True))
            raise CommandError(
                f"No existe el paralelo '{clave}'. Paralelos disponibles: {disponibles}"
            )

        cache_paralelos[clave] = paralelo
        return paralelo

    def handle(self, *args, **options):
        csv_path = Path(options["csv_path"]).expanduser()
        paralelo_default = options.get("paralelo_default")
        dry_run = bool(options.get("dry_run"))

        if not csv_path.is_file():
            raise CommandError(f"No se encontró el archivo CSV de entrada: {csv_path}")

        # Validar ruta de salida ANTES de procesar
        if options.get("output_path"):
            ruta_salida = Path(options["output_path"]).expanduser()
        else:
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            ruta_salida = CARPETA_SALIDA_SEGURA_DEFAULT / f"credenciales_estudiantes_{timestamp}.csv"

        ruta_salida = validar_ruta_salida_segura(ruta_salida)

        # Leer CSV de entrada (soporta UTF-8 con o sin BOM y delimitador ',' o ';')
        with open(csv_path, mode="r", encoding="utf-8-sig", newline="") as f:
            muestra = f.read(4096)
            f.seek(0)
            delimiter = ";" if muestra.count(";") > muestra.count(",") else ","
            reader = csv.DictReader(f, delimiter=delimiter)
            if not reader.fieldnames:
                raise CommandError("El archivo CSV de entrada está vacío o no tiene encabezados.")

            filas_crudas = list(reader)

        if not filas_crudas:
            raise CommandError("El archivo CSV no contiene filas de estudiantes.")

        registros_validados = []
        codigos_vistos = set()
        emails_vistos = set()
        cache_paralelos = {}

        for idx, row in enumerate(filas_crudas, start=2):
            row_norm = {(k or "").strip().lower(): (v or "").strip() for k, v in row.items()}

            # Prohibir explícitamente que el CSV traiga columna CI con datos
            if "ci" in row_norm and row_norm["ci"]:
                raise CommandError(
                    f"Fila {idx}: El CSV de entrada contiene un valor en la columna 'ci'. "
                    "Por privacidad del piloto, el CSV solo debe incluir código, paralelo y correo (si es imprescindible)."
                )

            codigo = (
                row_norm.get("codigo")
                or row_norm.get("codigo_estudiante")
                or row_norm.get("id_estudiante")
                or ""
            ).strip()
            if not codigo:
                raise CommandError(f"Fila {idx}: Falta el campo obligatorio 'codigo'.")

            codigo_upper = codigo.upper()
            if codigo_upper in codigos_vistos:
                raise CommandError(f"Fila {idx}: Código duplicado en el mismo CSV ('{codigo}').")
            codigos_vistos.add(codigo_upper)

            valor_paralelo = row_norm.get("paralelo") or row_norm.get("grupo") or paralelo_default or ""
            paralelo = self._resolver_paralelo(valor_paralelo, cache_paralelos)

            email = (row_norm.get("email") or row_norm.get("correo") or "").strip().lower()
            if not email:
                email = f"{normalizar_codigo_para_email(codigo)}@estudiante.ceti.edu"
            elif "@" not in email:
                raise CommandError(f"Fila {idx}: El correo '{email}' no es válido.")

            if email in emails_vistos:
                raise CommandError(f"Fila {idx}: Correo duplicado en el mismo CSV ('{email}').")
            emails_vistos.add(email)

            nombre = (row_norm.get("nombre") or "Estudiante").strip()
            apellido = (row_norm.get("apellido") or codigo_upper).strip()

            # Verificar que el email no pertenezca a un DOCENTE o ADMINISTRADOR
            existente_email = Usuario.objects.filter(email__iexact=email).select_related("rol").first()
            if existente_email and existente_email.rol and existente_email.rol.nombre in ("DOCENTE", "ADMINISTRADOR"):
                raise CommandError(
                    f"Fila {idx}: El correo '{email}' pertenece a una cuenta {existente_email.rol.nombre}."
                )

            registros_validados.append({
                "fila": idx,
                "codigo": codigo_upper,
                "paralelo": paralelo,
                "email": email,
                "nombre": nombre,
                "apellido": apellido,
            })

        if dry_run:
            creados_sim = 0
            actualizados_sim = 0
            for item in registros_validados:
                cod_obj = CodigoAnonimoEstudiante.objects.filter(codigo__iexact=item["codigo"]).first()
                existe = bool(cod_obj or Usuario.objects.filter(email__iexact=item["email"]).exists())
                if existe:
                    actualizados_sim += 1
                else:
                    creados_sim += 1

            self.stdout.write(self.style.SUCCESS("=" * 72))
            self.stdout.write(self.style.SUCCESS("[DRY-RUN] Validación de CSV completada sin errores (0 cambios en BD)"))
            self.stdout.write(f"  - Filas validadas        : {len(registros_validados)}")
            self.stdout.write(f"  - Nuevos a crear         : {creados_sim}")
            self.stdout.write(f"  - Existentes a actualizar: {actualizados_sim}")
            self.stdout.write(f"  - Paralelos destino      : {sorted({r['paralelo'].nombre for r in registros_validados})}")
            self.stdout.write(f"  - Ruta de salida prevista: {ruta_salida} (no escrita en dry-run)")
            self.stdout.write(self.style.SUCCESS("=" * 72))
            return

        # Ejecución real en transacción atómica
        rol_estudiante, _ = Rol.objects.get_or_create(nombre="ESTUDIANTE")
        filas_salida = []
        creados = 0
        actualizados = 0

        with transaction.atomic():
            for item in registros_validados:
                temp_password = generar_password_temporal_segura()
                cod_obj = (
                    CodigoAnonimoEstudiante.objects
                    .filter(codigo__iexact=item["codigo"])
                    .select_related("estudiante")
                    .first()
                )
                estudiante = cod_obj.estudiante if cod_obj else Usuario.objects.filter(email__iexact=item["email"]).first()

                if estudiante:
                    estudiante.nombre = item["nombre"]
                    estudiante.apellido = item["apellido"]
                    estudiante.email = item["email"]
                    estudiante.ci = None
                    estudiante.rol = rol_estudiante
                    estudiante.activo = True
                    estudiante.set_temporary_password(temp_password)
                    estudiante.save()
                    actualizados += 1
                else:
                    estudiante = Usuario(
                        nombre=item["nombre"],
                        apellido=item["apellido"],
                        email=item["email"],
                        ci=None,
                        rol=rol_estudiante,
                        activo=True,
                    )
                    estudiante.set_temporary_password(temp_password)
                    estudiante.save()
                    creados += 1

                # Vincular o actualizar código del estudiante
                CodigoAnonimoEstudiante.objects.update_or_create(
                    estudiante=estudiante,
                    defaults={"codigo": item["codigo"]},
                )

                # Matricular en estudiantes_paralelos
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        INSERT INTO estudiantes_paralelos (estudiante_id, paralelo_id, fecha_inscripcion)
                        VALUES (%s, %s, CURRENT_TIMESTAMP)
                        ON CONFLICT (estudiante_id, paralelo_id) DO NOTHING;
                        """,
                        [str(estudiante.id), str(item["paralelo"].id)],
                    )

                filas_salida.append({
                    "codigo": item["codigo"],
                    "usuario_login": item["codigo"],
                    "email": estudiante.email,
                    "paralelo": item["paralelo"].nombre,
                    "password_temporal": temp_password,
                    "cambio_obligatorio": "SI",
                })

        # Escribir CSV de credenciales fuera del repo y de OneDrive (sin imprimir claves en consola)
        ruta_salida.parent.mkdir(parents=True, exist_ok=True)
        with open(ruta_salida, mode="w", encoding="utf-8-sig", newline="") as f_out:
            writer = csv.DictWriter(
                f_out,
                fieldnames=["codigo", "usuario_login", "email", "paralelo", "password_temporal", "cambio_obligatorio"],
            )
            writer.writeheader()
            writer.writerows(filas_salida)

        self.stdout.write(self.style.SUCCESS("=" * 72))
        self.stdout.write(self.style.SUCCESS("[CARGA COMPLETADA] Cuentas de estudiantes procesadas exitosamente"))
        self.stdout.write(f"  - Total procesados       : {len(filas_salida)}")
        self.stdout.write(f"  - Creados                : {creados}")
        self.stdout.write(f"  - Actualizados           : {actualizados}")
        self.stdout.write(f"  - Cambio de clave forzoso: ACTIVO (debe_cambiar_password=True)")
        self.stdout.write(f"  - Archivo de credenciales: {ruta_salida}")
        self.stdout.write(self.style.WARNING("  * Las contraseñas temporales NO se muestran en pantalla por seguridad."))
        self.stdout.write(self.style.SUCCESS("=" * 72))

