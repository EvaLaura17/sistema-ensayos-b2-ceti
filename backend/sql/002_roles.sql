-- ============================================================================
-- SCRIPT DE ROLES Y PRIVILEGIOS MÍNIMOS: 002_roles.sql (SIN APLICAR)
-- Base de datos: PostgreSQL 17 (Supabase)
-- ============================================================================

-- ============================================================================
-- PARTE 1: REVOCACIÓN DE PERMISOS A ROLES PÚBLICOS DE SUPABASE (anon / authenticated)
-- Protege las tablas contra accesos no autorizados a través de la API PostgREST
-- ============================================================================

-- 1. Revocar todos los privilegios sobre las tablas existentes en public
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

-- 2. Revocar todos los privilegios sobre las secuencias existentes en public
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;

-- 3. Revocar todos los privilegios sobre funciones existentes en public
REVOKE ALL ON ALL ROUTINES IN SCHEMA public FROM anon, authenticated;

-- 4. Modificar privilegios por defecto para que tablas futuras NO queden expuestas
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON ROUTINES FROM anon, authenticated;


-- ============================================================================
-- PARTE 2: CREACIÓN DEL ROL rol_web_app (Backend Django en la Nube)
-- Conexión de Django Web: maneja sesiones, autenticación, consignas y registro
-- ============================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'rol_web_app') THEN
        CREATE ROLE rol_web_app WITH LOGIN PASSWORD 'DEFINIR_PASSWORD_PRODUCCION_WEB';
    END IF;
END $$;

GRANT CONNECT ON DATABASE postgres TO rol_web_app;
GRANT USAGE ON SCHEMA public TO rol_web_app;

-- Tablas de catálogo y control de acceso:
GRANT SELECT ON TABLE roles TO rol_web_app;
GRANT SELECT, INSERT, UPDATE ON TABLE usuarios, paralelos, estudiantes_paralelos, temas_ensayo, consentimientos_informados TO rol_web_app;
GRANT SELECT, INSERT ON TABLE codigos_anonimos_estudiantes TO rol_web_app;

-- Tabla ensayos:
-- La Web registra ensayos (INSERT), consulta listas (SELECT) y gestiona reintentos (UPDATE)
GRANT SELECT, INSERT ON TABLE ensayos TO rol_web_app;
GRANT UPDATE (
    texto, 
    fuente, 
    archivo_pdf, 
    total_palabras, 
    estado, 
    tipo_test, 
    fecha_entrega, 
    intentos_evaluacion, 
    error_evaluacion, 
    fecha_inicio_procesamiento,
    tiempo_redaccion_segundos,
    intentos_pegado,
    ultimo_guardado_borrador
) ON TABLE ensayos TO rol_web_app;

-- Evaluaciones y Heartbeats:
-- La web solo necesita leer evaluaciones y ver si el worker está activo
GRANT SELECT ON TABLE evaluaciones, worker_heartbeats TO rol_web_app;

-- Tablas de sistema de Django verificadas en la base:
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE 
    django_session, 
    django_admin_log, 
    django_content_type, 
    django_migrations,
    auth_permission,
    auth_group,
    auth_group_permissions 
TO rol_web_app;

-- Secuencias para claves autoincrementales:
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO rol_web_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO rol_web_app;


-- ============================================================================
-- PARTE 3: CREACIÓN DEL ROL rol_worker_laptop (Nodo Local de Evaluación)
-- PRINCIPIO DE AISLAMIENTO ABSOLUTO:
-- NO tiene acceso a usuarios, contraseñas, emails, nombres ni códigos anónimos.
-- ============================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'rol_worker_laptop') THEN
        CREATE ROLE rol_worker_laptop WITH LOGIN PASSWORD 'DEFINIR_PASSWORD_PRODUCCION_WORKER';
    END IF;
END $$;

GRANT CONNECT ON DATABASE postgres TO rol_worker_laptop;
GRANT USAGE ON SCHEMA public TO rol_worker_laptop;

-- Ensayos:
-- Solo lee las columnas necesarias para evaluar (.only('id', 'texto', 'consigna_id', 'total_palabras', 'estado', 'intentos_evaluacion', 'fecha_inicio_procesamiento', 'fecha_entrega'))
GRANT SELECT (
    id, 
    texto, 
    consigna_id, 
    total_palabras, 
    estado, 
    intentos_evaluacion, 
    fecha_inicio_procesamiento, 
    error_evaluacion, 
    fecha_entrega
) ON TABLE ensayos TO rol_worker_laptop;

-- Actualiza únicamente el estado del ensayo, contador de reintentos, timestamps y errores
GRANT UPDATE (
    estado, 
    intentos_evaluacion, 
    fecha_inicio_procesamiento, 
    error_evaluacion
) ON TABLE ensayos TO rol_worker_laptop;

-- Evaluaciones:
-- Inserta la fila de evaluación con el resultado del pipeline v3
GRANT INSERT, SELECT ON TABLE evaluaciones TO rol_worker_laptop;

-- Heartbeats:
-- Actualiza periódicamente su latido en la fila singleton id=1
GRANT SELECT, INSERT, UPDATE ON TABLE worker_heartbeats TO rol_worker_laptop;
