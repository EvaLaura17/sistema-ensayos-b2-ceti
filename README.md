# Sistema Web con LLM para Evaluación de Ensayos en Inglés — Nivel B2

Proyecto de grado — Universidad Privada del Valle
Postulante: Eva Laura Quispe Murga

## Tecnologías
- Backend: Django + Django REST Framework
- Frontend: React (Vite)
- Base de datos: PostgreSQL
- IA: Llama 3 (8B) vía Prompt Engineering

## Cómo levantar el proyecto localmente

### Backend
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python manage.py runserver

### Frontend
cd frontend
npm install
npm run dev