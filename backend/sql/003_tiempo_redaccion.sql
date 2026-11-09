-- ============================================================================
-- SCRIPT DE COLUMNAS DE TIEMPO Y CONTROL: 003_tiempo_redaccion.sql (APLICADO EN SUPABASE)
-- Base de datos: PostgreSQL 17 (Supabase)
-- Objetivo: Registro del tiempo de redacción, control de pegado y borradores en servidor
-- ============================================================================

BEGIN;

-- 1. Nuevas columnas de telemetría y seguridad en la tabla 'ensayos'
-- Todas con NULL por defecto para evitar valores por defecto falsos en datos históricos
ALTER TABLE ensayos
    ADD COLUMN IF NOT EXISTS tiempo_redaccion_segundos INTEGER NULL,
    ADD COLUMN IF NOT EXISTS intentos_pegado INTEGER NULL,
    ADD COLUMN IF NOT EXISTS ultimo_guardado_borrador TIMESTAMP WITH TIME ZONE NULL;

COMMIT;
