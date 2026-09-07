import re
import unicodedata
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db import connection
from usuarios.permissions import EsDocente, EsDocenteOEstudianteLectura
from usuarios.models import Usuario, Rol
from .models import Consigna, Grupo, Rubrica, PeriodoAcademico
from .serializers import ConsignaSerializer, GrupoSerializer, PeriodoAcademicoSerializer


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


class PeriodoAcademicoViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = PeriodoAcademico.objects.filter(activo=True)
    serializer_class = PeriodoAcademicoSerializer
    permission_classes = [EsDocenteOEstudianteLectura]


class GrupoViewSet(viewsets.ModelViewSet):
    serializer_class = GrupoSerializer
    permission_classes = [EsDocenteOEstudianteLectura]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated or not user.rol:
            return Grupo.objects.none()

        if user.rol.nombre == "DOCENTE":
            return Grupo.objects.filter(docente=user).order_by('-creado_en')
        elif user.rol.nombre == "ESTUDIANTE":
            with connection.cursor() as cursor:
                cursor.execute("SELECT grupo_id FROM estudiantes_grupos WHERE estudiante_id = %s;", [str(user.id)])
                grupo_ids = [str(r[0]) for r in cursor.fetchall()]
            return Grupo.objects.filter(id__in=grupo_ids).order_by('-creado_en')
        return Grupo.objects.none()

    def perform_create(self, serializer):
        user = self.request.user
        periodo = serializer.validated_data.get('periodo')
        if not periodo:
            periodo = PeriodoAcademico.objects.filter(activo=True).first()
        serializer.save(docente=user, periodo=periodo)

    @action(detail=True, methods=['get', 'post'], url_path='estudiantes')
    def gestionar_estudiantes(self, request, pk=None):
        grupo = self.get_object()

        # GET: Listar estudiantes inscritos en el curso leyendo la columna 'ci' directamente
        if request.method == 'GET':
            with connection.cursor() as cursor:
                cursor.execute("""
                    SELECT u.id, u.nombre, u.apellido, u.email, u.activo, eg.fecha_inscripcion, u.ci
                    FROM estudiantes_grupos eg
                    JOIN usuarios u ON eg.estudiante_id = u.id
                    WHERE eg.grupo_id = %s
                    ORDER BY u.apellido, u.nombre;
                """, [str(grupo.id)])
                rows = cursor.fetchall()
                data = []
                for r in rows:
                    email_val = r[3] or ''
                    user_login = email_val.split('@')[0]
                    ci_val = r[6]
                    
                    data.append({
                        'id': str(r[0]),
                        'nombre': r[1],
                        'apellido': r[2],
                        'email': email_val,
                        'username': user_login,
                        'ci': str(ci_val) if ci_val is not None else '',
                        'activo': r[4],
                        'fecha_inscripcion': r[5].isoformat() if r[5] else None
                    })
            return Response(data)

        # POST: Crear/Agregar estudiante al curso guardando el campo 'ci' en la tabla 'usuarios'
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

            ci_int = int(ci_input) if ci_input.isdigit() else None

            # Generar usuario automático: primeras letras de nombre + 3 números del CI
            username_generado = generar_username_estudiante(nombre, ci_input)
            email_final = email_custom if email_custom else f"{username_generado}@ceti.edu"

            rol_estudiante, _ = Rol.objects.get_or_create(nombre='ESTUDIANTE')

            # Buscar si el estudiante ya existe por CI o email
            estudiante = None
            if ci_int:
                estudiante = Usuario.objects.filter(ci=ci_int).first()
            if not estudiante:
                estudiante = Usuario.objects.filter(email__iexact=email_final).first()

            if not estudiante:
                # Crear nuevo estudiante en la tabla 'usuarios' con la columna 'ci'
                estudiante = Usuario.objects.create_user(
                    email=email_final,
                    password='test1234',
                    nombre=nombre,
                    apellido=apellido,
                    ci=ci_int,
                    rol=rol_estudiante
                )
            else:
                # Actualizar datos existentes
                estudiante.nombre = nombre
                estudiante.apellido = apellido
                if ci_int:
                    estudiante.ci = ci_int
                estudiante.save()

            # Matricular en la tabla estudiantes_grupos
            with connection.cursor() as cursor:
                cursor.execute("""
                    SELECT 1 FROM estudiantes_grupos 
                    WHERE estudiante_id = %s AND grupo_id = %s;
                """, [str(estudiante.id), str(grupo.id)])
                
                if cursor.fetchone():
                    return Response({'detail': 'El estudiante ya se encuentra agregado en este curso.'}, status=status.HTTP_400_BAD_REQUEST)

                cursor.execute("""
                    INSERT INTO estudiantes_grupos (estudiante_id, grupo_id, fecha_inscripcion)
                    VALUES (%s, %s, NOW());
                """, [str(estudiante.id), str(grupo.id)])

            return Response({
                'id': str(estudiante.id),
                'nombre': estudiante.nombre,
                'apellido': estudiante.apellido,
                'email': estudiante.email,
                'username': username_generado,
                'ci': str(ci_int) if ci_int is not None else ci_input,
                'activo': estudiante.activo,
                'fecha_inscripcion': None
            }, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['delete'], url_path='estudiantes/(?P<estudiante_id>[^/.]+)')
    def desmatricular_estudiante(self, request, pk=None, estudiante_id=None):
        if request.user.rol.nombre != 'DOCENTE':
            return Response({'detail': 'No tiene permisos para quitar estudiantes.'}, status=status.HTTP_403_FORBIDDEN)

        grupo = self.get_object()
        with connection.cursor() as cursor:
            cursor.execute("""
                DELETE FROM estudiantes_grupos 
                WHERE grupo_id = %s AND estudiante_id = %s;
            """, [str(grupo.id), str(estudiante_id)])
            
            if cursor.rowcount == 0:
                return Response({'detail': 'Estudiante no encontrado en este curso.'}, status=status.HTTP_404_NOT_FOUND)

        return Response({'detail': 'Estudiante quitado del curso correctamente.'}, status=status.HTTP_200_OK)


class ConsignaViewSet(viewsets.ModelViewSet):
    serializer_class = ConsignaSerializer
    permission_classes = [EsDocenteOEstudianteLectura]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated or not user.rol:
            return Consigna.objects.none()

        if user.rol.nombre == "DOCENTE":
            return Consigna.objects.filter(grupo__docente=user).order_by('-fecha_creacion')
        elif user.rol.nombre == "ESTUDIANTE":
            with connection.cursor() as cursor:
                cursor.execute("SELECT grupo_id FROM estudiantes_grupos WHERE estudiante_id = %s;", [str(user.id)])
                grupo_ids = [str(r[0]) for r in cursor.fetchall()]
            return Consigna.objects.filter(grupo_id__in=grupo_ids).order_by('-fecha_creacion')
        return Consigna.objects.none()

    def perform_create(self, serializer):
        user = self.request.user
        grupo = serializer.validated_data.get('grupo')
        rubrica = serializer.validated_data.get('rubrica')

        if not grupo:
            grupo = Grupo.objects.filter(docente=user, activo=True).first()

        if not rubrica:
            rubrica = Rubrica.objects.filter(activa=True).first()

        serializer.save(grupo=grupo, rubrica=rubrica)
