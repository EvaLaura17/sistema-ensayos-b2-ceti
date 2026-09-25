import io
from django.test import SimpleTestCase, TestCase
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.exceptions import ValidationError
from pypdf import PdfWriter

from .pdf_service import extraer_texto_pdf, normalizar_texto_extraido
from .validators import (
    validar_archivo_pdf,
    validar_calidad_ensayo,
    detectar_caracteres_corruptos
)
from .models import Consigna


def crear_pdf_en_memoria(texto: str = None, blanco: bool = False) -> bytes:
    """
    Genera en memoria un flujo de bytes PDF válido para pruebas unitarias.
    """
    if blanco:
        writer = PdfWriter()
        writer.add_blank_page(width=300, height=300)
        buf = io.BytesIO()
        writer.write(buf)
        return buf.getvalue()

    # Documento PDF 1.4 con flujo de texto real
    texto_seguro = (texto or "Sample English essay text for testing purposes.").replace("(", "\\(").replace(")", "\\)")
    stream = f"BT /F1 12 Tf 50 700 Td ({texto_seguro}) Tj ET".encode('latin-1', 'replace')
    raw_pdf = (
        b"%%PDF-1.4\n"
        b"1 0 obj <</Type /Catalog /Pages 2 0 R>> endobj\n"
        b"2 0 obj <</Type /Pages /Kids [3 0 R] /Count 1>> endobj\n"
        b"3 0 obj <</Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources <</Font <</F1 5 0 R>>>>>> endobj\n"
        b"4 0 obj <</Length %d>> stream\n%s\nendstream\nendobj\n"
        b"5 0 obj <</Type /Font /Subtype /Type1 /BaseFont /Helvetica>> endobj\n"
        b"xref\n0 6\n0000000000 65535 f \n"
        b"trailer <</Size 6 /Root 1 0 R>>\nstartxref\n500\n%%%%EOF"
    ) % (len(stream), stream)
    return raw_pdf


class PDFServiceTests(SimpleTestCase):
    """
    Pruebas unitarias para el servicio de extracción y validación de PDF.
    """

    def test_pdf_valido_con_texto(self):
        """Un PDF válido con texto seleccionable debe extraerse y normalizarse exitosamente."""
        contenido_esperado = "This is a comprehensive essay regarding the impact of technology on society."
        pdf_bytes = crear_pdf_en_memoria(texto=contenido_esperado)
        archivo = SimpleUploadedFile(
            "ensayo.pdf",
            pdf_bytes,
            content_type="application/pdf"
        )
        
        texto_extraido = extraer_texto_pdf(archivo)
        self.assertIn("This is a comprehensive essay", texto_extraido)

    def test_pdf_escaneado_sin_texto_rechaza_con_mensaje_claro(self):
        """Un PDF escaneado (páginas sin texto digital) debe ser rechazado con mensaje explicativo."""
        pdf_bytes = crear_pdf_en_memoria(blanco=True)
        archivo = SimpleUploadedFile(
            "escaneado.pdf",
            pdf_bytes,
            content_type="application/pdf"
        )
        
        with self.assertRaises(ValidationError) as ctx:
            extraer_texto_pdf(archivo)
        
        error_dict = ctx.exception.detail
        self.assertIn("archivo_pdf", error_dict)
        self.assertIn("imagen escaneada", str(error_dict["archivo_pdf"]))

    def test_pdf_corrupto_rechaza_adecuadamente(self):
        """Un archivo con encabezado alterado o contenido binario corrupto debe fallar."""
        archivo_corrupto = SimpleUploadedFile(
            "corrupto.pdf",
            b"%PDF-1.4\nContenido binario truncado o danado sin estructura",
            content_type="application/pdf"
        )
        
        with self.assertRaises(ValidationError) as ctx:
            extraer_texto_pdf(archivo_corrupto)
        
        self.assertIn("archivo_pdf", ctx.exception.detail)

    def test_rechazo_content_type_invalido(self):
        """Rechaza archivos con content_type distinto a 'application/pdf' aunque tengan extensión .pdf."""
        archivo = SimpleUploadedFile(
            "ensayo_falso.pdf",
            b"Texto plano simulando ser pdf",
            content_type="text/plain"
        )
        
        with self.assertRaises(ValidationError) as ctx:
            validar_archivo_pdf(archivo)
        
        self.assertIn("Tipo de archivo no permitido", str(ctx.exception.detail["archivo_pdf"]))

    def test_rechazo_archivo_supera_limite_tamano(self):
        """Rechaza archivos que superan el límite configurado (por ejemplo 10MB)."""
        archivo_grande = SimpleUploadedFile("gigante.pdf", b"%PDF-dummy", content_type="application/pdf")
        archivo_grande.size = 12 * 1024 * 1024  # 12 MB
        with self.assertRaises(ValidationError) as ctx:
            validar_archivo_pdf(archivo_grande)
            
        self.assertIn("supera el tamaño máximo permitido", str(ctx.exception.detail["archivo_pdf"]))


    def test_normalizar_texto_extraido(self):
        """Verifica la limpieza de guiones de corte de línea y espacios irregulares."""
        texto_sucio = "In recent years, the rapid develop-\nment of artificial intelli-\ngence has transformed education.\x00"
        resultado = normalizar_texto_extraido(texto_sucio)
        self.assertNotIn("\x00", resultado)
        self.assertIn("development", resultado)
        self.assertIn("intelligence", resultado)

    def test_reconstruccion_parrafos_y_flujo_continuo(self):
        """Verifica que líneas cortadas por el margen del PDF se unan en párrafos fluidos y separen párrafos con doble salto."""
        texto_cortado = (
            "On the other hand, the transition toward an automated economy\n"
            "presents severe challenges for unskilled workers. Many traditional\n"
            "occupations may become obsolete.\n"
            "In conclusion, artificial intelligence should not be viewed merely as a\n"
            "threat to employment."
        )
        resultado = normalizar_texto_extraido(texto_cortado)
        parrafos = resultado.split("\n\n")
        self.assertEqual(len(parrafos), 2)
        self.assertIn("automated economy presents severe challenges", parrafos[0])
        self.assertIn("In conclusion, artificial intelligence should not be viewed merely as a threat to employment.", parrafos[1])


class ValidatorsQualityTests(SimpleTestCase):
    """
    Pruebas unitarias para el módulo de control de calidad de ensayos.
    """

    def setUp(self):
        # Generar un texto base de 160 palabras (dentro del rango estándar 150-200)
        parrafo_modelo = (
            "Learning a second language during adulthood presents unique cognitive challenges, "
            "yet modern digital tools significantly mitigate these difficulties. Students can access "
            "authentic listening materials, receive immediate feedback on grammatical accuracy, "
            "and engage in collaborative writing projects across different time zones. Furthermore, "
            "automated assessment systems provide personalized diagnostic reports that highlight specific "
            "areas for linguistic improvement, including syntactic complexity and lexical variation. "
            "Consequently, learners develop greater confidence when producing structured academic arguments. "
            "In conclusion, while traditional classroom instruction remains essential for social interaction, "
            "the strategic integration of educational technology fosters autonomous learning habits and "
            "accelerates the acquisition of proficient communicative competence in academic and professional contexts."
        )
        palabras = parrafo_modelo.split()
        # Ajustamos exactamente a 160 palabras repitiendo vocabulario estructurado
        while len(palabras) < 160:
            palabras.extend(["Moreover,", "academic", "writing", "requires", "consistent", "practice", "and", "dedication."])
        self.texto_valido_160 = " ".join(palabras[:160])
        self.assertEqual(len(self.texto_valido_160.split()), 160)

    def test_texto_dentro_del_rango_es_valido(self):
        """Un texto con 160 palabras debe ser validado con éxito (rango 150-200)."""
        resultado = validar_calidad_ensayo(self.texto_valido_160)
        self.assertTrue(resultado["valido"])
        self.assertEqual(resultado["total_palabras"], 160)

    def test_texto_demasiado_corto_rechaza_con_detalle(self):
        """Un texto con menos de 150 palabras debe ser rechazado indicando las palabras faltantes."""
        texto_corto = "This is a very short essay with only ten words total."
        with self.assertRaises(ValidationError) as ctx:
            validar_calidad_ensayo(texto_corto)
        
        self.assertIn("por debajo del mínimo requerido", str(ctx.exception.detail["texto"]))

    def test_texto_demasiado_largo_rechaza_con_detalle(self):
        """Un texto con más de 200 palabras debe ser rechazado indicando el exceso."""
        texto_largo = " ".join(["word"] * 215)
        # Nota: si son todas palabras iguales saltará primero por repetición patológica
        # Probemos con palabras diversas
        palabras_diversas = [f"argument{i}" for i in range(215)]
        texto_diverso_largo = " ".join(palabras_diversas)
        
        with self.assertRaises(ValidationError) as ctx:
            validar_calidad_ensayo(texto_diverso_largo)
            
        self.assertIn("excediendo el límite máximo permitido", str(ctx.exception.detail["texto"]))

    def test_deteccion_caracteres_corruptos_mojibake(self):
        """Detecta y rechaza caracteres de reemplazo unicode \ufffd y caracteres nulos."""
        texto_mojibake = self.texto_valido_160 + " Corrupt text with \ufffd\ufffd and \x00 characters."
        
        with self.assertRaises(ValidationError) as ctx:
            validar_calidad_ensayo(texto_mojibake)
            
        self.assertIn("caracteres corruptos", str(ctx.exception.detail["texto"]))

    def test_deteccion_repeticion_patologica(self):
        """Detecta textos basura generados por repetición constante de la misma palabra."""
        # Un texto de 160 palabras donde el 80% es la misma palabra
        texto_repetitivo = " ".join(["artificial"] * 100 + ["intelligence", "is", "a", "topic", "today"] * 12)
        
        with self.assertRaises(ValidationError) as ctx:
            validar_calidad_ensayo(texto_repetitivo)
            
        self.assertIn("patrón excesivamente repetitivo", str(ctx.exception.detail["texto"]))

    def test_respeto_a_limites_configurables_de_consigna(self):
        """Si la consigna tiene límites específicos (ej. 100-120), deben prevalecer sobre los globales."""
        class MockConsigna:
            palabras_minimas = 100
            palabras_maximas = 120

        consigna_personalizada = MockConsigna()
        
        # 110 palabras debe ser válido con esta consigna
        texto_110 = " ".join([f"sample{i}" for i in range(110)])
        res = validar_calidad_ensayo(texto_110, consigna=consigna_personalizada)
        self.assertTrue(res["valido"])
        self.assertEqual(res["min_palabras"], 100)
        self.assertEqual(res["max_palabras"], 120)

        # 95 palabras debe fallar
        texto_95 = " ".join([f"sample{i}" for i in range(95)])
        with self.assertRaises(ValidationError):
            validar_calidad_ensayo(texto_95, consigna=consigna_personalizada)
