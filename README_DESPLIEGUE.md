# Guía de Despliegue en la Nube y Operación del Worker: Sistema Ensayos B2 CETI

Esta guía detalla cómo desplegar la aplicación Web y API en un hosting en la nube (Railway o Render) y cómo conectar tu laptop como Worker de evaluación asíncrono hacia Supabase.

---

## 1. Arquitectura de Despliegue

* **Nube (Railway / Render):** Ejecuta el contenedor ligero Docker (Node 20 + Python 3.12). Sirve el frontend compilado con WhiteNoise y atiende la API REST con Gunicorn. **No requiere Java, ni LanguageTool, ni Ollama**.
* **Base de Datos (Supabase):** PostgreSQL 17 remoto. Aloja las tablas, cola de ensayos y evaluaciones.
* **Nodo Local (Tu Laptop - Worker):** Ejecuta `python manage.py procesar_cola` con Ollama (`llama3:8b`) y dos instancias locales de LanguageTool (en-US / en-GB). Solo realiza conexiones salientes a Supabase.

---

## 2. Despliegue en Railway (Opción Muy Recomendada)

1. **Crear Proyecto en Railway:**
   * Ingresa a [railway.app](https://railway.app/) e inicia sesión con tu cuenta de GitHub.
   * Haz clic en **"New Project"** $\rightarrow$ **"Deploy from GitHub repo"**.
   * Selecciona el repositorio `sistema-ensayos-b2-ceti`.
2. **Configurar Dockerfile:**
   * Railway detectará automáticamente el archivo `Dockerfile` en la raíz del repositorio.
3. **Variables de Entorno (Environment Variables):**
   * En la pestaña **Variables**, añade las variables descritas en `.env.example`:
     * `DEBUG=False`
     * `SECRET_KEY=<clave_aleatoria_de_64_caracteres>`
     * `ALLOWED_HOSTS=.railway.app`
     * `DB_HOST=aws-0-us-east-1.pooler.supabase.com`
     * `DB_PORT=5432`
     * `DB_NAME=postgres`
     * `DB_USER=rol_web_app`
     * `DB_PASSWORD=<password_de_rol_web_app>`
     * `CORS_ALLOW_ALL_ORIGINS=False`
     * `CORS_ALLOWED_ORIGINS=https://<tu-servicio>.railway.app`
     * `EMAIL_HOST_USER=<tu-correo>`
     * `EMAIL_HOST_PASSWORD=<app-password-gmail>`
4. **Generar Dominio Público:**
   * En **Settings** $\rightarrow$ **Networking**, haz clic en **"Generate Domain"** (ej. `https://ceti-ensayos-production.up.railway.app`).
   * Actualiza `ALLOWED_HOSTS` y `CORS_ALLOWED_ORIGINS` con ese dominio.

---

## 3. Despliegue en Render (Alternativa)

1. Ingresa a [render.com](https://render.com/) $\rightarrow$ **New Web Service**.
2. Conecta el repositorio de GitHub.
3. Configuración:
   * **Runtime:** Docker.
   * **Instance Type:** Starter ($7/mo - para evitar que se duerma).
4. Configura las mismas variables de entorno que en Railway en la sección **Environment**.
5. Render construirá la imagen en dos etapas y publicará la URL `https://<tu-app>.onrender.com`.

---

## 4. Verificación de Seguridad y Permisos (Repetir tras cambios de esquema)

Para comprobar que los roles públicos `anon` y `authenticated` no tengan permisos sobre la base de datos tras aplicar el blindaje:

```sql
SELECT grantee, table_name, privilege_type 
FROM information_schema.role_table_grants 
WHERE table_schema = 'public' 
  AND grantee IN ('anon', 'authenticated');
```
* **Resultado esperado:** Cero filas devueltas (`0 rows`). Si aparece alguna fila, re-ejecuta `001b_blindaje.sql`.

---

## 5. Cómo Desactivar la API de Datos (Data API / PostgREST) en Supabase

Para garantizar máxima seguridad institucional y que nadie intente atacar la base de datos directamente usando la clave `anon-key` pública:

1. Ingresa al panel de tu proyecto en [supabase.com](https://supabase.com/dashboard).
2. Ve a **Project Settings** (icono de engranaje en la barra lateral izquierda) $\rightarrow$ **API**.
3. En la sección **Data API Settings**:
   * Desmarca la casilla **"Enable Data API"** (o en **Exposed Schemas**, elimina el esquema `public` dejando la lista vacía).
   * Haz clic en **Save**.
4. Con esto, PostgREST dejará de responder a peticiones HTTP directas hacia tu base de datos. Django y tu Worker seguirán funcionando al 100% porque se conectan por el protocolo nativo PostgreSQL (puerto 5432/6543), completamente independiente de la API web de Supabase.

---

## 6. Operación del Worker en tu Laptop

Para iniciar la evaluación continua de la cola en tu máquina:

```powershell
cd backend
.\venv\Scripts\python.exe manage.py procesar_cola
```
* El worker registrará su latido cada 10 segundos.
* Procesará los ensayos pendientes uno a uno sin sobrecargar tu RAM ni saturar el procesador.
* Al apagar tu laptop, los ensayos enviados por los estudiantes quedarán guardados de forma segura en `EN_COLA` en Supabase hasta que vuelvas a encender el worker.
