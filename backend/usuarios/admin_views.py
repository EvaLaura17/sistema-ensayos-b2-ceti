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
        """Crea un nuevo docente o habilita a un usuario existente con rol docente con credenciales automáticas o personalizadas"""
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

        ci = int(ci_str) if (ci_str and ci_str.isdigit()) else None

        # 1. Verificar si el usuario ya existe por correo o por C.I.
        user_con_email = Usuario.objects.filter(email__iexact=email).first()
        user_con_ci = Usuario.objects.filter(ci=ci).first() if ci else None

        if user_con_email and user_con_ci and user_con_email.id != user_con_ci.id:
            return response.Response(
                {"detail": f"El correo '{email}' y el C.I. '{ci}' pertenecen a usuarios distintos en el sistema."},
                status=status.HTTP_400_BAD_REQUEST
            )

        usuario_existente = user_con_email or user_con_ci
        rol_docente, _ = Rol.objects.get_or_create(id=2, defaults={"nombre": "DOCENTE", "descripcion": "Profesor del CETI"})

        es_nuevo_docente = False
        password_generada = None

        if usuario_existente:
            # Usuario existente: se preserva su cuenta y contraseña actual
            docente = usuario_existente
            docente.nombre = nombre
            docente.apellido = apellido
            docente.email = email
            if ci is not None:
                docente.ci = ci
            docente.rol = rol_docente
            docente.activo = True

            # Solo se cambia contraseña si se ingresó explícitamente una nueva en el formulario
            if password:
                docente.set_password(password)
                password_generada = password
            # Si no se pasó contraseña, se preserva la actual
            docente.save()
        else:
            # Nuevo docente: se crea usuario y se genera contraseña temporal si no se especificó una
            es_nuevo_docente = True
            password_generada = password if password else generar_password_temporal()
            docente = Usuario.objects.create_user(
                email=email,
                password=password_generada,
                nombre=nombre,
                apellido=apellido,
                ci=ci,
                rol=rol_docente
            )

        # Enviar correo informativo formal por Gmail
        email_enviado = False
        try:
            if es_nuevo_docente or password:
                asunto = "EssayCoach • Welcome to the Platform (Teacher Account)"
                cuerpo = (
                    f"Dear {docente.get_full_name()},\n\n"
                    f"Your TEACHER account has been activated on \"EssayCoach, Sistema de Evaluación de ensayos B2\" (CETI - Univalle).\n\n"
                    f"Your login credentials are:\n"
                    f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n"
                    f"• Email / Username: {docente.email}\n"
                    f"• ID (C.I.): {docente.ci or 'Not registered'}\n"
                    f"• Temporary Password: {password_generada}\n"
                    f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n"
                    f"You may log in to the platform and update your password from your profile settings at any time.\n\n"
                    f"Best regards,\n"
                    f"EssayCoach Academic Administration\n"
                    f"Centro de Enseñanza y Traducción de Idiomas (CETI)\n"
                    f"Universidad Privada del Valle"
                )
            else:
                asunto = "EssayCoach • Teacher Role Activated"
                cuerpo = (
                    f"Dear {docente.get_full_name()},\n\n"
                    f"The TEACHER role has been assigned to your account on \"EssayCoach, Sistema de Evaluación de ensayos B2\" (CETI - Univalle).\n\n"
                    f"Your access details:\n"
                    f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n"
                    f"• Email: {docente.email}\n"
                    f"• ID (C.I.): {docente.ci or 'Not registered'}\n"
                    f"• Password: Your current active password\n"
                    f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n"
                    f"If you do not remember your password, you can reset it anytime from the login screen using your email.\n\n"
                    f"Best regards,\n"
                    f"EssayCoach Academic Administration\n"
                    f"Centro de Enseñanza y Traducción de Idiomas (CETI)\n"
                    f"Universidad Privada del Valle"
                )

            sender_email = getattr(settings, "EMAIL_HOST_USER", None) or getattr(settings, "DEFAULT_FROM_EMAIL", "soporte@ceti.edu")
            send_mail(asunto, cuerpo, sender_email, [docente.email], fail_silently=False)
            email_enviado = True
            print(f"[CETI Registro Docente] Correo enviado a {docente.email}")
        except Exception as e:
            print(f"[Error enviando credenciales docente por correo]: {e}")
            email_enviado = False

        detalle_msg = (
            f"Docente '{docente.get_full_name()}' creado exitosamente."
            if es_nuevo_docente
            else f"Docente '{docente.get_full_name()}' actualizado (se conservó su contraseña actual)."
        )

        return response.Response({
            "detail": detalle_msg,
            "es_nuevo": es_nuevo_docente,
            "email_enviado": email_enviado,
            "docente": {
                "id": str(docente.id),
                "nombre": docente.nombre,
                "apellido": docente.apellido,
                "nombre_completo": docente.get_full_name(),
                "email": docente.email,
                "ci": docente.ci,
                "password_inicial": password_generada,
                "es_nuevo": es_nuevo_docente,
                "activo": docente.activo
            }
        }, status=status.HTTP_201_CREATED if es_nuevo_docente else status.HTTP_200_OK)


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
            asunto = "EssayCoach • Password Reset (Teacher Account)"
            cuerpo = (
                f"Dear {docente.get_full_name()},\n\n"
                f"The platform administrator has reset your password on \"EssayCoach, Sistema de Evaluación de ensayos B2\".\n\n"
                f"Your new temporary password is: {nueva_password}\n\n"
                f"Please log in and update your password in your profile settings.\n\n"
                f"Best regards,\n"
                f"EssayCoach Academic Administration\n"
                f"Centro de Enseñanza y Traducción de Idiomas (CETI)\n"
                f"Universidad Privada del Valle"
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
