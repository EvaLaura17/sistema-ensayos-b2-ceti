import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, AuthContext } from "./context/AuthContext";
import { LanguageProvider } from "./context/LanguageContext";
import { useContext } from "react";
import LoginPage from "./pages/LoginPage";
import DocentePage from "./pages/DocentePage";
import EstudiantePage from "./pages/EstudiantePage";

function ProtectedRoute({ children, allowedRol }) {
  const { user } = useContext(AuthContext);
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRol && user.rol !== allowedRol) {
    return <Navigate to={user.rol === "DOCENTE" ? "/docente" : "/estudiante"} replace />;
  }
  return children;
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <Router>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/docente"
            element={
              <ProtectedRoute allowedRol="DOCENTE">
                <DocentePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/estudiante"
            element={
              <ProtectedRoute allowedRol="ESTUDIANTE">
                <EstudiantePage />
              </ProtectedRoute>
            }
          />
          {/* Redirección por defecto */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  </LanguageProvider>
  );
}
