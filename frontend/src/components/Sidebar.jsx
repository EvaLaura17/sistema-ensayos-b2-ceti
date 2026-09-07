import { LayoutDashboard, FileText, Users, LogOut, GraduationCap, PenTool, History, BookOpen } from "lucide-react";
import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";

export default function Sidebar({ activeTab, setActiveTab }) {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  const isDocente = user?.rol === "DOCENTE";

  const docenteMenuItems = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
      description: "Métricas y vista general"
    },
    {
      id: "consignas",
      label: "Consignas",
      icon: FileText,
      description: "Temas de redacción"
    },
    {
      id: "estudiantes",
      label: "Estudiantes / Grupos",
      icon: Users,
      description: "Paralelos y alumnos",
      badge: "B2"
    }
  ];

  const estudianteMenuItems = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
      description: "Mi progreso y tareas"
    },
    {
      id: "consignas",
      label: "Mis Consignas",
      icon: BookOpen,
      description: "Temas asignados"
    },
    {
      id: "redaccion",
      label: "Redactar Ensayo",
      icon: PenTool,
      description: "Editor de texto con IA",
      badge: "B2"
    },
    {
      id: "historial",
      label: "Historial de Ensayos",
      icon: History,
      description: "Evaluaciones y feedback"
    }
  ];

  const menuItems = isDocente ? docenteMenuItems : estudianteMenuItems;

  return (
    <aside className="sidebar">
      {/* Brand Header */}
      <div className="sidebar-brand">
        <div className="brand-icon">
          <GraduationCap size={24} color="#FFFFFF" />
        </div>
        <div className="brand-text">
          <h2>CETI • Ensayos</h2>
          <span>Nivel MCER B2</span>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="sidebar-nav">
        <span className="nav-section-title">
          {isDocente ? "PANEL DOCENTE" : "PANEL ESTUDIANTE"}
        </span>
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`nav-item ${isActive ? "active" : ""}`}
            >
              <Icon size={19} className="nav-icon" />
              <div className="nav-label-container">
                <span className="nav-label">{item.label}</span>
              </div>
              {item.badge && <span className="nav-badge">{item.badge}</span>}
            </button>
          );
        })}
      </nav>

      {/* User Footer */}
      <div className="sidebar-footer">
        <div className="user-profile">
          <div className="user-avatar">
            {user?.nombre ? user.nombre.charAt(0).toUpperCase() : (isDocente ? "D" : "E")}
          </div>
          <div className="user-info">
            <span className="user-name">{user?.nombre || (isDocente ? "Docente" : "Estudiante")}</span>
            <span className="user-role">{user?.rol || (isDocente ? "DOCENTE" : "ESTUDIANTE")}</span>
          </div>
        </div>
        <button onClick={handleLogout} className="btn-logout-sidebar" title="Cerrar sesión">
          <LogOut size={16} />
          <span>Salir</span>
        </button>
      </div>
    </aside>
  );
}
