-- ============================================================================
-- SCRIPT DE REVERSA DDL: 001_reversa.sql (AJUSTADO)
-- Deshace con seguridad todas las alteraciones realizadas por 001_piloto.sql
-- ============================================================================

BEGIN;

-- 1. Eliminar columnas añadidas a 'evaluaciones'
ALTER TABLE evaluaciones
    DROP COLUMN IF EXISTS version_pipeline,
    DROP COLUMN IF EXISTS version_reglas,
    DROP COLUMN IF EXISTS modelo_llm,
    DROP COLUMN IF EXISTS tiempo_evaluacion_segundos,
    DROP COLUMN IF EXISTS total_palabras,
    DROP COLUMN IF EXISTS total_errores,
    DROP COLUMN IF EXISTS banda_coherencia_raw,
    DROP COLUMN IF EXISTS banda_cohesion_raw,
    DROP COLUMN IF EXISTS banda_coherencia_ajustada,
    DROP COLUMN IF EXISTS banda_cohesion_ajustada,
    DROP COLUMN IF EXISTS e_g,
    DROP COLUMN IF EXISTS e_l,
    DROP COLUMN IF EXISTS e_ch,
    DROP COLUMN IF EXISTS e_co,
    DROP COLUMN IF EXISTS interpretacion_mcer,
    DROP COLUMN IF EXISTS area_mayor_error,
    DROP COLUMN IF EXISTS z_scores,
    DROP COLUMN IF EXISTS detalle_errores,
    DROP COLUMN IF EXISTS student_feedback,
    DROP COLUMN IF EXISTS respuesta_llm_cruda;

-- 2. Eliminar columnas de control de cola en 'ensayos'
ALTER TABLE ensayos
    DROP COLUMN IF EXISTS intentos_evaluacion,
    DROP COLUMN IF EXISTS fecha_inicio_procesamiento,
    DROP COLUMN IF EXISTS error_evaluacion;

-- 3. Eliminar índices únicos parciales de PRE y POST
DROP INDEX IF EXISTS uq_estudiante_pretest_valido;
DROP INDEX IF EXISTS uq_estudiante_posttest_valido;

-- 4. Eliminar tablas creadas
DROP TABLE IF EXISTS worker_heartbeats;
DROP TABLE IF EXISTS codigos_anonimos_estudiantes;
DROP TABLE IF EXISTS consentimientos_informados;

-- Nota sobre PostgreSQL ENUM:
-- PostgreSQL no permite "DROP VALUE" de un enum type de forma directa mediante DDL simple.
-- Los valores 'EN_COLA' y 'PROCESANDO' permanecen registrados en el tipo sin afectar datos.

COMMIT;
