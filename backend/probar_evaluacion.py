"""
Script de ejemplo para probar la evaluación de un ensayo con Ollama y Django.
Ejecutar desde la carpeta 'backend':
    python probar_evaluacion.py
"""

import os
import sys
import django
import json

# 1. Configurar entorno Django
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from evaluaciones.llm_service import evaluar_ensayo, LLMEvaluationError

# 2. Ensayo de ejemplo nivel B2
ensayo_ejemplo = """
In recent years, remote working has become increasingly popular across the world. 
Many people believe that working from home provides greater flexibility and helps 
employees achieve a better work-life balance. However, others argue that it can lead 
to isolation and decreased productivity.

On the one hand, remote work allows individuals to save time and money on daily commutes. 
Furthermore, workers can organize their schedules according to their personal needs, 
which often reduces stress. For instance, parents can spend more quality time with their 
children while fulfilling their professional duties.

On the other hand, working alone at home might weaken interpersonal relationships among 
colleagues. Without face-to-face interaction, teamwork and creative brainstorming can become 
more challenging. Moreover, some employees find it difficult to disconnect from work in the 
evening, causing burnout.

In conclusion, although working from home has several drawbacks such as isolation, I believe 
that its benefits outweigh the negatives if companies establish clear communication guidelines.
"""

def main():
    print("=" * 60)
    print("Iniciando evaluación de ensayo con Ollama (llama3:8b)...")
    print("Nota: En CPU esto puede demorar entre 15 y 45 segundos.")
    print("=" * 60)

    try:
        resultado = evaluar_ensayo(ensayo_ejemplo)
        
        print("\n Evaluación completada con éxito!\n")
        print("Puntajes obtenidos:")
        print(f"  - Task Response:       {resultado['task_response']}")
        print(f"  - Coherence & Cohesion: {resultado['coherence_cohesion']}")
        print(f"  - Lexical Resource:    {resultado['lexical_resource']}")
        print(f"  - Range & Accuracy:    {resultado['range_accuracy']}")
        print(f"  - Overall Score:       {resultado['overall']}")
        print("\nFeedback del examinador:")
        print(f"  \"{resultado['feedback']}\"")
        
        print("\nDiccionario completo (formato JSON):")
        print(json.dumps(resultado, indent=2, ensure_ascii=False))

    except LLMEvaluationError as error:
        print(f"\n Error en la evaluación: {error}")
    except Exception as e:
        print(f"\n Error imprevisto: {e}")

if __name__ == "__main__":
    main()
