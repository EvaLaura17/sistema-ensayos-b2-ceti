-- ============================================================================
-- SCRIPT DE BLINDAJE: 001b_blindaje.sql (APLICADO EN SUPABASE)
-- Base de datos: PostgreSQL 17 (Supabase)
-- Objetivo: Revocar todos los permisos a 'anon' y 'authenticated' en el esquema public
-- ============================================================================

BEGIN;

-- 1. Revocar todos los privilegios sobre las tablas existentes en public
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

-- 2. Revocar todos los privilegios sobre las secuencias existentes en public
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;

-- 3. Revocar todos los privilegios sobre funciones existentes en public
REVOKE ALL ON ALL ROUTINES IN SCHEMA public FROM anon, authenticated;

-- 4. Modificar privilegios por defecto para que tablas/secuencias/rutinas futuras nazcan blindadas
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON ROUTINES FROM anon, authenticated;

COMMIT;
