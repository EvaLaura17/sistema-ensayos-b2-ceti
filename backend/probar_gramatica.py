"""
Script de prueba para el módulo de detección de errores gramaticales/léxicos.
Ejecutar desde la carpeta 'backend':
    python probar_gramatica.py
"""

import os
import django
import json

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from evaluaciones.grammar_service import detectar_errores, GrammarServiceError

# Ensayo corto con errores intencionales conocidos, para verificar que los detecte
ensayo_prueba = """
She don't like to study english very much, but she go to class every day.
Their are many reasons why peoples dont like grammar, specially when it come to verb tenses.
I have went to london last year and it was very good experience for me and my friends.
"""

def main():
    print("=" * 60)
    print("Probando detección de errores gramaticales/léxicos...")
    print("=" * 60)

    try:
        resultado = detectar_errores(ensayo_prueba)

        print(f"\nTotal de errores: {resultado['total_errores']}")
        print(f"Errores gramaticales: {resultado['errores_gramaticales']}")
        print(f"Errores léxicos: {resultado['errores_lexicos']}")

        print("\nDetalle de cada error:")
        for i, err in enumerate(resultado['detalle'], 1):
            print(f"\n  [{i}] Tipo: {err['tipo']} | Categoría: {err['categoria']}")
            print(f"      Regla: {err['regla']}")
            print(f"      Mensaje: {err['mensaje']}")
            print(f"      Contexto: ...{err['contexto']}...")
            print(f"      Sugerencias: {err['sugerencias']}")

    except GrammarServiceError as error:
        print(f"\nError en la detección: {error}")
    except Exception as e:
        print(f"\nError imprevisto: {e}")

if __name__ == "__main__":
    main()