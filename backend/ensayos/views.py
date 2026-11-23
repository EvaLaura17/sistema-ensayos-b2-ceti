import re
import secrets
import string
import unicodedata
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db import connection
from django.core.mail import send_mail
from django.conf import settings
from usuarios.permissions import (
    EsDocente,
    EsEstudiante,
    EsDocenteOEstudianteLectura,
    EsDocenteOEstudianteEntrega,
    EsPropietarioODocenteEnsayo,
    EsDocenteDeConsigna,
    EsDocenteDeParalelo,
)
from usuarios.models import Usuario, Rol
from .models import Consigna, Paralelo, Ensayo, ConsentimientoInformado
from .serializers import ConsignaSerializer, ParaleloSerializer, EnsayoSerializer
from .consentimiento_texto import (
    VERSION_DOCUMENTO_CONSENTIMIENTO,
    obtener_documento_consentimiento,
)


def tiene_consentimiento_vigente(user) -> bool:
    """Verifica si el estudiante tiene un consentimiento informado aceptado y sin retiro."""
    if not user or not user.is_authenticated:
        return False
    if getattr(user, "rol", None) and user.rol.nombre != "ESTUDIANTE":
        return True
    return ConsentimientoInformado.objects.filter(
        estudiante=user,
        aceptado=True,
        fecha_retiro__isnull=True,
    ).exists()


def generar_password_temporal():
    """
    Genera una contraseña temporal segura y legible, ej: Coach-9k4w2m
    """
    caracteres = "23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ"
    codigo = "".join(secrets.choice(caracteres) for _ in range(6))
    return f"Coach-{codigo}"

def generar_username_estudiante(nombre, ci):
    """
    Genera el usuario institucional:
    Primeras letras del nombre (en minúsculas sin acentos) + los 3 números del CI
    Ejemplo: Eva + CI 12345678 -> eva123
    """
    nombre_norm = unicodedata.normalize('NFKD', nombre.strip()).encode('ASCII', 'ignore').decode('utf-8').lower()
    partes = nombre_norm.split()
    prefijo = re.sub(r'[^a-z]', '', partes[0]) if partes else "est"
    
    ci_digitos = re.sub(r'[^0-9]', '', str(ci).strip())
    ci_tres = ci_digitos[:3] if len(ci_digitos) >= 3 else ci_digitos
    
    return f"{prefijo}{ci_tres}"




class ParaleloViewSet(viewsets.ModelViewSet):
    serializer_class = ParaleloSerializer
    permission_classes = [EsDocenteOEstudianteLectura, EsDocenteDeParalelo]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated or not user.rol:
            return Paralelo.objects.none()

        if user.rol.nombre == "ADMINISTRADOR":
            return Paralelo.objects.all().order_by('-creado_en')
        elif user.rol.nombre == "DOCENTE":
            return Paralelo.objects.filter(docente=user).order_by('-creado_en')
        elif user.rol.nombre == "ESTUDIANTE":
            with connection.cursor() as cursor:
                cursor.execute("SELECT paralelo_id FROM estudiantes_paralelos WHERE estudiante_id = %s;", [str(user.id)])
                paralelo_ids = [str(r[0]) for r in cursor.fetchall()]
            return Paralelo.objects.filter(id__in=paralelo_ids).order_by('-creado_en')
        return Paralelo.objects.none()

    def perform_create(self, serializer):
        user = self.request.user
        docente_id = self.request.data.get('docente_id')
        if user.rol.nombre == "ADMINISTRADOR" and docente_id:
            try:
                docente_obj = Usuario.objects.get(pk=docente_id, rol__nombre="DOCENTE")
                serializer.save(docente=docente_obj)
                return
            except Usuario.DoesNotExist:
                pass
        serializer.save(docente=user)

    def perform_update(self, serializer):
        docente_id = self.request.data.get('docente_id')
        if docente_id and self.request.user.rol.nombre == "ADMINISTRADOR":
            try:
                docente_obj = Usuario.objects.get(pk=docente_id, rol__nombre="DOCENTE")
                serializer.save(docente=docente_obj)
                return
            except Usuario.DoesNotExist:
                pass
        serializer.save()

    @action(detail=False, methods=['get'], url_path='analiticas-docente')
    def analiticas_docente(self, request):
        """
        Devuelve el consolidado analítico de todos los paralelos del docente autenticado (Actividad 20).
        """
        if not request.user.is_authenticated or not request.user.rol or request.user.rol.nombre not in ["DOCENTE", "ADMINISTRADOR"]:
            return Response({"detail": "No tiene permisos para ver las analíticas grupales."}, status=status.HTTP_403_FORBIDDEN)

        paralelo_id = request.query_params.get('paralelo_id')
        docente_id = str(request.user.id) if request.user.rol.nombre == "DOCENTE" else None
        from .analytics_service import obtener_analitica_grupal
        datos = obtener_analitica_grupal(paralelo_id=paralelo_id, docente_id=docente_id)
        return Response(datos, status=status.HTTP_200_OK)

    @action(detail=True, methods=['get'], url_path='analiticas')
    def analiticas_paralelo(self, request, pk=None):
        """
        Devuelve las analíticas de seguimiento grupal de un paralelo específico (Actividad 20).
        """
        if not request.user.is_authenticated or not request.user.rol or request.user.rol.nombre not in ["DOCENTE", "ADMINISTRADOR"]:
            return Response({"detail": "No tiene permisos para ver las analíticas grupales."}, status=status.HTTP_403_FORBIDDEN)

        paralelo = self.get_object()
        docente_id = str(request.user.id) if request.user.rol.nombre == "DOCENTE" else None
        from .analytics_service import obtener_analitica_grupal
        datos = obtener_analitica_grupal(paralelo_id=str(paralelo.id), docente_id=docente_id)
        return Response(datos, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='exportar-analiticas')
    def exportar_analiticas(self, request):
        """
        Exporta el reporte analítico consolidado o por paralelo.
        Soporta formato='xlsx' (Excel dinámico y colorido estructurado por columnas) o formato='csv' (tabular limpio).
        """
        if not request.user.is_authenticated or not request.user.rol or request.user.rol.nombre not in ["DOCENTE", "ADMINISTRADOR"]:
            return Response({"detail": "No tiene permisos para exportar analíticas grupales."}, status=status.HTTP_403_FORBIDDEN)

        paralelo_id = request.query_params.get('paralelo_id')
        formato = request.query_params.get('formato', 'xlsx').lower().strip()
        docente_id = str(request.user.id) if request.user.rol.nombre == "DOCENTE" else None

        from .analytics_service import (
            obtener_analitica_grupal,
            generar_excel_analiticas_grupal,
            generar_csv_analiticas_grupal
        )
        datos = obtener_analitica_grupal(paralelo_id=paralelo_id, docente_id=docente_id)
        from django.http import HttpResponse

        nombre_archivo_base = f"reporte_analiticas_{paralelo_id or 'consolidado'}"

        if formato == 'csv':
            csv_content = generar_csv_analiticas_grupal(datos)
            response = HttpResponse(csv_content, content_type='text/csv; charset=utf-8-sig')
            response['Content-Disposition'] = f'attachment; filename="{nombre_archivo_base}.csv"'
            return response

        excel_buf = generar_excel_analiticas_grupal(datos)
        response = HttpResponse(
            excel_buf.getvalue(),
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )
        response['Content-Disposition'] = f'attachment; filename="{nombre_archivo_base}.xlsx"'
        return response

    @action(detail=False, methods=['get'], url_path='reporte-avance-temporal')
    def reporte_avance_temporal(self, request):
        """
        Genera el informe de avance temporal de los estudiantes por paralelo en:
        semana (7 días), mes (30 días) o 3 meses (90 días).
        Soporta formatos: 'json' (para visualización dinámica), 'xlsx' (Excel colorido) o 'csv'.
        """
        if not request.user.is_authenticated or not request.user.rol or request.user.rol.nombre not in ["DOCENTE", "ADMINISTRADOR"]:
            return Response({"detail": "No tiene permisos para ver reportes de avance."}, status=status.HTTP_403_FORBIDDEN)

        paralelo_id = request.query_params.get('paralelo_id')
        periodo = request.query_params.get('periodo', 'mes')
        formato = request.query_params.get('formato', 'json').lower().strip()
        docente_id = str(request.user.id) if request.user.rol.nombre == "DOCENTE" else None

        from .analytics_service import (
            obtener_reporte_avance_temporal,
            generar_excel_avance_temporal,
            generar_csv_avance_temporal
        )
        datos_avance = obtener_reporte_avance_temporal(
            paralelo_id=paralelo_id,
            docente_id=docente_id,
            periodo=periodo
        )

        from django.http import HttpResponse
        nombre_archivo_base = f"reporte_avance_{datos_avance.get('periodo', 'mes')}_{paralelo_id or 'consolidado'}"

        if formato == 'xlsx':
            excel_buf = generar_excel_avance_temporal(datos_avance)
            response = HttpResponse(
                excel_buf.getvalue(),
                content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            )
            response['Content-Disposition'] = f'attachment; filename="{nombre_archivo_base}.xlsx"'
            return response
        elif formato == 'csv':
            csv_content = generar_csv_avance_temporal(datos_avance)
            response = HttpResponse(csv_content, content_type='text/csv; charset=utf-8-sig')
            response['Content-Disposition'] = f'attachment; filename="{nombre_archivo_base}.csv"'
            return response

        return Response(datos_avance, status=status.HTTP_200_OK)

    @action(detail=True, methods=['get', 'post'], url_path='estudiantes')
    def gestionar_estudiantes(self, request, pk=None):
        paralelo = self.get_object()

        # GET: Listar estudiantes inscritos en el paralelo leyendo la columna 'ci' y código anónimo directamente
        if request.method == 'GET':
            with connection.cursor() as cursor:
                cursor.execute("""
                    SELECT u.id, u.nombre, u.apellido, u.email, u.activo, ep.fecha_inscripcion, u.ci, ca.codigo
                    FROM estudiantes_paralelos ep
                    JOIN usuarios u ON ep.estudiante_id = u.id
                    LEFT JOIN codigos_anonimos_estudiantes ca ON ca.estudiante_id = u.id
                    WHERE ep.paralelo_id = %s
                    ORDER BY COALESCE(ca.codigo, u.apellido), u.apellido, u.nombre;
                """, [str(paralelo.id)])
                rows = cursor.fetchall()
                data = []
                for r in rows:
                    nombre_val = r[1] or ''
                    email_val = r[3] or ''
                    ci_val = r[6]
                    codigo_val = r[7] or ''
                    user_login = generar_username_estudiante(nombre_val, ci_val) if (nombre_val and ci_val is not None) else (codigo_val or (email_val.split('@')[0] if email_val else ''))
                    
                    data.append({
                        'id': str(r[0]),
                        'codigo': codigo_val,
                        'nombre': nombre_val,
                        'apellido': r[2] or '',
                        'email': email_val,
                        'username': user_login,
                        'ci': str(ci_val) if ci_val is not None else '',
                        'activo': r[4],
                        'fecha_inscripcion': r[5].isoformat() if r[5] else None
                    })
            return Response(data)

        # POST: Crear/Agregar estudiante al paralelo guardando el campo 'ci' en la tabla 'usuarios' y enviando credenciales
        if request.method == 'POST':
            if request.user.rol.nombre != 'DOCENTE':
                return Response({'detail': 'No tiene permisos para agregar estudiantes.'}, status=status.HTTP_403_FORBIDDEN)

            nombre = request.data.get('nombre', '').strip()
            apellido = request.data.get('apellido', '').strip()
            ci_input = str(request.data.get('ci', '')).strip()
            email_custom = request.data.get('email', '').strip().lower()

            if not nombre or not apellido:
                return Response({'detail': 'Debe ingresar el Nombre y Apellido del estudiante.'}, status=status.HTTP_400_BAD_REQUEST)

            if not ci_input:
                return Response({'detail': 'Debe ingresar el C.I. del estudiante.'}, status=status.HTTP_400_BAD_REQUEST)

            if not email_custom or '@' not in email_custom:
                return Response({'detail': 'Debe ingresar un correo electrónico válido para enviar las credenciales temporales.'}, status=status.HTTP_400_BAD_REQUEST)

            ci_int = int(ci_input) if ci_input.isdigit() else None

            # 1. Validar que el correo no pertenezca a un docente o administrador
            user_con_email = Usuario.objects.filter(email__iexact=email_custom).first()
            if user_con_email and user_con_email.rol and user_con_email.rol.nombre in ['DOCENTE', 'ADMINISTRADOR']:
                return Response({
                    'detail': f'El correo {email_custom} pertenece a una cuenta de {user_con_email.rol.nombre}. Ingrese el correo del estudiante.'
                }, status=status.HTTP_400_BAD_REQUEST)

            # 2. Validar colisión entre C.I. y Correo
            user_con_ci = Usuario.objects.filter(ci=ci_int).first() if ci_int else None
            if user_con_ci and user_con_email and user_con_ci.id != user_con_email.id:
                return Response({
                    'detail': f'El C.I. {ci_input} (registrado como {user_con_ci.get_full_name()}) y el correo {email_custom} (registrado como {user_con_email.get_full_name()}) pertenecen a usuarios distintos.'
                }, status=status.HTTP_400_BAD_REQUEST)

            rol_estudiante, _ = Rol.objects.get_or_create(nombre="ESTUDIANTE")
            username_generado = generar_username_estudiante(nombre, ci_input)
            es_nuevo_usuario = True
            temp_password = generar_password_temporal()

            # 3. Obtener o Crear el Estudiante y asignar contraseña temporal de acceso (con cambio obligatorio)
            if user_con_ci:
                estudiante = user_con_ci
                estudiante.nombre = nombre
                estudiante.apellido = apellido
                estudiante.email = email_custom
                estudiante.activo = True
                estudiante.set_temporary_password(temp_password)
                estudiante.save()
            elif user_con_email:
                estudiante = user_con_email
                estudiante.nombre = nombre
                estudiante.apellido = apellido
                if ci_int is not None:
                    estudiante.ci = ci_int
                estudiante.activo = True
                estudiante.set_temporary_password(temp_password)
                estudiante.save()
            else:
                estudiante = Usuario(
                    nombre=nombre,
                    apellido=apellido,
                    email=email_custom,
                    ci=ci_int,
                    rol=rol_estudiante,
                    activo=True
                )
                estudiante.set_temporary_password(temp_password)
                estudiante.save()

            # 4. Matricular en la tabla estudiantes_paralelos si no está inscrito
            with connection.cursor() as cursor:
                cursor.execute("""
                    INSERT INTO estudiantes_paralelos (estudiante_id, paralelo_id, fecha_inscripcion)
                    VALUES (%s, %s, CURRENT_TIMESTAMP)
                    ON CONFLICT (estudiante_id, paralelo_id) DO NOTHING;
                """, [str(estudiante.id), str(paralelo.id)])

            # 5. Enviar correo formal de bienvenida con sus credenciales y contraseña temporal
            email_enviado = False
            email_destinatario = estudiante.email
            if email_destinatario:
                asunto = f"EssayCoach • Welcome to the B2 Essay Evaluation System ({paralelo.nombre})"
                mensaje = (
                    f"Dear {estudiante.get_full_name()},\n\n"
                    f"Welcome to \"EssayCoach, Sistema de Evaluación de ensayos B2\" (B2 Essay Evaluation System) "
                    f"at Centro de Enseñanza y Traducción de Idiomas (CETI) - Universidad Privada del Valle!\n\n"
                    f"Your teacher has registered you in the following course:\n"
                    f"📌 Course: {paralelo.nombre} - Level {paralelo.nivel_mcer}\n\n"
                    f"Here are your initial platform access credentials:\n"
                    f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n"
                    f"📧 Registered Email: {email_destinatario}\n"
                    f"🆔 Student ID (C.I.): {estudiante.ci or ci_input}\n"
                    f"👤 Username: {username_generado}\n"
                    f"🔑 Temporary Password: {temp_password}\n"
                    f"👥 Parallel / Course: {paralelo.nombre} - Level {paralelo.nivel_mcer}\n"
                    f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n"
                    f"Getting Started Instructions:\n"
                    f"1. Access the EssayCoach platform.\n"
                    f"2. Log in using your Registered Email (or Student ID / Username) and the Temporary Password shown above.\n"
                    f"3. For security reasons, please change your temporary password after logging in via your profile or the 'Forgot your password?' option.\n"
                    f"4. View your assigned essay prompts and begin drafting your essays in English to receive automated pedagogical feedback.\n\n"
                    f"If you have any questions or difficulties accessing your account, please reach out to your instructor.\n\n"
                    f"Best regards,\n"
                    f"EssayCoach Academic Team\n"
                    f"Centro de Enseñanza y Traducción de Idiomas (CETI)\n"
                    f"Universidad Privada del Valle"
                )

                sender_email = f"EssayCoach • CETI <{settings.EMAIL_HOST_USER}>" if getattr(settings, "EMAIL_HOST_USER", None) else getattr(settings, "DEFAULT_FROM_EMAIL", "soporte@ceti.edu")
                try:
                    send_mail(
                        subject=asunto,
                        message=mensaje,
                        from_email=sender_email,
                        recipient_list=[email_destinatario],
                        fail_silently=False
                    )
                    email_enviado = True
                    print(f"[EssayCoach Registro Estudiante] Correo de bienvenida enviado a {email_destinatario}")
                except Exception as err_mail:
                    print(f"[Error Envío Correo EssayCoach Registro]: {err_mail}")
                    email_enviado = False

            return Response({
                'id': str(estudiante.id),
                'nombre': estudiante.nombre,
                'apellido': estudiante.apellido,
                'email': estudiante.email,
                'username': username_generado,
                'ci': str(ci_int) if ci_int is not None else ci_input,
                'temp_password': temp_password,
                'es_nuevo_usuario': es_nuevo_usuario,
                'email_enviado': email_enviado,
                'activo': estudiante.activo,
                'fecha_inscripcion': None
            }, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['patch', 'put', 'delete'], url_path='estudiantes/(?P<estudiante_id>[^/.]+)')
    def gestionar_estudiante_individual(self, request, pk=None, estudiante_id=None):
        if request.user.rol.nombre != 'DOCENTE':
            return Response({'detail': 'No tiene permisos para modificar o quitar estudiantes.'}, status=status.HTTP_403_FORBIDDEN)

        paralelo = self.get_object()

        # DELETE: Desmatricular estudiante del paralelo
        if request.method == 'DELETE':
            with connection.cursor() as cursor:
                cursor.execute("""
                    DELETE FROM estudiantes_paralelos 
                    WHERE paralelo_id = %s AND estudiante_id = %s;
                """, [str(paralelo.id), str(estudiante_id)])
                
                if cursor.rowcount == 0:
                    return Response({'detail': 'Estudiante no encontrado en este paralelo.'}, status=status.HTTP_404_NOT_FOUND)

                # Si el estudiante ya no está en ningún otro paralelo, marcar activo = False en usuarios
                cursor.execute("""
                    SELECT COUNT(*) FROM estudiantes_paralelos WHERE estudiante_id = %s;
                """, [str(estudiante_id)])
                paralelos_restantes = cursor.fetchone()[0]
                if paralelos_restantes == 0:
                    cursor.execute("""
                        UPDATE usuarios SET activo = FALSE WHERE id = %s;
                    """, [str(estudiante_id)])

            return Response({'detail': 'Estudiante quitado del paralelo correctamente y marcado como inactivo.'}, status=status.HTTP_200_OK)

        # PATCH / PUT: Editar datos del estudiante
        if request.method in ['PATCH', 'PUT']:
            try:
                estudiante = Usuario.objects.get(pk=estudiante_id)
            except Usuario.DoesNotExist:
                return Response({'detail': 'Estudiante no encontrado.'}, status=status.HTTP_404_NOT_FOUND)

            nombre = request.data.get('nombre', estudiante.nombre).strip()
            apellido = request.data.get('apellido', estudiante.apellido).strip()
            ci_input = str(request.data.get('ci', estudiante.ci or '')).strip()
            email_custom = request.data.get('email', estudiante.email).strip().lower()
            regenerar_password = request.data.get('regenerar_password', False)

            if not nombre or not apellido:
                return Response({'detail': 'El Nombre y Apellido son obligatorios.'}, status=status.HTTP_400_BAD_REQUEST)

            if not email_custom or '@' not in email_custom:
                return Response({'detail': 'Debe ingresar un correo electrónico válido.'}, status=status.HTTP_400_BAD_REQUEST)

            ci_int = int(ci_input) if ci_input.isdigit() else None

            # Validar unicidad de correo excluyendo a este usuario
            otro_con_email = Usuario.objects.filter(email__iexact=email_custom).exclude(pk=estudiante.id).first()
            if otro_con_email:
                return Response({'detail': f'El correo {email_custom} ya está registrado para otro usuario.'}, status=status.HTTP_400_BAD_REQUEST)

            # Validar unicidad de CI excluyendo a este usuario
            if ci_int:
                otro_con_ci = Usuario.objects.filter(ci=ci_int).exclude(pk=estudiante.id).first()
                if otro_con_ci:
                    return Response({'detail': f'El C.I. {ci_input} ya está registrado para otro estudiante ({otro_con_ci.get_full_name()}).'}, status=status.HTTP_400_BAD_REQUEST)

            estudiante.nombre = nombre
            estudiante.apellido = apellido
            estudiante.email = email_custom
            if ci_int is not None:
                estudiante.ci = ci_int

            temp_password = None
            email_enviado = False

            if regenerar_password:
                temp_password = generar_password_temporal()
                estudiante.set_temporary_password(temp_password)

                # Enviar correo con la nueva contraseña
                asunto = f"EssayCoach • New Temporary Password ({paralelo.nombre})"
                username_actualizado = generar_username_estudiante(nombre, str(estudiante.ci or ci_input))
                mensaje = (
                    f"Dear {estudiante.get_full_name()},\n\n"
                    f"Your access credentials for \"EssayCoach, Sistema de Evaluación de ensayos B2\" have been updated:\n\n"
                    f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n"
                    f"📧 Registered Email: {estudiante.email}\n"
                    f"🆔 Student ID (C.I.): {estudiante.ci or ci_input}\n"
                    f"👤 Username: {username_actualizado}\n"
                    f"🔑 New Temporary Password: {temp_password}\n"
                    f"👥 Course / Parallel: {paralelo.nombre}\n"
                    f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n"
                    f"Please log in to the platform and update your password in your profile settings when convenient.\n\n"
                    f"Best regards,\n"
                    f"EssayCoach Academic Team\n"
                    f"Centro de Enseñanza y Traducción de Idiomas (CETI)\n"
                    f"Universidad Privada del Valle"
                )
                sender_email = f"EssayCoach • CETI <{settings.EMAIL_HOST_USER}>" if getattr(settings, "EMAIL_HOST_USER", None) else getattr(settings, "DEFAULT_FROM_EMAIL", "soporte@ceti.edu")
                try:
                    send_mail(asunto, mensaje, sender_email, [estudiante.email], fail_silently=False)
                    email_enviado = True
                    print(f"[EssayCoach Regenerar Password] Correo enviado a {estudiante.email}")
                except Exception as e:
                    print(f"[Error Envío Correo EssayCoach Regenerar]: {e}")

            estudiante.save()

            username_final = generar_username_estudiante(estudiante.nombre, str(estudiante.ci or ''))
            return Response({
                'id': str(estudiante.id),
                'nombre': estudiante.nombre,
                'apellido': estudiante.apellido,
                'email': estudiante.email,
                'username': username_final,
                'ci': str(estudiante.ci) if estudiante.ci is not None else '',
                'temp_password': temp_password,
                'email_enviado': email_enviado,
                'activo': estudiante.activo
            }, status=status.HTTP_200_OK)

    @action(detail=True, methods=['get'], url_path='plantilla-estudiantes')
    def plantilla_estudiantes(self, request, pk=None):
        """
        Descarga una plantilla Excel (.xlsx) para carga masiva de estudiantes en el paralelo.
        Columnas: Nombres, Apellidos, CI, Correo
        """
        import io
        import openpyxl
        from openpyxl.styles import Font, PatternFill, Alignment
        from django.http import HttpResponse

        paralelo = self.get_object()
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Estudiantes"

        headers = ["Nombres", "Apellidos", "CI", "Correo"]
        ws.append(headers)

        header_fill = PatternFill(start_color="7B1832", end_color="7B1832", fill_type="solid")
        header_font = Font(bold=True, color="FFFFFF")
        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=1, column=col_idx)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center", vertical="center")

        # Filas de ejemplo orientativas
        ws.append(["Juan Carlos", "Perez Gomez", "12345678", "juan.perez@ejemplo.com"])
        ws.append(["Maria Fernanda", "Lopez Quispe", "87654321", "maria.lopez@ejemplo.com"])

        anchos = [24, 24, 16, 34]
        for idx, ancho in enumerate(anchos, start=1):
            col_letter = openpyxl.utils.get_column_letter(idx)
            ws.column_dimensions[col_letter].width = ancho

        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)

        nombre_limpio = re.sub(r'[^a-zA-Z0-9_-]', '_', paralelo.nombre or 'paralelo')
        response = HttpResponse(
            buf.getvalue(),
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        response["Content-Disposition"] = f'attachment; filename="plantilla_estudiantes_{nombre_limpio}.xlsx"'
        return response

    @action(detail=True, methods=['post'], url_path='importar-estudiantes')
    def importar_estudiantes(self, request, pk=None):
        """
        Carga masiva de estudiantes desde un archivo Excel (.xlsx) o CSV (.csv) para el paralelo.
        Exige los mismos datos que el registro individual: Nombres y Apellidos (o Nombre Completo), C.I. y Correo.
        Genera contraseña temporal para cada alumno, la envía por correo y la devuelve en la respuesta
        para que el docente también pueda visualizarla y copiarla en pantalla.
        """
        import csv
        import io
        import openpyxl

        if not request.user.is_authenticated or not request.user.rol or request.user.rol.nombre not in ['DOCENTE', 'ADMINISTRADOR']:
            return Response({'detail': 'No tiene permisos para importar estudiantes.'}, status=status.HTTP_403_FORBIDDEN)

        paralelo = self.get_object()
        archivo = request.FILES.get('archivo')
        if not archivo:
            return Response({'detail': 'Debe seleccionar un archivo Excel (.xlsx) o CSV (.csv).'}, status=status.HTTP_400_BAD_REQUEST)

        nombre_archivo = (archivo.name or '').lower().strip()
        filas_crudas = []

        try:
            if nombre_archivo.endswith('.xlsx'):
                wb = openpyxl.load_workbook(archivo, data_only=True)
                ws = wb.active
                rows_iter = list(ws.iter_rows(values_only=True))
                if not rows_iter:
                    return Response({'detail': 'El archivo Excel está vacío.'}, status=status.HTTP_400_BAD_REQUEST)
                encabezados = [str(c or '').strip() for c in rows_iter[0]]
                for row_vals in rows_iter[1:]:
                    if not row_vals or all(v is None or str(v).strip() == '' for v in row_vals):
                        continue
                    fila_dict = {}
                    for i, h in enumerate(encabezados):
                        if h:
                            val = row_vals[i] if i < len(row_vals) else ''
                            if isinstance(val, float) and val.is_integer():
                                val = int(val)
                            fila_dict[h] = '' if val is None else str(val).strip()
                    filas_crudas.append(fila_dict)
            elif nombre_archivo.endswith('.csv'):
                contenido = archivo.read().decode('utf-8-sig', errors='replace')
                muestra = contenido[:4096]
                delimiter = ';' if muestra.count(';') > muestra.count(',') else ','
                reader = csv.DictReader(io.StringIO(contenido), delimiter=delimiter)
                for row in reader:
                    if not row or all(not str(v or '').strip() for v in row.values()):
                        continue
                    filas_crudas.append({str(k or '').strip(): str(v or '').strip() for k, v in row.items()})
            else:
                return Response(
                    {'detail': 'Formato no soportado. Suba un archivo Excel (.xlsx) o CSV (.csv).'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        except Exception as exc:
            return Response({'detail': f'No se pudo leer el archivo: {exc}'}, status=status.HTTP_400_BAD_REQUEST)

        if not filas_crudas:
            return Response({'detail': 'El archivo no contiene filas de estudiantes para importar.'}, status=status.HTTP_400_BAD_REQUEST)

        def norm_key(k: str) -> str:
            s = unicodedata.normalize('NFKD', k.strip()).encode('ASCII', 'ignore').decode('utf-8').lower()
            return re.sub(r'[^a-z0-9]', '', s)

        rol_estudiante, _ = Rol.objects.get_or_create(nombre="ESTUDIANTE")
        sender_email = (
            f"EssayCoach • CETI <{settings.EMAIL_HOST_USER}>"
            if getattr(settings, "EMAIL_HOST_USER", None)
            else getattr(settings, "DEFAULT_FROM_EMAIL", "soporte@ceti.edu")
        )

        importados = []
        errores = []

        for idx, fila in enumerate(filas_crudas, start=2):
            mapa = {norm_key(k): v for k, v in fila.items() if k}

            nombre = (
                mapa.get('nombres')
                or mapa.get('nombre')
                or mapa.get('firstname')
                or ''
            ).strip()
            apellido = (
                mapa.get('apellidos')
                or mapa.get('apellido')
                or mapa.get('lastname')
                or ''
            ).strip()
            nombre_completo = (
                mapa.get('nombrecompleto')
                or mapa.get('nombreyapellido')
                or mapa.get('nombresyapellidos')
                or mapa.get('estudiante')
                or mapa.get('alumno')
                or ''
            ).strip()

            if not (nombre and apellido) and nombre_completo:
                partes = nombre_completo.split()
                if len(partes) == 1:
                    nombre = partes[0]
                    apellido = partes[0]
                elif len(partes) == 2:
                    nombre, apellido = partes[0], partes[1]
                elif len(partes) == 3:
                    nombre = partes[0]
                    apellido = " ".join(partes[1:])
                else:
                    nombre = " ".join(partes[:-2])
                    apellido = " ".join(partes[-2:])

            ci_raw = (
                mapa.get('ci')
                or mapa.get('carnet')
                or mapa.get('documento')
                or mapa.get('cedula')
                or mapa.get('carnetdeidentidad')
                or ''
            ).strip()
            # Limpiar '.0' si Excel exportó número como float
            if ci_raw.endswith('.0'):
                ci_raw = ci_raw[:-2].strip()
            ci_input = re.sub(r'\s+', '', ci_raw)

            email_custom = (
                mapa.get('correo')
                or mapa.get('email')
                or mapa.get('correoelectronico')
                or mapa.get('mail')
                or ''
            ).strip().lower()

            if not nombre or not apellido:
                errores.append({'fila': idx, 'error': 'Falta Nombre o Apellido del estudiante.'})
                continue
            if not ci_input:
                errores.append({'fila': idx, 'error': f'Falta el C.I. para {nombre} {apellido}.'})
                continue
            if not email_custom or '@' not in email_custom:
                errores.append({'fila': idx, 'error': f'Correo inválido o vacío para {nombre} {apellido} ({email_custom}).'})
                continue

            ci_int = int(ci_input) if ci_input.isdigit() else None

            user_con_email = Usuario.objects.filter(email__iexact=email_custom).first()
            if user_con_email and user_con_email.rol and user_con_email.rol.nombre in ['DOCENTE', 'ADMINISTRADOR']:
                errores.append({
                    'fila': idx,
                    'error': f'El correo {email_custom} pertenece a una cuenta de {user_con_email.rol.nombre}.'
                })
                continue

            user_con_ci = Usuario.objects.filter(ci=ci_int).first() if ci_int else None
            if user_con_ci and user_con_email and user_con_ci.id != user_con_email.id:
                errores.append({
                    'fila': idx,
                    'error': f'El C.I. {ci_input} y el correo {email_custom} pertenecen a usuarios distintos.'
                })
                continue

            username_generado = generar_username_estudiante(nombre, ci_input)
            temp_password = generar_password_temporal()

            if user_con_ci:
                estudiante = user_con_ci
                estudiante.nombre = nombre
                estudiante.apellido = apellido
                estudiante.email = email_custom
                estudiante.activo = True
                estudiante.set_temporary_password(temp_password)
                estudiante.save()
            elif user_con_email:
                estudiante = user_con_email
                estudiante.nombre = nombre
                estudiante.apellido = apellido
                if ci_int is not None:
                    estudiante.ci = ci_int
                estudiante.activo = True
                estudiante.set_temporary_password(temp_password)
                estudiante.save()
            else:
                estudiante = Usuario(
                    nombre=nombre,
                    apellido=apellido,
                    email=email_custom,
                    ci=ci_int,
                    rol=rol_estudiante,
                    activo=True,
                )
                estudiante.set_temporary_password(temp_password)
                estudiante.save()

            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO estudiantes_paralelos (estudiante_id, paralelo_id, fecha_inscripcion)
                    VALUES (%s, %s, CURRENT_TIMESTAMP)
                    ON CONFLICT (estudiante_id, paralelo_id) DO NOTHING;
                    """,
                    [str(estudiante.id), str(paralelo.id)],
                )

            email_enviado = False
            asunto = f"EssayCoach • Welcome to the B2 Essay Evaluation System ({paralelo.nombre})"
            mensaje = (
                f"Dear {estudiante.get_full_name()},\n\n"
                f"Welcome to \"EssayCoach, Sistema de Evaluación de ensayos B2\" (B2 Essay Evaluation System) "
                f"at Centro de Enseñanza y Traducción de Idiomas (CETI) - Universidad Privada del Valle!\n\n"
                f"Your teacher has registered you in the following course:\n"
                f"📌 Course: {paralelo.nombre} - Level {paralelo.nivel_mcer}\n\n"
                f"Here are your initial platform access credentials:\n"
                f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n"
                f"📧 Registered Email: {estudiante.email}\n"
                f"🆔 Student ID (C.I.): {estudiante.ci or ci_input}\n"
                f"👤 Username: {username_generado}\n"
                f"🔑 Temporary Password: {temp_password}\n"
                f"👥 Parallel / Course: {paralelo.nombre} - Level {paralelo.nivel_mcer}\n"
                f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n"
                f"Getting Started Instructions:\n"
                f"1. Access the EssayCoach platform.\n"
                f"2. Log in using your Registered Email (or Student ID / Username) and the Temporary Password shown above.\n"
                f"3. For security reasons, you will be asked to change your temporary password upon your first login.\n"
                f"4. View your assigned essay prompts and begin drafting your essays in English to receive automated pedagogical feedback.\n\n"
                f"If you have any questions or difficulties accessing your account, please reach out to your instructor.\n\n"
                f"Best regards,\n"
                f"EssayCoach Academic Team\n"
                f"Centro de Enseñanza y Traducción de Idiomas (CETI)\n"
                f"Universidad Privada del Valle"
            )
            try:
                send_mail(
                    subject=asunto,
                    message=mensaje,
                    from_email=sender_email,
                    recipient_list=[estudiante.email],
                    fail_silently=False,
                )
                email_enviado = True
            except Exception as err_mail:
                print(f"[Error Envío Correo Masivo EssayCoach ({estudiante.email})]: {err_mail}")
                email_enviado = False

            importados.append({
                'id': str(estudiante.id),
                'nombre': estudiante.nombre,
                'apellido': estudiante.apellido,
                'email': estudiante.email,
                'username': username_generado,
                'ci': str(ci_int) if ci_int is not None else ci_input,
                'temp_password': temp_password,
                'es_nuevo_usuario': True,
                'email_enviado': email_enviado,
                'activo': estudiante.activo,
            })

        if not importados and errores:
            return Response(
                {
                    'detail': 'No se pudo importar ningún estudiante. Revise los errores del archivo.',
                    'importados': [],
                    'errores': errores,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {
                'total_procesados': len(filas_crudas),
                'total_importados': len(importados),
                'total_errores': len(errores),
                'importados': importados,
                'errores': errores,
            },
            status=status.HTTP_201_CREATED,
        )


# Alias para compatibilidad de vistas
GrupoViewSet = ParaleloViewSet


class ConsignaViewSet(viewsets.ModelViewSet):
    serializer_class = ConsignaSerializer
    permission_classes = [EsDocenteOEstudianteLectura, EsDocenteDeConsigna]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated or not user.rol:
            return Consigna.objects.none()

        if user.rol.nombre == "ADMINISTRADOR":
            return Consigna.objects.all().order_by('-fecha_creacion')
        elif user.rol.nombre == "DOCENTE":
            return Consigna.objects.filter(paralelo__docente=user).order_by('-fecha_creacion')
        elif user.rol.nombre == "ESTUDIANTE":
            with connection.cursor() as cursor:
                cursor.execute("SELECT paralelo_id FROM estudiantes_paralelos WHERE estudiante_id = %s;", [str(user.id)])
                paralelo_ids = [str(r[0]) for r in cursor.fetchall()]
            return Consigna.objects.filter(paralelo_id__in=paralelo_ids).order_by('-fecha_creacion')
        return Consigna.objects.none()

    def perform_create(self, serializer):
        user = self.request.user
        paralelo = serializer.validated_data.get('paralelo')
        if not paralelo:
            paralelo = Paralelo.objects.filter(docente=user, activo=True).first()
        serializer.save(paralelo=paralelo)


from django.db import transaction
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from .serializers import ConsignaSerializer, ParaleloSerializer, EnsayoSerializer, ExtraerPDFSerializer
from .pdf_service import extraer_texto_pdf
from .validators import validar_calidad_ensayo


class EnsayoViewSet(viewsets.ModelViewSet):
    serializer_class = EnsayoSerializer
    permission_classes = [EsDocenteOEstudianteEntrega, EsPropietarioODocenteEnsayo]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated or not user.rol:
            return Ensayo.objects.none()

        if user.rol.nombre == "ADMINISTRADOR":
            return Ensayo.objects.all().select_related('consigna', 'consigna__paralelo', 'estudiante').order_by("-fecha_entrega")

        if user.rol.nombre == "DOCENTE":
            qs = Ensayo.objects.filter(consigna__paralelo__docente=user).select_related('consigna', 'consigna__paralelo', 'estudiante').order_by("-fecha_entrega")
            
            paralelo_id = self.request.query_params.get("paralelo_id")
            if paralelo_id:
                qs = qs.filter(consigna__paralelo_id=paralelo_id)
                
            consigna_id = self.request.query_params.get("consigna_id")
            if consigna_id:
                qs = qs.filter(consigna_id=consigna_id)
                
            tipo_test = self.request.query_params.get("tipo_test")
            if tipo_test:
                qs = qs.filter(tipo_test=tipo_test)
                
            return qs
        
        # El estudiante únicamente puede ver sus propios ensayos
        return Ensayo.objects.filter(estudiante=user).select_related('consigna', 'estudiante').order_by("-fecha_entrega")

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        """
        Crea o promueve un ensayo a EN_COLA garantizando atomicidad transaccional:
        Si existía un borrador previo para esta consigna y estudiante, lo promueve a EN_COLA.
        """
        from django.utils import timezone
        if request.user.is_authenticated and getattr(request.user, 'debe_cambiar_password', False):
            return Response(
                {
                    "detail": "Debe cambiar su contraseña temporal obligatoriamente antes de enviar ensayos al sistema.",
                    "password_temporal": "Debe cambiar su contraseña temporal obligatoriamente antes de enviar ensayos al sistema.",
                    "debe_cambiar_password": True,
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = request.user
        consigna = serializer.validated_data.get('consigna')
        tipo_test = serializer.validated_data.get('tipo_test', 'PRACTICA')
        fuente = serializer.validated_data.get('fuente', 'TEXTO_DIRECTO')
        texto = serializer.validated_data.get('texto')
        total_palabras = serializer.validated_data.get('total_palabras', 0)
        tiempo_redaccion = request.data.get('tiempo_redaccion_segundos')
        intentos_pegado = request.data.get('intentos_pegado')

        # Buscar si existía un borrador previo para este estudiante y consigna
        borrador = Ensayo.objects.filter(
            estudiante=user,
            consigna=consigna,
            estado='BORRADOR'
        ).first()

        if borrador:
            borrador.texto = texto
            borrador.total_palabras = total_palabras
            borrador.fuente = fuente
            borrador.tipo_test = tipo_test
            borrador.estado = 'EN_COLA'
            borrador.intentos_evaluacion = 0
            borrador.error_evaluacion = None
            borrador.fecha_inicio_procesamiento = None
            borrador.fecha_entrega = timezone.now()
            if tiempo_redaccion is not None:
                try:
                    borrador.tiempo_redaccion_segundos = int(tiempo_redaccion)
                except (ValueError, TypeError):
                    pass
            if intentos_pegado is not None:
                try:
                    borrador.intentos_pegado = int(intentos_pegado)
                except (ValueError, TypeError):
                    pass
            borrador.save()
            salida_serializer = self.get_serializer(borrador)
            return Response(salida_serializer.data, status=status.HTTP_201_CREATED)
        else:
            self.perform_create(serializer)
            headers = self.get_success_headers(serializer.data)
            return Response(serializer.data, status=status.HTTP_201_CREATED, headers=headers)

    def perform_create(self, serializer):
        user = self.request.user
        fuente = serializer.validated_data.get('fuente', 'TEXTO_DIRECTO')
        tipo_test = serializer.validated_data.get('tipo_test', 'PRACTICA')
        serializer.save(
            estudiante=user,
            fuente=fuente,
            tipo_test=tipo_test
        )

    @action(detail=False, methods=['post'], url_path='guardar-borrador')
    def guardar_borrador(self, request):
        """
        Guardado automático silencioso en segundo plano cada 30 segundos.
        Actualiza o crea un ensayo con estado 'BORRADOR'.
        Este guardado NUNCA pone el ensayo en 'EN_COLA' ni corre validaciones bloqueantes.
        """
        from django.utils import timezone
        user = request.user
        if not user.is_authenticated:
            return Response({"detail": "Autenticación requerida."}, status=status.HTTP_401_UNAUTHORIZED)
        if getattr(user, 'debe_cambiar_password', False):
            return Response(
                {
                    "detail": "Debe cambiar su contraseña temporal antes de redactar o guardar borradores.",
                    "debe_cambiar_password": True,
                },
                status=status.HTTP_403_FORBIDDEN,
            )
        if not tiene_consentimiento_vigente(user):
            return Response(
                {
                    "consentimiento": "Se requiere un consentimiento informado vigente para guardar borradores o enviar ensayos.",
                    "detail": "Se requiere un consentimiento informado vigente para guardar borradores o enviar ensayos.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        
        consigna_id = request.data.get('consigna') or request.data.get('consigna_id')
        if not consigna_id:
            return Response({"detail": "consigna_id es obligatorio."}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            consigna = Consigna.objects.get(pk=consigna_id)
        except Consigna.DoesNotExist:
            return Response({"detail": "Consigna no encontrada."}, status=status.HTTP_404_NOT_FOUND)

        texto = request.data.get('texto', '')
        tipo_test = request.data.get('tipo_test', 'PRACTICA')
        tiempo_redaccion = request.data.get('tiempo_redaccion_segundos')
        intentos_pegado = request.data.get('intentos_pegado')
        
        palabras = len(texto.strip().split()) if texto.strip() else 0
        ahora = timezone.now()

        borrador = Ensayo.objects.filter(
            estudiante=user,
            consigna=consigna,
            estado='BORRADOR'
        ).first()

        if borrador:
            borrador.texto = texto
            borrador.total_palabras = palabras
            borrador.tipo_test = tipo_test
            borrador.ultimo_guardado_borrador = ahora
            if tiempo_redaccion is not None:
                try:
                    borrador.tiempo_redaccion_segundos = int(tiempo_redaccion)
                except (ValueError, TypeError):
                    pass
            if intentos_pegado is not None:
                try:
                    borrador.intentos_pegado = int(intentos_pegado)
                except (ValueError, TypeError):
                    pass
            borrador.save()
        else:
            borrador = Ensayo(
                estudiante=user,
                consigna=consigna,
                texto=texto,
                total_palabras=palabras,
                fuente='TEXTO_DIRECTO',
                tipo_test=tipo_test,
                estado='BORRADOR',
                ultimo_guardado_borrador=ahora
            )
            if tiempo_redaccion is not None:
                try:
                    borrador.tiempo_redaccion_segundos = int(tiempo_redaccion)
                except (ValueError, TypeError):
                    pass
            if intentos_pegado is not None:
                try:
                    borrador.intentos_pegado = int(intentos_pegado)
                except (ValueError, TypeError):
                    pass
            borrador.save()

        return Response({
            "id": str(borrador.id),
            "estado": "BORRADOR",
            "ultimo_guardado_borrador": borrador.ultimo_guardado_borrador.isoformat() if borrador.ultimo_guardado_borrador else None,
            "total_palabras": borrador.total_palabras,
            "mensaje": "Borrador guardado silenciosamente"
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='obtener-borrador')
    def obtener_borrador(self, request):
        """
        Recupera el borrador en progreso de una consigna para el estudiante actual.
        """
        user = request.user
        if not user.is_authenticated:
            return Response({"detail": "Autenticación requerida."}, status=status.HTTP_401_UNAUTHORIZED)
        if getattr(user, 'debe_cambiar_password', False) or not tiene_consentimiento_vigente(user):
            return Response({"existe": False}, status=status.HTTP_200_OK)
            
        consigna_id = request.query_params.get('consigna_id')
        if not consigna_id:
            return Response({"detail": "consigna_id es requerido."}, status=status.HTTP_400_BAD_REQUEST)
            
        borrador = Ensayo.objects.filter(
            estudiante=user,
            consigna_id=consigna_id,
            estado='BORRADOR'
        ).first()

        if not borrador:
            return Response({"existe": False}, status=status.HTTP_200_OK)

        return Response({
            "existe": True,
            "id": str(borrador.id),
            "texto": borrador.texto,
            "total_palabras": borrador.total_palabras,
            "ultimo_guardado_borrador": borrador.ultimo_guardado_borrador.isoformat() if borrador.ultimo_guardado_borrador else None,
            "tiempo_redaccion_segundos": borrador.tiempo_redaccion_segundos or 0,
            "intentos_pegado": borrador.intentos_pegado or 0
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['post'], url_path='extraer-pdf')
    def extraer_pdf(self, request):
        """
        Endpoint auxiliar para carga y previsualización de texto desde un documento PDF.
        Permite al estudiante verificar el texto extraído y su calidad antes de someterlo formalmente.
        """
        if request.user.is_authenticated and getattr(request.user, 'debe_cambiar_password', False):
            return Response(
                {
                    "detail": "Debe cambiar su contraseña temporal antes de subir documentos o redactar ensayos.",
                    "debe_cambiar_password": True,
                },
                status=status.HTTP_403_FORBIDDEN,
            )
        if not tiene_consentimiento_vigente(request.user):
            return Response(
                {
                    "consentimiento": "Se requiere un consentimiento informado vigente para extraer o enviar ensayos al sistema.",
                    "detail": "Se requiere un consentimiento informado vigente para extraer o enviar ensayos al sistema.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer = ExtraerPDFSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        archivo = serializer.validated_data['archivo_pdf']
        consigna_id = serializer.validated_data.get('consigna_id')
        consigna = None
        if consigna_id:
            consigna = Consigna.objects.filter(id=consigna_id).first()

        # Extraer texto del PDF (lanza ValidationError descriptivo si falla)
        texto_extraido = extraer_texto_pdf(archivo)

        # Control de calidad y conteo de palabras
        resultado_calidad = validar_calidad_ensayo(texto_extraido, consigna=consigna)

        return Response({
            "exito": True,
            "texto_extraido": resultado_calidad['texto_limpio'],
            "total_palabras": resultado_calidad['total_palabras'],
            "min_palabras": resultado_calidad['min_palabras'],
            "max_palabras": resultado_calidad['max_palabras'],
            "cumple_longitud": resultado_calidad['valido'],
            "anomalias": resultado_calidad.get('errores', [])
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='mis-entregas')
    def mis_entregas(self, request):
        """
        Devuelve ÚNICAMENTE los ensayos del estudiante autenticado, ordenados por fecha descendente.
        """
        ensayos = Ensayo.objects.filter(estudiante=request.user).order_by("-fecha_entrega")
        serializer = self.get_serializer(ensayos, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get', 'post'], url_path='consentimiento')
    def consentimiento(self, request):
        """
        GET: Devuelve el estado actual del consentimiento informado del estudiante
             junto con el texto único editable de `consentimiento_texto.py`.
        POST:
          - accion='aceptar' (o aceptado=True): Registra aceptación con `fecha_firma=timezone.now()` y `fecha_retiro=None`.
          - accion='retirar' (o retirar=True / aceptado=False): Registra retiro con `aceptado=False` y `fecha_retiro=timezone.now()`.
        """
        from django.utils import timezone

        user = request.user
        if not user or not user.is_authenticated:
            return Response({"detail": "Autenticación requerida."}, status=status.HTTP_401_UNAUTHORIZED)

        doc = obtener_documento_consentimiento()

        if request.method == 'GET':
            registro = ConsentimientoInformado.objects.filter(estudiante=user).first()
            vigente = bool(registro and registro.aceptado and registro.fecha_retiro is None)
            return Response(
                {
                    "consentimiento_vigente": vigente,
                    "aceptado": bool(registro.aceptado) if registro else False,
                    "version_documento": registro.version_documento if registro else VERSION_DOCUMENTO_CONSENTIMIENTO,
                    "fecha_firma": registro.fecha_firma.isoformat() if (registro and registro.fecha_firma) else None,
                    "fecha_retiro": registro.fecha_retiro.isoformat() if (registro and registro.fecha_retiro) else None,
                    "documento": doc,
                },
                status=status.HTTP_200_OK,
            )

        # POST: Aceptar o retirar el consentimiento informado
        accion = str(request.data.get("accion") or "").strip().lower()
        retirar_flag = request.data.get("retirar") is True or accion == "retirar" or request.data.get("aceptado") is False
        aceptar_flag = request.data.get("aceptado") is True or accion == "aceptar"

        ahora = timezone.now()

        if retirar_flag:
            registro, _ = ConsentimientoInformado.objects.get_or_create(
                estudiante=user,
                defaults={
                    "aceptado": False,
                    "version_documento": VERSION_DOCUMENTO_CONSENTIMIENTO,
                    "fecha_firma": None,
                    "fecha_retiro": ahora,
                },
            )
            registro.aceptado = False
            registro.fecha_retiro = ahora
            registro.save()
            return Response(
                {
                    "consentimiento_vigente": False,
                    "aceptado": False,
                    "version_documento": registro.version_documento,
                    "fecha_firma": registro.fecha_firma.isoformat() if registro.fecha_firma else None,
                    "fecha_retiro": registro.fecha_retiro.isoformat() if registro.fecha_retiro else None,
                    "detail": "Consentimiento informado retirado correctamente. El envío y guardado de ensayos ha sido deshabilitado.",
                    "documento": doc,
                },
                status=status.HTTP_200_OK,
            )

        if aceptar_flag:
            registro, _ = ConsentimientoInformado.objects.update_or_create(
                estudiante=user,
                defaults={
                    "aceptado": True,
                    "version_documento": VERSION_DOCUMENTO_CONSENTIMIENTO,
                    "fecha_firma": ahora,
                    "fecha_retiro": None,
                },
            )
            return Response(
                {
                    "consentimiento_vigente": True,
                    "aceptado": True,
                    "version_documento": registro.version_documento,
                    "fecha_firma": registro.fecha_firma.isoformat() if registro.fecha_firma else None,
                    "fecha_retiro": None,
                    "detail": "Consentimiento informado aceptado y registrado exitosamente.",
                    "documento": doc,
                },
                status=status.HTTP_200_OK,
            )

        return Response(
            {"detail": "Debe indicar accion='aceptar' (aceptado=True) o accion='retirar' (aceptado=False)."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    @action(detail=False, methods=['get'], url_path='estado-cola')
    def estado_cola(self, request):
        """
        Devuelve el estado en tiempo real de la cola asíncrona y del worker de evaluación (Actividad 19).
        Permite a la aplicación web conocer la latencia estimada y salud del worker.
        """
        from datetime import timedelta
        from django.utils import timezone
        from .models import WorkerHeartbeat

        total_en_cola = Ensayo.objects.filter(estado='EN_COLA').count()
        total_procesando = Ensayo.objects.filter(estado='PROCESANDO').count()
        
        # Verificar latido del worker en los últimos 60 segundos
        heartbeat = WorkerHeartbeat.objects.filter(id=1).first()
        worker_activo = False
        ultimo_latido_iso = None
        if heartbeat and heartbeat.ultimo_latido:
            ultimo_latido_iso = heartbeat.ultimo_latido.isoformat()
            if timezone.now() - heartbeat.ultimo_latido <= timedelta(seconds=60):
                worker_activo = (heartbeat.estado == "ACTIVO")

        # Tiempo estimado: ~40s por ensayo en cola
        tiempo_estimado_s = (total_en_cola + total_procesando) * 40

        return Response({
            "total_en_cola": total_en_cola,
            "total_procesando": total_procesando,
            "worker_activo": worker_activo,
            "ultimo_latido": ultimo_latido_iso,
            "version_worker": heartbeat.version_worker if heartbeat else "v3_laptop",
            "tiempo_estimado_segundos": tiempo_estimado_s,
            "mensaje": "Worker operativo" if worker_activo else "Worker en espera o sin latido reciente"
        }, status=status.HTTP_200_OK)



from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from .translation_service import traducir_texto, traducir_lote

class TraducirAPIView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        """
        Endpoint oficial de traducción con DeepL API para la aplicación.
        Soporta traducción individual y por lotes (batch).
        """
        target_lang = request.data.get("target_lang", "EN")
        source_lang = request.data.get("source_lang", None)
        
        # Modo lista/lote
        textos = request.data.get("textos")
        if isinstance(textos, list):
            trads = traducir_lote(textos, target_lang=target_lang, source_lang=source_lang)
            return Response({"traducciones": trads, "target_lang": target_lang}, status=status.HTTP_200_OK)
            
        # Modo texto único
        texto = request.data.get("texto") or request.data.get("text", "")
        res = traducir_texto(texto, target_lang=target_lang, source_lang=source_lang)
        return Response(res, status=status.HTTP_200_OK)

