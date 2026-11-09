# ==============================================================================
# ETAPA 1: Construcción del Frontend con Vite (Node 20)
# ==============================================================================
FROM node:20-alpine AS frontend-builder
WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
# URL relativa: el frontend y la API se sirven desde el mismo host (Django + WhiteNoise)
ARG VITE_API_URL=/api/
ENV VITE_API_URL=${VITE_API_URL}
RUN npm run build

# ==============================================================================
# ETAPA 2: Runtime Web Django con Gunicorn y WhiteNoise (Python 3.12 Slim)
# LIGERO: SIN Java, SIN LanguageTool, SIN Ollama (Solo para servir Web y API)
# ==============================================================================
FROM python:3.12-slim AS web-runtime

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PORT=8000 \
    WEB_CONCURRENCY=2 \
    GUNICORN_THREADS=2 \
    GUNICORN_TIMEOUT=60 \
    GUNICORN_MAX_REQUESTS=1000

WORKDIR /app

# curl solo para el HEALTHCHECK del contenedor (psycopg[binary] no requiere libpq del sistema)
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Dependencias de Python SOLO web (gunicorn y whitenoise versionados en requirements.txt).
# requirements-worker.txt (LanguageTool, pandas, scipy...) NO se instala en esta imagen.
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install -r ./backend/requirements.txt

# Copiar el backend de Django (.dockerignore excluye .env, CSV, data/, venv, media...)
COPY backend/ /app/backend/

# Copiar los archivos estáticos compilados de React desde la etapa 1
COPY --from=frontend-builder /app/frontend/dist /app/frontend/dist

WORKDIR /app/backend

# Colectar estáticos de Django (admin, DRF) con manifiesto + compresión WhiteNoise.
# SECRET_KEY temporal solo para este comando de build (no queda en la imagen).
RUN SECRET_KEY=collectstatic-build-only DEBUG=False python manage.py collectstatic --noinput

# Usuario sin privilegios
RUN useradd --create-home --uid 10001 appuser && chown -R appuser /app
USER appuser

EXPOSE 8000

# Healthcheck de contenedor (Render usa su propio "Health Check Path" del panel)
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS "http://localhost:${PORT}/api/health/" || exit 1

# Gunicorn: 2 workers x 2 hilos por defecto (512 MB RAM), configurable por variables:
# WEB_CONCURRENCY, GUNICORN_THREADS, GUNICORN_TIMEOUT, GUNICORN_MAX_REQUESTS
CMD ["sh", "-c", "exec gunicorn config.wsgi:application --bind 0.0.0.0:${PORT} --workers ${WEB_CONCURRENCY} --threads ${GUNICORN_THREADS} --worker-class gthread --timeout ${GUNICORN_TIMEOUT} --max-requests ${GUNICORN_MAX_REQUESTS} --max-requests-jitter 100 --worker-tmp-dir /dev/shm --preload --access-logfile - --error-logfile -"]
