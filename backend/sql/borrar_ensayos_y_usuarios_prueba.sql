-- ============================================================================
-- SCRIPT DE LIMPIEZA PREVIA AL PILOTO: borrar_ensayos_y_usuarios_prueba.sql (ACTUALIZADO)
-- Base de datos: PostgreSQL 17 (Supabase)
-- Objetivo: Borrado seguro de los 7 ensayos exactos y usuarios de prueba
-- Cuenta con guarda de aborto ante consentimientos reales aceptados.
-- ============================================================================

DO $$
DECLARE
    v_consentimientos_activos INTEGER;
BEGIN
    -- GUARDA DE SEGURIDAD ESTRICTA:
    -- Si ya existen consentimientos informados aceptados por estudiantes reales, abortar inmediatamente.
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'consentimientos_informados'
    ) THEN
        SELECT COUNT(*) INTO v_consentimientos_activos 
        FROM consentimientos_informados 
        WHERE aceptado = TRUE;

        IF v_consentimientos_activos > 0 THEN
            RAISE EXCEPTION 'ABORTANDO LIMPIEZA: Se detectaron % consentimiento(s) aceptado(s). Hay datos de estudio activos que no deben borrarse.', v_consentimientos_activos;
        END IF;
    END IF;

    RAISE NOTICE 'Guarda superada: Cero consentimientos activos. Procediendo con la limpieza controlada...';
END $$;

BEGIN;

-- 1. Eliminar evaluaciones existentes (por si hubiera quedado alguna)
DELETE FROM evaluaciones 
WHERE ensayo_id IN (
    '83761242-340a-4596-8461-35adb129c806',
    '015af4a9-a299-47e6-8ea7-86a0d693314c',
    '7de65f71-63fd-4a49-ac81-175135ad132b',
    '5e0a43fb-d020-484b-8084-1715ecfb3e82',
    '39189596-7239-43e7-8f7d-f3ae25c5865f',
    '1954e1f9-1d2f-40f1-b8a9-742a3d812cff',
    '4533f1dd-630c-41bd-9f3b-cc9443916d5a'
);

-- 2. Eliminar explícitamente los 7 ensayos de prueba identificados por su ID exacto
DELETE FROM ensayos 
WHERE id IN (
    '83761242-340a-4596-8461-35adb129c806',
    '015af4a9-a299-47e6-8ea7-86a0d693314c',
    '7de65f71-63fd-4a49-ac81-175135ad132b',
    '5e0a43fb-d020-484b-8084-1715ecfb3e82',
    '39189596-7239-43e7-8f7d-f3ae25c5865f',
    '1954e1f9-1d2f-40f1-b8a9-742a3d812cff',
    '4533f1dd-630c-41bd-9f3b-cc9443916d5a'
);

-- 3. Eliminar usuarios de prueba explícitos (ej. Marvin Quispe y cuentas de test)
-- Mantiene intacta la cuenta de Eva Laura (evalauraquispemurga@gmail.com)
DELETE FROM estudiantes_paralelos 
WHERE estudiante_id IN (
    SELECT id FROM usuarios WHERE email IN ('marvin1547@gmail.com') OR email LIKE '%test%' OR email LIKE '%prueba%'
);

DELETE FROM usuarios 
WHERE email IN ('marvin1547@gmail.com') 
   OR email LIKE '%test%' 
   OR email LIKE '%prueba%';

-- 4. Reiniciar estado del worker_heartbeats (si la tabla ya existe)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'worker_heartbeats'
    ) THEN
        UPDATE worker_heartbeats 
        SET estado = 'INACTIVO', ultimo_latido = CURRENT_TIMESTAMP 
        WHERE id = 1;
    END IF;
END $$;

COMMIT;
