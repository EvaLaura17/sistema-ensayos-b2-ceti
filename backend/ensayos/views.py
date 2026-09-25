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
from usuarios.permissions import EsDocente, EsEstudiante, EsDocenteOEstudianteLectura, EsDocenteOEstudianteEntrega
from usuarios.models import Usuario, Rol
from .models import Consigna, Paralelo, Ensayo
from .serializers import ConsignaSerializer, ParaleloSerializer, EnsayoSerializer


def generar_password_temporal():
    """
    Genera una contraseña temporal segura y legible, ej: Ceti-9k4w2m
    """
    caracteres = "23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ"
    codigo = "".join(secrets.choice(caracteres) for _ in range(6))
    return f"Ceti-{codigo}"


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
    permission_classes = [EsDocenteOEstudianteLectura]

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

    @action(detail=True, methods=['get', 'post'], url_path='estudiantes')
    def gestionar_estudiantes(self, request, pk=None):
        paralelo = self.get_object()

        # GET: Listar estudiantes inscritos en el paralelo leyendo la columna 'ci' directamente
        if request.method == 'GET':
            with connection.cursor() as cursor:
                cursor.execute("""
                    SELECT u.id, u.nombre, u.apellido, u.email, u.activo, ep.fecha_inscripcion, u.ci
                    FROM estudiantes_paralelos ep
                    JOIN usuarios u ON ep.estudiante_id = u.id
                    WHERE ep.paralelo_id = %s
                    ORDER BY u.apellido, u.nombre;
                """, [str(paralelo.id)])
                rows = cursor.fetchall()
                data = []
                for r in rows:
                    nombre_val = r[1] or ''
                    email_val = r[3] or ''
                    ci_val = r[6]
                    user_login = generar_username_estudiante(nombre_val, ci_val) if (nombre_val and ci_val is not None) else (email_val.split('@')[0] if email_val else '')
                    
                    data.append({
                        'id': str(r[0]),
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
            es_nuevo_usuario = False
            temp_password = None

            # 3. Obtener o Crear el Estudiante
            if user_con_ci:
                estudiante = user_con_ci
                estudiante.nombre = nombre
                estudiante.apellido = apellido
                estudiante.email = email_custom
                estudiante.activo = True
                # Preservar contraseña existente (no se sobreescribe)
                estudiante.save()
            elif user_con_email:
                estudiante = user_con_email
                estudiante.nombre = nombre
                estudiante.apellido = apellido
                if ci_int is not None:
                    estudiante.ci = ci_int
                estudiante.activo = True
                # Preservar contraseña existente (no se sobreescribe)
                estudiante.save()
            else:
                es_nuevo_usuario = True
                temp_password = generar_password_temporal()
                estudiante = Usuario(
                    nombre=nombre,
                    apellido=apellido,
                    email=email_custom,
                    ci=ci_int,
                    rol=rol_estudiante,
                    activo=True
                )
                estudiante.set_password(temp_password)
                estudiante.save()

            # 4. Matricular en la tabla estudiantes_paralelos si no está inscrito
            with connection.cursor() as cursor:
                cursor.execute("""
                    INSERT INTO estudiantes_paralelos (estudiante_id, paralelo_id, fecha_inscripcion)
                    VALUES (%s, %s, CURRENT_TIMESTAMP)
                    ON CONFLICT (estudiante_id, paralelo_id) DO NOTHING;
                """, [str(estudiante.id), str(paralelo.id)])

            # 5. Enviar correo formal con credenciales (nuevo) o confirmación de inscripción (existente)
            email_enviado = False
            email_destinatario = estudiante.email
            if email_destinatario:
                if es_nuevo_usuario:
                    asunto = f"CETI • Acceso a la Plataforma de Ensayos ({paralelo.nombre})"
                    mensaje = (
                        f"Estimado/a {estudiante.get_full_name()},\n\n"
                        f"Has sido registrado/a en el Sistema Web de Evaluación de Ensayos en Inglés (Nivel B2) "
                        f"del Centro de Enseñanza y Traducción de Idiomas (CETI) - Univalle.\n\n"
                        f"Tus datos de acceso iniciales son:\n"
                        f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n"
                        f"👤 Usuario de acceso: {username_generado} (o con tu C.I.: {ci_input})\n"
                        f"📧 Correo registrado: {email_destinatario}\n"
                        f"🔑 Contraseña Temporal: {temp_password}\n"
                        f"👥 Paralelo: {paralelo.nombre} ({paralelo.nivel_mcer})\n"
                        f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n"
                        f"Instrucciones de primer ingreso:\n"
                        f"1. Accede a la plataforma web de Ensayos CETI.\n"
                        f"2. Inicia sesión con tu C.I. o Usuario y la Contraseña Temporal indicada arriba.\n"
                        f"3. Por seguridad, te recomendamos cambiar tu contraseña temporal desde tu panel de estudiante o mediante la opción de restablecimiento.\n\n"
                        f"Atentamente,\n"
                        f"Centro de Enseñanza y Traducción de Idiomas (CETI)\n"
                        f"Universidad Privada del Valle"
                    )
                else:
                    asunto = f"CETI • Inscripción al Paralelo ({paralelo.nombre})"
                    mensaje = (
                        f"Estimado/a {estudiante.get_full_name()},\n\n"
                        f"Has sido inscrito/a en el paralelo {paralelo.nombre} ({paralelo.nivel_mcer}) "
                        f"en el Sistema Web de Evaluación de Ensayos en Inglés (CETI - Univalle).\n\n"
                        f"Tus datos de acceso a la plataforma son:\n"
                        f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n"
                        f"👤 Usuario de acceso: {username_generado} (o con tu C.I.: {estudiante.ci or ci_input})\n"
                        f"📧 Correo registrado: {email_destinatario}\n"
                        f"🔑 Contraseña: Tu contraseña actual (continúa usando la clave que ya tenías registrada)\n"
                        f"👥 Paralelo: {paralelo.nombre} ({paralelo.nivel_mcer})\n"
                        f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n"
                        f"Si no recuerdas tu contraseña, puedes recuperarla fácilmente usando la opción '¿Olvidaste tu contraseña?' en la pantalla de inicio de sesión.\n\n"
                        f"Atentamente,\n"
                        f"Centro de Enseñanza y Traducción de Idiomas (CETI)\n"
                        f"Universidad Privada del Valle"
                    )

                sender_email = getattr(settings, "EMAIL_HOST_USER", None) or getattr(settings, "DEFAULT_FROM_EMAIL", "soporte@ceti.edu")
                try:
                    send_mail(
                        subject=asunto,
                        message=mensaje,
                        from_email=sender_email,
                        recipient_list=[email_destinatario],
                        fail_silently=False
                    )
                    email_enviado = True
                    print(f"[CETI Registro Estudiante] Correo enviado a {email_destinatario}")
                except Exception as err_mail:
                    print(f"[Error Envío Correo CETI Registro]: {err_mail}")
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
                estudiante.set_password(temp_password)

                # Enviar correo con la nueva contraseña
                asunto = f"CETI • Nuevas Credenciales de Acceso ({paralelo.nombre})"
                username_actualizado = generar_username_estudiante(nombre, str(estudiante.ci or ci_input))
                mensaje = (
                    f"Estimado/a {estudiante.get_full_name()},\n\n"
                    f"Se han actualizado tus datos de acceso al Sistema de Ensayos B2 (CETI - Univalle):\n\n"
                    f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n"
                    f"👤 Usuario de acceso: {username_actualizado} (o C.I.: {estudiante.ci or ci_input})\n"
                    f"📧 Correo: {estudiante.email}\n"
                    f"🔑 Nueva Contraseña Temporal: {temp_password}\n"
                    f"👥 Paralelo: {paralelo.nombre}\n"
                    f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n"
                    f"Inicia sesión y actualiza tu clave cuando lo desees.\n\n"
                    f"Atentamente,\nCETI - Univalle"
                )
                sender_email = getattr(settings, "EMAIL_HOST_USER", None) or getattr(settings, "DEFAULT_FROM_EMAIL", "soporte@ceti.edu")
                try:
                    send_mail(asunto, mensaje, sender_email, [estudiante.email], fail_silently=False)
                    email_enviado = True
                except Exception as e:
                    print(f"[Error Envío Correo Edición]: {e}")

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

# Alias para compatibilidad de vistas
GrupoViewSet = ParaleloViewSet


class ConsignaViewSet(viewsets.ModelViewSet):
    serializer_class = ConsignaSerializer
    permission_classes = [EsDocenteOEstudianteLectura]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated or not user.rol:
            return Consigna.objects.none()

        if user.rol.nombre == "DOCENTE":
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
    permission_classes = [EsDocenteOEstudianteEntrega]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated or not user.rol:
            return Ensayo.objects.none()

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
        Crea un ensayo garantizando atomicidad transaccional:
        validación de archivo PDF o texto directo, extracción, control de calidad y persistencia.
        """
        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        user = self.request.user
        # Respetar la fuente inferida en la validación (PDF o TEXTO_DIRECTO)
        fuente = serializer.validated_data.get('fuente', 'TEXTO_DIRECTO')
        tipo_test = serializer.validated_data.get('tipo_test', 'PRACTICA')
        if user.rol and user.rol.nombre == "ESTUDIANTE":
            serializer.save(
                estudiante=user,
                fuente=fuente,
                tipo_test=tipo_test
            )
        else:
            serializer.save(
                estudiante=user,
                fuente=fuente,
                tipo_test=tipo_test
            )

    @action(detail=False, methods=['post'], url_path='extraer-pdf')
    def extraer_pdf(self, request):
        """
        Endpoint auxiliar para carga y previsualización de texto desde un documento PDF.
        Permite al estudiante verificar el texto extraído y su calidad antes de someterlo formalmente.
        """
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

