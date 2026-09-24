import uuid
import secrets
from rest_framework import views, status, response
from django.db import connection
from django.core.mail import send_mail
from django.conf import settings
from .models import Usuario, Rol
from .permissions import EsAdministrador
from ensayos.models import Paralelo, Consigna, Ensayo, Evaluacion

def generar_password_temporal():
    """Genera contraseña temporal legible, ej: Docente-7k3w9m"""
    caracteres = "23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ"
    codigo = "".join(secrets.choice(caracteres) for _ in range(6))
    return f"Docente-{codigo}"


class AdminDocentesAPIView(views.APIView):
    permission_classes = [EsAdministrador]

    def get(self, request):
        """Lista todos los docentes con sus cursos/paralelos asignados y métricas"""
        docentes = Usuario.objects.filter(rol__nombre="DOCENTE").order_by('apellido', 'nombre')
        data = []

        for d in docentes:
            paralelos_qs = Paralelo.objects.filter(docente=d).order_by('-creado_en')
            paralelos_data = []
            total_estudiantes_docente = 0

            for p in paralelos_qs:
                with connection.cursor() as cursor:
                    cursor.execute("SELECT COUNT(*) FROM estudiantes_paralelos WHERE paralelo_id = %s;", [str(p.id)])
                    row = cursor.fetchone()
                    cant_est = row[0] if row else 0
                
                total_estudiantes_docente += cant_est
                paralelos_data.append({
                    "id": str(p.id),
                    "nombre": p.nombre,
                    "nivel_mcer": p.nivel_mcer,
                    "modalidad": p.modalidad,
                    "bimestre": p.bimestre,
                    "mes": p.mes,
                    "gestion": p.gestion,
                    "horario": p.horario or "07:00 - 08:30",
                    "dias": p.dias or "Lunes a Viernes",
                    "activo": p.activo,
                    "total_estudiantes": cant_est
                })

            data.append({
                "id": str(d.id),
                "nombre": d.nombre,
                "apellido": d.apellido,
                "nombre_completo": d.get_full_name(),
                "email": d.email,
                "ci": d.ci,
                "activo": d.activo,
                "creado_en": d.creado_en.isoformat() if d.creado_en else None,
                "total_cursos": len(paralelos_data),
                "total_estudiantes": total_estudiantes_docente,
                "cursos": paralelos_data
            })

        return response.Response(data, status=status.HTTP_200_OK)

    def post(self, request):
        """Crea un nuevo docente con credenciales automáticas o personalizadas"""
        nombre = request.data.get("nombre", "").strip()
        apellido = request.data.get("apellido", "").strip()
        email = request.data.get("email", "").strip().lower()
        ci_str = str(request.data.get("ci", "")).strip()
        password = request.data.get("password", "").strip()

        if not nombre or not apellido or not email:
            return response.Response(
                {"detail": "Nombre, apellido y correo electrónico son obligatorios."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if Usuario.objects.filter(email__iexact=email).exists():
            return response.Response(
                {"detail": f"Ya existe un usuario con el correo '{email}'."},
                status=status.HTTP_400_BAD_REQUEST
            )

        ci = int(ci_str) if (ci_str and ci_str.isdigit()) else None
        if ci and Usuario.objects.filter(ci=ci).exists():
            return response.Response(
                {"detail": f"Ya existe un usuario con el C.I. '{ci}'."},
                status=status.HTTP_400_BAD_REQUEST
            )

        password_generada = password if password else generar_password_temporal()

        rol_docente, _ = Rol.objects.get_or_create(id=2, defaults={"nombre": "DOCENTE", "descripcion": "Profesor del CETI"})

        nuevo_docente = Usuario.objects.create_user(
            email=email,
            password=password_generada,
            nombre=nombre,
            apellido=apellido,
            ci=ci,
            rol=rol_docente
        )

        # Enviar correo informativo si es posible
        try:
            asunto = "CETI • Bienvenida al Sistema de Ensayos (Cuenta Docente)"
            cuerpo = (
                f"Estimado/a {nuevo_docente.get_full_name()},\n\n"
                f"Se ha habilitado su cuenta de DOCENTE en el Sistema de Evaluación de Ensayos CETI.\n\n"
                f"Sus credenciales de ingreso son:\n"
                f"• Usuario / Correo: {nuevo_docente.email}\n"
                f"• C.I.: {nuevo_docente.ci or 'No registrado'}\n"
                f"• Contraseña Temporal: {password_generada}\n\n"
                f"Puede ingresar a la plataforma y cambiar su contraseña desde su perfil en cualquier momento.\n\n"
                f"Atentamente,\n"
                f"Administración CETI - Centro de Enseñanza y Traducción de Idiomas"
            )
            sender_email = getattr(settings, "EMAIL_HOST_USER", None) or getattr(settings, "DEFAULT_FROM_EMAIL", "soporte@ceti.edu")
            send_mail(asunto, cuerpo, sender_email, [nuevo_docente.email], fail_silently=True)
        except Exception as e:
            print(f"[Error enviando credenciales docente por correo]: {e}")

        return response.Response({
            "detail": f"Docente '{nuevo_docente.get_full_name()}' creado exitosamente.",
            "docente": {
                "id": str(nuevo_docente.id),
                "nombre": nuevo_docente.nombre,
                "apellido": nuevo_docente.apellido,
                "nombre_completo": nuevo_docente.get_full_name(),
                "email": nuevo_docente.email,
                "ci": nuevo_docente.ci,
                "password_inicial": password_generada,
                "activo": nuevo_docente.activo
            }
        }, status=status.HTTP_201_CREATED)


class AdminDocenteDetalleAPIView(views.APIView):
    permission_classes = [EsAdministrador]

    def put(self, request, pk):
        """Actualiza la información de un docente o activa/desactiva su cuenta"""
        try:
            docente = Usuario.objects.get(pk=pk, rol__nombre="DOCENTE")
        except Usuario.DoesNotExist:
            return response.Response(
                {"detail": "Docente no encontrado."},
                status=status.HTTP_404_NOT_FOUND
            )

        nombre = request.data.get("nombre", docente.nombre).strip()
        apellido = request.data.get("apellido", docente.apellido).strip()
        email = request.data.get("email", docente.email).strip().lower()
        ci_str = str(request.data.get("ci", docente.ci or "")).strip()
        activo = request.data.get("activo", docente.activo)

        # Validar email único si cambió
        if email != docente.email and Usuario.objects.filter(email__iexact=email).exclude(pk=docente.id).exists():
            return response.Response(
                {"detail": f"El correo '{email}' ya se encuentra en uso por otro usuario."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Validar CI único si cambió
        ci = int(ci_str) if (ci_str and ci_str.isdigit()) else None
        if ci and ci != docente.ci and Usuario.objects.filter(ci=ci).exclude(pk=docente.id).exists():
            return response.Response(
                {"detail": f"El C.I. '{ci}' ya se encuentra en uso por otro usuario."},
                status=status.HTTP_400_BAD_REQUEST
            )

        docente.nombre = nombre
        docente.apellido = apellido
        docente.email = email
        docente.ci = ci
        docente.activo = bool(activo)
        docente.save()

        return response.Response({
            "detail": "Datos del docente actualizados correctamente.",
            "docente": {
                "id": str(docente.id),
                "nombre": docente.nombre,
                "apellido": docente.apellido,
                "nombre_completo": docente.get_full_name(),
                "email": docente.email,
                "ci": docente.ci,
                "activo": docente.activo
            }
        }, status=status.HTTP_200_OK)

    def delete(self, request, pk):
        """Desactiva al docente (soft delete) para proteger integridad referencial de cursos y ensayos"""
        try:
            docente = Usuario.objects.get(pk=pk, rol__nombre="DOCENTE")
        except Usuario.DoesNotExist:
            return response.Response(
                {"detail": "Docente no encontrado."},
                status=status.HTTP_404_NOT_FOUND
            )

        docente.activo = False
        docente.save()
        return response.Response(
            {"detail": f"Docente '{docente.get_full_name()}' desactivado correctamente."},
            status=status.HTTP_200_OK
        )


class AdminDocenteResetPasswordAPIView(views.APIView):
    permission_classes = [EsAdministrador]

    def post(self, request, pk):
        """Genera y asigna una nueva contraseña temporal a un docente"""
        try:
            docente = Usuario.objects.get(pk=pk, rol__nombre="DOCENTE")
        except Usuario.DoesNotExist:
            return response.Response(
                {"detail": "Docente no encontrado."},
                status=status.HTTP_404_NOT_FOUND
            )

        nueva_password = request.data.get("password", "").strip() or generar_password_temporal()
        docente.set_password(nueva_password)
        docente.save()

        try:
            asunto = "CETI • Restablecimiento de Contraseña (Docente)"
            cuerpo = (
                f"Estimado/a {docente.get_full_name()},\n\n"
                f"El administrador del sistema ha restablecido su contraseña de acceso CETI.\n\n"
                f"Nueva contraseña temporal: {nueva_password}\n\n"
                f"Por favor ingrese al sistema para actualizar su clave.\n\n"
                f"Atentamente,\n"
                f"Administración CETI"
            )
            sender_email = getattr(settings, "EMAIL_HOST_USER", None) or getattr(settings, "DEFAULT_FROM_EMAIL", "soporte@ceti.edu")
            send_mail(asunto, cuerpo, sender_email, [docente.email], fail_silently=True)
        except Exception as e:
            print(f"[Error enviando reset de contraseña docente]: {e}")

        return response.Response({
            "detail": f"Contraseña restablecida exitosamente para {docente.get_full_name()}.",
            "nueva_password": nueva_password
        }, status=status.HTTP_200_OK)


class AdminCursosAsignarDocenteAPIView(views.APIView):
    permission_classes = [EsAdministrador]

    def post(self, request):
        """Asigna o reasigna un curso/paralelo a un docente"""
        curso_id = request.data.get("curso_id")
        docente_id = request.data.get("docente_id")

        if not curso_id or not docente_id:
            return response.Response(
                {"detail": "Los campos 'curso_id' y 'docente_id' son requeridos."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            curso = Paralelo.objects.get(pk=curso_id)
        except Paralelo.DoesNotExist:
            return response.Response({"detail": "Curso/Paralelo no encontrado."}, status=status.HTTP_404_NOT_FOUND)

        try:
            docente = Usuario.objects.get(pk=docente_id, rol__nombre="DOCENTE")
        except Usuario.DoesNotExist:
            return response.Response({"detail": "Docente no encontrado."}, status=status.HTTP_404_NOT_FOUND)

        curso.docente = docente
        curso.save()

        return response.Response({
            "detail": f"Curso '{curso.nombre}' asignado correctamente a {docente.get_full_name()}.",
            "curso": {
                "id": str(curso.id),
                "nombre": curso.nombre,
                "nivel_mcer": curso.nivel_mcer,
                "modalidad": curso.modalidad,
                "bimestre": curso.bimestre,
                "mes": curso.mes,
                "horario": curso.horario or "07:00 - 08:30",
                "dias": curso.dias or "Lunes a Viernes",
                "docente_id": str(docente.id),
                "docente_nombre": docente.get_full_name()
            }
        }, status=status.HTTP_200_OK)


class AdminEstadisticasAPIView(views.APIView):
    permission_classes = [EsAdministrador]

    def get(self, request):
        """Obtiene métricas y estadísticas globales para el panel de administración"""
        total_docentes = Usuario.objects.filter(rol__nombre="DOCENTE").count()
        docentes_activos = Usuario.objects.filter(rol__nombre="DOCENTE", activo=True).count()

        cursos_qs = Paralelo.objects.all()
        total_cursos = cursos_qs.count()
        cursos_regulares = cursos_qs.filter(modalidad="REGULAR").count()
        cursos_acelerados = cursos_qs.filter(modalidad="ACELERADO").count()

        # Desglose por bimestre
        bimestres = ["Bimestre I", "Bimestre II", "Bimestre III", "Bimestre IV", "Bimestre V", "Bimestre VI"]
        distribucion_bimestres = []
        for b in bimestres:
            reg = cursos_qs.filter(bimestre=b, modalidad="REGULAR").count()
            acel = cursos_qs.filter(bimestre=b, modalidad="ACELERADO").count()
            distribucion_bimestres.append({
                "bimestre": b,
                "regulares": reg,
                "acelerados": acel,
                "total": reg + acel
            })

        # Estudiantes inscritos totales
        with connection.cursor() as cursor:
            cursor.execute("SELECT COUNT(DISTINCT estudiante_id) FROM estudiantes_paralelos;")
            row = cursor.fetchone()
            total_estudiantes = row[0] if row else 0

        total_consignas = Consigna.objects.count()
        total_ensayos = Ensayo.objects.count()
        total_evaluaciones = Evaluacion.objects.count()

        return response.Response({
            "total_docentes": total_docentes,
            "docentes_activos": docentes_activos,
            "total_cursos_6_1": total_cursos,
            "cursos_regulares": cursos_regulares,
            "cursos_acelerados": cursos_acelerados,
            "total_estudiantes": total_estudiantes,
            "total_consignas": total_consignas,
            "total_ensayos": total_ensayos,
            "total_evaluaciones": total_evaluaciones,
            "distribucion_bimestres": distribucion_bimestres,
            "nivel_enfocado": "Nivel 6.1 (Equivalente B2 MCER)"
        }, status=status.HTTP_200_OK)
