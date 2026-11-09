import { createContext, useState, useEffect } from "react";
import { jwtDecode } from "jwt-decode";
import { login as loginService, logout as logoutService } from "../services/authService";

export const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("access");
    if (token) {
      try {
        const decoded = jwtDecode(token);
        // Validar si el token no ha expirado
        const currentTime = Date.now() / 1000;
        if (decoded.exp && decoded.exp > currentTime) {
          setUser({
            id: decoded.user_id,
            nombre: decoded.nombre || "Usuario",
            rol: decoded.rol,
            debe_cambiar_password: Boolean(decoded.debe_cambiar_password),
          });
        } else {
          logoutService();
          setUser(null);
        }
      } catch (err) {
        console.error("Token inválido", err);
        logoutService();
        setUser(null);
      }
    }
    setLoading(false);
  }, []);

  async function login(username, password) {
    const data = await loginService(username, password);
    const decoded = jwtDecode(data.access);
    const userData = {
      id: decoded.user_id,
      nombre: decoded.nombre || username,
      rol: decoded.rol,
      debe_cambiar_password: Boolean(
        data.debe_cambiar_password !== undefined
          ? data.debe_cambiar_password
          : decoded.debe_cambiar_password
      ),
    };
    setUser(userData);
    return decoded.rol;
  }

  function actualizarTokens(access, refresh) {
    if (access) {
      localStorage.setItem("access", access);
    }
    if (refresh) {
      localStorage.setItem("refresh", refresh);
    }
    try {
      const decoded = jwtDecode(access || localStorage.getItem("access"));
      setUser({
        id: decoded.user_id,
        nombre: decoded.nombre || "Usuario",
        rol: decoded.rol,
        debe_cambiar_password: Boolean(decoded.debe_cambiar_password),
      });
    } catch {
      setUser((prev) => (prev ? { ...prev, debe_cambiar_password: false } : prev));
    }
  }

  function logout() {
    logoutService();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, login, logout, actualizarTokens, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
}
