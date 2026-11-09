import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, AuthContext } from "./context/AuthContext";
import { LanguageProvider } from "./context/LanguageContext";
import { useContext } from "react";
import LoginPage from "./pages/LoginPage";
import DocentePage from "./pages/DocentePage";
import EstudiantePage from "./pages/EstudiantePage";
import AdminPage from "./pages/AdminPage";
import EvaluacionDetallePage from "./pages/EvaluacionDetallePage";

function ProtectedRoute({ children, allowedRol }) {
  const { user } = useContext(AuthContext);
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRol && user.rol !== allowedRol) {
    if (user.rol === "ADMINISTRADOR") {
      return <Navigate to="/admin" replace />;
    } else if (user.rol === "DOCENTE") {
      return <Navigate to="/docente" replace />;
    } else {
      return <Navigate to="/estudiante" replace />;
    }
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
            path="/admin"
            element={
              <ProtectedRoute allowedRol="ADMINISTRADOR">
                <AdminPage />
              </ProtectedRoute>
            }
          />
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
          <Route
            path="/evaluacion/:id"
            element={
              <ProtectedRoute>
                <EvaluacionDetallePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/evaluacion"
            element={
              <ProtectedRoute>
                <EvaluacionDetallePage />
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
