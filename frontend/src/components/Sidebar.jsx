import { LayoutDashboard, FileText, Users, LogOut, GraduationCap, PenTool, History, BookOpen, FolderCheck, Layers, ShieldCheck } from "lucide-react";
import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import { LanguageContext } from "../context/LanguageContext";
import { useNavigate } from "react-router-dom";

export default function Sidebar({ activeTab, setActiveTab, isOpen = true }) {
  const { user, logout } = useContext(AuthContext);
  const { t } = useContext(LanguageContext);
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  const isAdmin = user?.rol === "ADMINISTRADOR";
  const isDocente = user?.rol === "DOCENTE";

  const adminMenuItems = [
    {
      id: "dashboard",
      label: t("admin_sidebar_dashboard"),
      icon: LayoutDashboard,
      description: t("admin_sidebar_dashboard_desc")
    },
    {
      id: "docentes",
      label: t("admin_sidebar_docentes"),
      icon: Users,
      description: t("admin_sidebar_docentes_desc")
    },
    {
      id: "cursos",
      label: t("admin_sidebar_cursos"),
      icon: Layers,
      description: t("admin_sidebar_cursos_desc")
    },
    {
      id: "asignaciones",
      label: t("admin_sidebar_asignaciones"),
      icon: GraduationCap,
      description: t("admin_sidebar_asignaciones_desc")
    }
  ];

  const docenteMenuItems = [
    {
      id: "dashboard",
      label: t("sidebar_dashboard"),
      icon: LayoutDashboard,
      description: t("sidebar_dashboard_desc")
    },
    {
      id: "consignas",
      label: t("sidebar_consignas"),
      icon: FileText,
      description: t("sidebar_consignas_desc")
    },
    {
      id: "estudiantes",
      label: t("sidebar_estudiantes"),
      icon: Users,
      description: t("sidebar_estudiantes_desc")
    },
    {
      id: "entregas",
      label: t("sidebar_entregas"),
      icon: FolderCheck,
      description: t("sidebar_entregas_desc")
    }
  ];

  const estudianteMenuItems = [
    {
      id: "dashboard",
      label: t("sidebar_dashboard"),
      icon: LayoutDashboard,
      description: t("sidebar_dashboard_desc")
    },
    {
      id: "consignas",
      label: t("sidebar_my_consignas"),
      icon: BookOpen,
      description: t("sidebar_my_consignas_desc")
    },
    {
      id: "redaccion",
      label: t("sidebar_write_essay"),
      icon: PenTool,
      description: t("sidebar_write_essay_desc")
    },
    {
      id: "historial",
      label: t("sidebar_essay_history"),
      icon: History,
      description: t("sidebar_essay_history_desc")
    }
  ];

  const menuItems = isAdmin ? adminMenuItems : (isDocente ? docenteMenuItems : estudianteMenuItems);

  return (
    <aside className={`sidebar ${!isOpen ? "collapsed" : ""}`}>
      {/* Brand Header */}
      <div className="sidebar-brand">
        <div className="brand-icon" title={t("brand_title")}>
          <GraduationCap size={24} color="#FFFFFF" />
        </div>
        <div className="brand-text">
          <h2>{t("brand_title")}</h2>
          <span>{t("brand_sub")}</span>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="sidebar-nav">
        {isOpen && (
          <span className="nav-section-title">
            {isAdmin ? t("panel_admin") : (isDocente ? t("panel_docente") : t("panel_estudiante"))}
          </span>
        )}
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`nav-item ${isActive ? "active" : ""}`}
              title={!isOpen ? item.label : undefined}
            >
              <Icon size={20} className="nav-icon" />
              {isOpen && (
                <>
                  <div className="nav-label-container">
                    <span className="nav-label">{item.label}</span>
                  </div>
                  {item.badge && <span className="nav-badge">{item.badge}</span>}
                </>
              )}
            </button>
          );
        })}
      </nav>

      {/* User Footer */}
      <div className="sidebar-footer">
        <div className="user-profile" title={user?.nombre || (isAdmin ? t("admin_active") : (isDocente ? t("docente_active") : t("student_active")))}>
          <div className="user-avatar" style={isAdmin ? { background: "linear-gradient(135deg, #1E293B, #0F172A)" } : undefined}>
            {user?.nombre ? user.nombre.charAt(0).toUpperCase() : (isAdmin ? "A" : (isDocente ? "D" : "E"))}
          </div>
          {isOpen && (
            <div className="user-info">
              <span className="user-name">{user?.nombre || (isAdmin ? t("admin_active") : (isDocente ? t("docente_active") : t("student_active")))}</span>
              <span className="user-role">{isAdmin ? t("role_admin") : (isDocente ? t("role_docente") : t("role_estudiante"))}</span>
            </div>
          )}
        </div>
        <button 
          onClick={handleLogout} 
          className="btn-logout-sidebar" 
          title={t("sidebar_logout")}
        >
          <LogOut size={16} />
          {isOpen && <span>{t("sidebar_logout")}</span>}
        </button>
      </div>
    </aside>
  );
}
