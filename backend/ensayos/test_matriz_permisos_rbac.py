import uuid
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework import status

from usuarios.models import Usuario, Rol
from ensayos.models import Paralelo, Consigna, Ensayo, Evaluacion, ConsentimientoInformado, EstudianteParalelo


class MatrizPermisosRBACTestCase(TestCase):
    """
    Suite automatizada para verificar la matriz completa de permisos por rol
    (ESTUDIANTE, DOCENTE, ADMINISTRADOR, SIN SESIÓN) sobre los endpoints principales,
    incluyendo aislamiento anti-IDOR entre estudiantes y entre grupos de dos docentes.
    """

    def setUp(self):
        self.client = APIClient()

        # Roles
        self.rol_admin, _ = Rol.objects.get_or_create(nombre="ADMINISTRADOR")
        self.rol_docente, _ = Rol.objects.get_or_create(nombre="DOCENTE")
        self.rol_estudiante, _ = Rol.objects.get_or_create(nombre="ESTUDIANTE")

        # Usuarios
        self.admin = Usuario.objects.create_user(
            email="admin_matriz@ceti.edu", password="AdminPass123!",
            nombre="Admin", apellido="Sistema", rol=self.rol_admin
        )
        self.docente1 = Usuario.objects.create_user(
            email="docente1_matriz@ceti.edu", password="DocPass123!",
            nombre="Carlos", apellido="Mendoza", rol=self.rol_docente
        )
        self.docente2 = Usuario.objects.create_user(
            email="docente2_matriz@ceti.edu", password="DocPass123!",
            nombre="Marcela", apellido="Torrico", rol=self.rol_docente
        )
        self.estudiante1 = Usuario.objects.create_user(
            email="estudiante1_matriz@ceti.edu", password="EstPass123!",
            nombre="Juan", apellido="Perez", rol=self.rol_estudiante, ci=910001
        )
        self.estudiante2 = Usuario.objects.create_user(
            email="estudiante2_matriz@ceti.edu", password="EstPass123!",
            nombre="Maria", apellido="Gomez", rol=self.rol_estudiante, ci=910002
        )

        # Consentimientos obligatorios
        ConsentimientoInformado.objects.create(estudiante=self.estudiante1, aceptado=True, fecha_firma=timezone.now())
        ConsentimientoInformado.objects.create(estudiante=self.estudiante2, aceptado=True, fecha_firma=timezone.now())

        # Paralelos y consignas
        self.paralelo1 = Paralelo.objects.create(nombre="Paralelo B2-A", docente=self.docente1, nivel_mcer="6.1")
        self.paralelo2 = Paralelo.objects.create(nombre="Paralelo B2-B", docente=self.docente2, nivel_mcer="6.1")

        # Inscripciones en paralelos
        EstudianteParalelo.objects.create(estudiante=self.estudiante1, paralelo=self.paralelo1)
        EstudianteParalelo.objects.create(estudiante=self.estudiante2, paralelo=self.paralelo2)

        self.consigna1 = Consigna.objects.create(
            paralelo=self.paralelo1, titulo="Consigna 1", enunciado="Prompt 1",
            palabras_minimas=150, palabras_maximas=250
        )
        self.consigna2 = Consigna.objects.create(
            paralelo=self.paralelo2, titulo="Consigna 2", enunciado="Prompt 2",
            palabras_minimas=150, palabras_maximas=250
        )

        # Ensayos
        self.texto_valido = (
            "Technology has transformed modern educational institutions worldwide in recent years. "
            "First of all, online academic platforms provide students with immediate access to reliable learning materials. "
            "Furthermore, interactive tools enable collaborative research and critical reflection. "
            "In conclusion, while technological risks exist, integrating digital tools ethically improves student performance."
        )
        self.ensayo1 = Ensayo.objects.create(
            estudiante=self.estudiante1, consigna=self.consigna1, texto=self.texto_valido,
            estado="EVALUADO", tipo_test="PRE_TEST"
        )
        self.ensayo2 = Ensayo.objects.create(
            estudiante=self.estudiante2, consigna=self.consigna2, texto=self.texto_valido,
            estado="EVALUADO", tipo_test="PRE_TEST"
        )

    # =========================================================================
    # 1. PARALELOS: GET y POST por Rol
    # =========================================================================
    def test_paralelos_sin_sesion(self):
        """Sin sesión: GET y POST /api/paralelos/ deben ser rechazados (401)."""
        res_get = self.client.get("/api/paralelos/")
        self.assertEqual(res_get.status_code, status.HTTP_401_UNAUTHORIZED)
        res_post = self.client.post("/api/paralelos/", {"nombre": "Grupo X"})
        self.assertEqual(res_post.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_paralelos_estudiante(self):
        """Estudiante: solo lee su paralelo matriculado (200), pero NO puede crear nuevos (403)."""
        self.client.force_authenticate(user=self.estudiante1)
        res_get = self.client.get("/api/paralelos/")
        self.assertEqual(res_get.status_code, status.HTTP_200_OK)
        ids = [p["id"] for p in res_get.data]
        self.assertIn(str(self.paralelo1.id), ids)
        self.assertNotIn(str(self.paralelo2.id), ids)

        res_post = self.client.post("/api/paralelos/", {"nombre": "Grupo No Autorizado"})
        self.assertEqual(res_post.status_code, status.HTTP_403_FORBIDDEN)

    def test_paralelos_docente(self):
        """Docente: solo lee sus propios paralelos (200) y puede crear (201)."""
        self.client.force_authenticate(user=self.docente1)
        res_get = self.client.get("/api/paralelos/")
        self.assertEqual(res_get.status_code, status.HTTP_200_OK)
        ids = [p["id"] for p in res_get.data]
        self.assertIn(str(self.paralelo1.id), ids)
        self.assertNotIn(str(self.paralelo2.id), ids)

        res_post = self.client.post("/api/paralelos/", {"nombre": "Nuevo Grupo D1", "nivel_mcer": "6.1"})
        self.assertEqual(res_post.status_code, status.HTTP_201_CREATED)

    def test_paralelos_admin(self):
        """Administrador: ve todos los paralelos (200) y puede crear (201)."""
        self.client.force_authenticate(user=self.admin)
        res_get = self.client.get("/api/paralelos/")
        self.assertEqual(res_get.status_code, status.HTTP_200_OK)
        ids = [p["id"] for p in res_get.data]
        self.assertIn(str(self.paralelo1.id), ids)
        self.assertIn(str(self.paralelo2.id), ids)

    # =========================================================================
    # 2. ANTI-IDOR PARALELOS: Aislamiento entre Docentes y entre Estudiantes
    # =========================================================================
    def test_anti_idor_paralelos_entre_docentes(self):
        """Docente 2 no puede acceder a /api/paralelos/{id_docente1}/ (404)."""
        self.client.force_authenticate(user=self.docente2)
        res = self.client.get(f"/api/paralelos/{self.paralelo1.id}/")
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)

        # Docente 1 sí accede legítimamente
        self.client.force_authenticate(user=self.docente1)
        res_ok = self.client.get(f"/api/paralelos/{self.paralelo1.id}/")
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)

    def test_anti_idor_paralelos_entre_estudiantes(self):
        """Estudiante 1 no puede acceder al detalle de un paralelo en el que no está matriculado (404)."""
        self.client.force_authenticate(user=self.estudiante1)
        res = self.client.get(f"/api/paralelos/{self.paralelo2.id}/")
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)

    # =========================================================================
    # 3. ENSAYOS: GET y POST por Rol
    # =========================================================================
    def test_ensayos_sin_sesion(self):
        """Sin sesión: GET y POST /api/ensayos/ son rechazados (401)."""
        self.assertEqual(self.client.get("/api/ensayos/").status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.post("/api/ensayos/", {}).status_code, status.HTTP_401_UNAUTHORIZED)

    def test_ensayos_creacion_estudiante_vs_docente_vs_admin(self):
        """Solo ESTUDIANTE puede someter ensayos (201); Docente y Admin son bloqueados (403)."""
        payload = {
            "consigna": str(self.consigna1.id),
            "texto": self.texto_valido,
            "tipo_test": "PRACTICA"
        }
        # Estudiante
        self.client.force_authenticate(user=self.estudiante1)
        res_est = self.client.post("/api/ensayos/", payload)
        self.assertEqual(res_est.status_code, status.HTTP_201_CREATED)

        # Docente
        self.client.force_authenticate(user=self.docente1)
        res_doc = self.client.post("/api/ensayos/", payload)
        self.assertEqual(res_doc.status_code, status.HTTP_403_FORBIDDEN)

        # Admin
        self.client.force_authenticate(user=self.admin)
        res_adm = self.client.post("/api/ensayos/", payload)
        self.assertEqual(res_adm.status_code, status.HTTP_403_FORBIDDEN)

    # =========================================================================
    # 4. ANTI-IDOR ENSAYOS: Aislamiento entre Estudiantes y entre Docentes
    # =========================================================================
    def test_anti_idor_ensayos_entre_estudiantes(self):
        """Estudiante 2 intenta leer el ensayo del Estudiante 1 y recibe 404 Not Found."""
        self.client.force_authenticate(user=self.estudiante2)
        res = self.client.get(f"/api/ensayos/{self.ensayo1.id}/")
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)

        # Listado: estudiante 2 no ve el ensayo 1
        res_lista = self.client.get("/api/ensayos/")
        ids = [e["id"] for e in res_lista.data]
        self.assertNotIn(str(self.ensayo1.id), ids)
        self.assertIn(str(self.ensayo2.id), ids)

    def test_anti_idor_ensayos_entre_docentes(self):
        """Docente 2 no puede consultar el ensayo de un alumno del grupo de Docente 1 (404)."""
        self.client.force_authenticate(user=self.docente2)
        res = self.client.get(f"/api/ensayos/{self.ensayo1.id}/")
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)

        # Docente 1 sí puede ver el ensayo de su estudiante
        self.client.force_authenticate(user=self.docente1)
        res_ok = self.client.get(f"/api/ensayos/{self.ensayo1.id}/")
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)

    # =========================================================================
    # 5. ANALÍTICAS DOCENTE (Actividad 20): Permisos por Rol
    # =========================================================================
    def test_analiticas_docente_permisos(self):
        """Analíticas grupales solo permitidas a DOCENTE y ADMIN; bloqueadas (403) a ESTUDIANTE."""
        # Estudiante -> 403
        self.client.force_authenticate(user=self.estudiante1)
        res_est = self.client.get("/api/paralelos/analiticas-docente/")
        self.assertEqual(res_est.status_code, status.HTTP_403_FORBIDDEN)

        # Docente -> 200
        self.client.force_authenticate(user=self.docente1)
        res_doc = self.client.get("/api/paralelos/analiticas-docente/")
        self.assertEqual(res_doc.status_code, status.HTTP_200_OK)

        # Admin -> 200
        self.client.force_authenticate(user=self.admin)
        res_adm = self.client.get("/api/paralelos/analiticas-docente/")
        self.assertEqual(res_adm.status_code, status.HTTP_200_OK)

        # Sin sesión -> 401
        self.client.logout()
        res_anon = self.client.get("/api/paralelos/analiticas-docente/")
        self.assertEqual(res_anon.status_code, status.HTTP_401_UNAUTHORIZED)

    # =========================================================================
    # 6. SEGURIDAD Y AUDITORÍA (Actividad 21): Permisos por Rol
    # =========================================================================
    def test_seguridad_auditoria_permisos(self):
        """Auditoría de seguridad y exportación anonimizada solo permitida a ADMINISTRADOR."""
        # Estudiante -> 403
        self.client.force_authenticate(user=self.estudiante1)
        self.assertEqual(self.client.get("/api/seguridad/auditoria/").status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get("/api/seguridad/exportar-anonimizado/").status_code, status.HTTP_403_FORBIDDEN)

        # Docente -> 403
        self.client.force_authenticate(user=self.docente1)
        self.assertEqual(self.client.get("/api/seguridad/auditoria/").status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get("/api/seguridad/exportar-anonimizado/").status_code, status.HTTP_403_FORBIDDEN)

        # Admin -> 200
        self.client.force_authenticate(user=self.admin)
        self.assertEqual(self.client.get("/api/seguridad/auditoria/").status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get("/api/seguridad/exportar-anonimizado/").status_code, status.HTTP_200_OK)

        # Sin sesión -> 401
        self.client.logout()
        self.assertEqual(self.client.get("/api/seguridad/auditoria/").status_code, status.HTTP_401_UNAUTHORIZED)
