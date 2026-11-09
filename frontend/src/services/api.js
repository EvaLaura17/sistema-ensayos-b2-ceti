import axios from "axios";

// URL relativa por defecto: en producción Django sirve frontend y API en el mismo
// origen; en desarrollo el proxy de Vite (vite.config.js) reenvía /api a :8000.
export const API_BASE_URL = import.meta.env.VITE_API_URL || "/api/";

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  xsrfCookieName: "csrftoken",
  xsrfHeaderName: "X-CSRFToken",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("access");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
