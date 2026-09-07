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
    };
    setUser(userData);
    return decoded.rol;
  }

  function logout() {
    logoutService();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
}
