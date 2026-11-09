-- ============================================================================
-- SCRIPT DE MIGRACIÓN DDL PILOTO: 001_piloto.sql (APLICADO EN SUPABASE)
-- Base de datos: PostgreSQL 17 (Supabase)
-- ============================================================================

BEGIN;

-- 1. Ampliación del ENUM 'estado_ensayo_enum' para soportar la cola de procesamiento
-- Valores originales: 'BORRADOR', 'ENVIADO', 'EVALUADO', 'ERROR'
-- Nuevos valores: 'EN_COLA', 'PROCESANDO'
ALTER TYPE estado_ensayo_enum ADD VALUE IF NOT EXISTS 'EN_COLA' AFTER 'ENVIADO';
ALTER TYPE estado_ensayo_enum ADD VALUE IF NOT EXISTS 'PROCESANDO' AFTER 'EN_COLA';

-- 2. Columnas de control de concurrencia y resiliencia en la tabla 'ensayos'
ALTER TABLE ensayos
    ADD COLUMN IF NOT EXISTS intentos_evaluacion INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS fecha_inicio_procesamiento TIMESTAMP WITH TIME ZONE NULL,
    ADD COLUMN IF NOT EXISTS error_evaluacion TEXT NULL;

-- 3. Tabla de Latidos del Worker (Heartbeats)
-- Mantiene 1 sola fila fija (id=1) actualizada periódicamente por el worker de la laptop.
CREATE TABLE IF NOT EXISTS worker_heartbeats (
    id INTEGER PRIMARY KEY DEFAULT 1,
    ultimo_latido TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estado VARCHAR(20) NOT NULL DEFAULT 'ACTIVO',
    version_worker VARCHAR(30) NULL DEFAULT 'v3_laptop',
    CONSTRAINT chk_worker_heartbeats_single_row CHECK (id = 1)
);

-- Inicializar la fila singleton si no existe
INSERT INTO worker_heartbeats (id, ultimo_latido, estado, version_worker)
VALUES (1, CURRENT_TIMESTAMP, 'INACTIVO', 'v3_laptop')
ON CONFLICT (id) DO NOTHING;

-- 4. Tabla de Consentimiento Informado (Ética de Investigación)
CREATE TABLE IF NOT EXISTS consentimientos_informados (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    estudiante_id UUID NOT NULL UNIQUE,
    aceptado BOOLEAN NOT NULL DEFAULT FALSE,
    version_documento VARCHAR(20) NOT NULL DEFAULT 'v1.0-2026',
    fecha_firma TIMESTAMP WITH TIME ZONE NULL,
    fecha_retiro TIMESTAMP WITH TIME ZONE NULL,
    CONSTRAINT fk_consentimiento_estudiante 
        FOREIGN KEY (estudiante_id) 
        REFERENCES usuarios(id) 
        ON DELETE CASCADE
);

-- 5. Tabla de Seudonimización / Códigos Anónimos
CREATE TABLE IF NOT EXISTS codigos_anonimos_estudiantes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    estudiante_id UUID NOT NULL UNIQUE,
    codigo VARCHAR(30) NOT NULL UNIQUE,
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_codigo_estudiante 
        FOREIGN KEY (estudiante_id) 
        REFERENCES usuarios(id) 
        ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_codigos_anonimos_codigo 
    ON codigos_anonimos_estudiantes(codigo);

-- 6. Índices únicos parciales para PRE_TEST y POST_TEST
-- Solo aplica la unicidad si el ensayo NO está en estado 'ERROR'
CREATE UNIQUE INDEX IF NOT EXISTS uq_estudiante_pretest_valido
    ON ensayos (estudiante_id)
    WHERE tipo_test = 'PRE_TEST' AND (estado IS NULL OR estado != 'ERROR');

CREATE UNIQUE INDEX IF NOT EXISTS uq_estudiante_posttest_valido
    ON ensayos (estudiante_id)
    WHERE tipo_test = 'POST_TEST' AND (estado IS NULL OR estado != 'ERROR');

-- 7. Ampliación de la tabla 'evaluaciones' para el Pipeline v3 completo (NULL por defecto)
ALTER TABLE evaluaciones
    ADD COLUMN IF NOT EXISTS version_pipeline VARCHAR(20) NULL,
    ADD COLUMN IF NOT EXISTS version_reglas VARCHAR(20) NULL,
    ADD COLUMN IF NOT EXISTS modelo_llm VARCHAR(50) NULL,
    ADD COLUMN IF NOT EXISTS tiempo_evaluacion_segundos NUMERIC(8,2) NULL,
    ADD COLUMN IF NOT EXISTS total_palabras INTEGER NULL,
    ADD COLUMN IF NOT EXISTS total_errores INTEGER NULL,
    ADD COLUMN IF NOT EXISTS banda_coherencia_raw INTEGER NULL,
    ADD COLUMN IF NOT EXISTS banda_cohesion_raw INTEGER NULL,
    ADD COLUMN IF NOT EXISTS banda_coherencia_ajustada INTEGER NULL,
    ADD COLUMN IF NOT EXISTS banda_cohesion_ajustada INTEGER NULL,
    ADD COLUMN IF NOT EXISTS e_g NUMERIC(6,4) NULL,
    ADD COLUMN IF NOT EXISTS e_l NUMERIC(6,4) NULL,
    ADD COLUMN IF NOT EXISTS e_ch NUMERIC(6,4) NULL,
    ADD COLUMN IF NOT EXISTS e_co NUMERIC(6,4) NULL,
    ADD COLUMN IF NOT EXISTS interpretacion_mcer VARCHAR(50) NULL,
    ADD COLUMN IF NOT EXISTS area_mayor_error VARCHAR(100) NULL,
    ADD COLUMN IF NOT EXISTS z_scores JSONB NULL,
    ADD COLUMN IF NOT EXISTS detalle_errores JSONB NULL,
    ADD COLUMN IF NOT EXISTS student_feedback JSONB NULL,
    ADD COLUMN IF NOT EXISTS respuesta_llm_cruda JSONB NULL;

COMMIT;
