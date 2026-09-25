import { useState, useEffect, useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import { LanguageContext } from "../context/LanguageContext";
import Sidebar from "../components/Sidebar";
import LanguageToggle from "../components/LanguageToggle";
import api from "../services/api";
import {
  Users,
  Layers,
  GraduationCap,
  PlusCircle,
  Search,
  CheckCircle2,
  AlertCircle,
  Edit3,
  KeyRound,
  ShieldCheck,
  Check,
  X,
  Copy,
  Calendar,
  Clock,
  BookOpen,
  UserCheck,
  UserX,
  RefreshCw,
  Sparkles,
  ChevronRight,
  Menu,
  Lock,
  CheckCircle,
  HelpCircle,
  Compass
} from "lucide-react";

export default function AdminPage() {
  const { user } = useContext(AuthContext);
  const { t } = useContext(LanguageContext);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // ===================== ESTADOS GLOBALES =====================
  const [estadisticas, setEstadisticas] = useState(null);
  const [loadingStats, setLoadingStats] = useState(true);

  // Docentes
  const [docentes, setDocentes] = useState([]);
  const [loadingDocentes, setLoadingDocentes] = useState(true);
  const [busquedaDocente, setBusquedaDocente] = useState("");
  const [filtroEstadoDocente, setFiltroEstadoDocente] = useState("todos");

  // Cursos / Paralelos
  const [cursos, setCursos] = useState([]);
  const [loadingCursos, setLoadingCursos] = useState(true);
  const [busquedaCurso, setBusquedaCurso] = useState("");
  const [filtroBimestre, setFiltroBimestre] = useState("todos");
  const [filtroModalidad, setFiltroModalidad] = useState("todos");
  const [filtroDocente, setFiltroDocente] = useState("todos");

  // Notificaciones
  const [alertaExito, setAlertaExito] = useState("");
  const [alertaError, setAlertaError] = useState("");

  // ===================== MODALES =====================
  // 1. Modal Docente
  const [mostrarModalDocente, setMostrarModalDocente] = useState(false);
  const [docenteEditando, setDocenteEditando] = useState(null);
  const [docenteNombre, setDocenteNombre] = useState("");
  const [docenteApellido, setDocenteApellido] = useState("");
  const [docenteEmail, setDocenteEmail] = useState("");
  const [docenteCi, setDocenteCi] = useState("");
  const [docentePassword, setDocentePassword] = useState("");
  const [guardandoDocente, setGuardandoDocente] = useState(false);

  // 2. Modal Credenciales
  const [mostrarModalCredenciales, setMostrarModalCredenciales] = useState(false);
  const [credencialesData, setCredencialesData] = useState(null);
  const [copiado, setCopiado] = useState(false);

  // 3. Modal Curso 6.1 (con Horarios)
  const [mostrarModalCurso, setMostrarModalCurso] = useState(false);
  const [cursoEditando, setCursoEditando] = useState(null);
  const [cursoNombre, setCursoNombre] = useState("");
  const [cursoModalidad, setCursoModalidad] = useState("REGULAR");
  const [cursoBimestre, setCursoBimestre] = useState("Bimestre I");
  const [cursoMes, setCursoMes] = useState("Bimestre Completo");
  const [cursoHorario, setCursoHorario] = useState("07:00 - 08:30");
  const [cursoDias, setCursoDias] = useState("Lunes a Viernes");
  const [cursoDocenteId, setCursoDocenteId] = useState("");
  const [guardandoCurso, setGuardandoCurso] = useState(false);

  // 4. Modal Ver Estudiantes
  const [mostrarModalEstudiantes, setMostrarModalEstudiantes] = useState(false);
  const [cursoSeleccionadoEstudiantes, setCursoSeleccionadoEstudiantes] = useState(null);
  const [listaEstudiantesCurso, setListaEstudiantesCurso] = useState([]);
  const [cargandoEstudiantesCurso, setCargandoEstudiantesCurso] = useState(false);

  // 5. Modal Cambiar Contraseña Admin
  const [mostrarModalPassword, setMostrarModalPassword] = useState(false);
  const [pwdActual, setPwdActual] = useState("");
  const [pwdNueva, setPwdNueva] = useState("");
  const [pwdConfirmar, setPwdConfirmar] = useState("");
  const [guardandoPwd, setGuardandoPwd] = useState(false);
  const [pwdMsg, setPwdMsg] = useState("");
  const [pwdErr, setPwdErr] = useState("");

  // Presets de horarios del CETI
  const horariosDisponibles = [
    "07:00 - 08:30 (Mañana)",
    "08:30 - 10:00 (Mañana)",
    "10:30 - 12:00 (Mañana)",
    "14:00 - 15:30 (Tarde)",
    "16:00 - 17:30 (Tarde)",
    "18:30 - 20:00 (Noche)",
    "20:00 - 21:30 (Noche)",
    "08:00 - 13:00 (Sábados Intensivo)"
  ];

  const diasDisponibles = [
    "Lunes a Viernes",
    "Lunes, Miércoles y Viernes",
    "Martes y Jueves",
    "Sábados Intensivo"
  ];

  // ===================== CARGA DE DATOS =====================
  useEffect(() => {
    cargarEstadisticas();
    cargarDocentes();
    cargarCursos();
  }, []);

  function mostrarNotificacion(mensaje, tipo = "exito") {
    if (tipo === "exito") {
      setAlertaExito(mensaje);
      setTimeout(() => setAlertaExito(""), 4000);
    } else {
      setAlertaError(mensaje);
      setTimeout(() => setAlertaError(""), 5000);
    }
  }

  async function cargarEstadisticas() {
    setLoadingStats(true);
    try {
      const res = await api.get("admin/estadisticas/");
      setEstadisticas(res.data);
    } catch (err) {
      console.error("Error al cargar estadísticas:", err);
    } finally {
      setLoadingStats(false);
    }
  }

  async function cargarDocentes() {
    setLoadingDocentes(true);
    try {
      const res = await api.get("admin/docentes/");
      setDocentes(res.data || []);
    } catch (err) {
      console.error("Error al cargar docentes:", err);
    } finally {
      setLoadingDocentes(false);
    }
  }

  async function cargarCursos() {
    setLoadingCursos(true);
    try {
      const res = await api.get("paralelos/");
      setCursos(res.data || []);
    } catch (err) {
      console.error("Error al cargar cursos:", err);
    } finally {
      setLoadingCursos(false);
    }
  }

  // ===================== ACCIONES DOCENTE =====================
  function abrirModalCrearDocente() {
    setDocenteEditando(null);
    setDocenteNombre("");
    setDocenteApellido("");
    setDocenteEmail("");
    setDocenteCi("");
    setDocentePassword("");
    setMostrarModalDocente(true);
  }

  function abrirModalEditarDocente(doc) {
    setDocenteEditando(doc);
    setDocenteNombre(doc.nombre || "");
    setDocenteApellido(doc.apellido || "");
    setDocenteEmail(doc.email || "");
    setDocenteCi(doc.ci ? String(doc.ci) : "");
    setDocentePassword("");
    setMostrarModalDocente(true);
  }

  async function handleGuardarDocente(e) {
    e.preventDefault();
    setGuardandoDocente(true);

    try {
      if (docenteEditando) {
        await api.put(`admin/docentes/${docenteEditando.id}/`, {
          nombre: docenteNombre.trim(),
          apellido: docenteApellido.trim(),
          email: docenteEmail.trim().toLowerCase(),
          ci: docenteCi.trim() || null,
          activo: docenteEditando.activo
        });
        mostrarNotificacion(`Docente "${docenteNombre} ${docenteApellido}" actualizado exitosamente.`);
        setMostrarModalDocente(false);
      } else {
        const res = await api.post("admin/docentes/", {
          nombre: docenteNombre.trim(),
          apellido: docenteApellido.trim(),
          email: docenteEmail.trim().toLowerCase(),
          ci: docenteCi.trim() || null,
          password: docentePassword.trim() || null
        });

        setMostrarModalDocente(false);
        const fueNuevo = res.data.es_nuevo !== false;
        const msg = res.data.detail || (fueNuevo ? "Docente registrado exitosamente en el CETI." : "Docente actualizado (se conservó su contraseña actual).");
        mostrarNotificacion(msg);

        if (res.data.docente && res.data.docente.password_inicial) {
          setCredencialesData({
            nombre: res.data.docente.nombre_completo,
            email: res.data.docente.email,
            ci: res.data.docente.ci || "No registrado",
            password: res.data.docente.password_inicial,
            es_nuevo: fueNuevo
          });
          setCopiado(false);
          setMostrarModalCredenciales(true);
        }
      }

      await cargarDocentes();
      await cargarEstadisticas();
    } catch (err) {
      const msg = err.response?.data?.detail || "Error al procesar el docente.";
      mostrarNotificacion(msg, "error");
    } finally {
      setGuardandoDocente(false);
    }
  }

  async function handleToggleActivoDocente(doc) {
    try {
      await api.put(`admin/docentes/${doc.id}/`, {
        nombre: doc.nombre,
        apellido: doc.apellido,
        email: doc.email,
        ci: doc.ci,
        activo: !doc.activo
      });
      mostrarNotificacion(`Docente "${doc.nombre_completo}" ${!doc.activo ? "activado" : "desactivado"}.`);
      await cargarDocentes();
      await cargarEstadisticas();
    } catch (err) {
      mostrarNotificacion("Error al modificar estado del docente.", "error");
    }
  }

  async function handleResetPasswordDocente(doc) {
    if (!window.confirm(`¿Deseas generar una nueva contraseña para ${doc.nombre_completo}?`)) return;

    try {
      const res = await api.post(`admin/docentes/${doc.id}/reset-password/`);
      setCredencialesData({
        nombre: doc.nombre_completo,
        email: doc.email,
        ci: doc.ci || "No registrado",
        password: res.data.nueva_password
      });
      setCopiado(false);
      setMostrarModalCredenciales(true);
      mostrarNotificacion(`Contraseña temporal generada para ${doc.nombre_completo}.`);
    } catch (err) {
      mostrarNotificacion("Error al restablecer contraseña.", "error");
    }
  }

  // ===================== ACCIONES CURSO =====================
  function abrirModalCrearCurso() {
    setCursoEditando(null);
    setCursoNombre("");
    setCursoModalidad("REGULAR");
    setCursoBimestre("Bimestre I");
    setCursoMes("Bimestre Completo");
    setCursoHorario("07:00 - 08:30 (Mañana)");
    setCursoDias("Lunes a Viernes");
    setCursoDocenteId(docentes.length > 0 ? docentes[0].id : "");
    setMostrarModalCurso(true);
  }

  function abrirModalEditarCurso(c) {
    setCursoEditando(c);
    setCursoNombre(c.nombre || "");
    setCursoModalidad(c.modalidad || "REGULAR");
    setCursoBimestre(c.bimestre || "Bimestre I");
    setCursoMes(c.mes || "Bimestre Completo");
    setCursoHorario(c.horario || "07:00 - 08:30 (Mañana)");
    setCursoDias(c.dias || "Lunes a Viernes");
    setCursoDocenteId(c.docente_id || "");
    setMostrarModalCurso(true);
  }

  async function handleGuardarCurso(e) {
    e.preventDefault();
    if (!cursoNombre.trim()) {
      mostrarNotificacion("El nombre del curso/paralelo es obligatorio.", "error");
      return;
    }

    setGuardandoCurso(true);
    const mesFinal = cursoModalidad === "REGULAR" ? "Bimestre Completo" : cursoMes;

    try {
      const payload = {
        nombre: cursoNombre.trim(),
        nivel_mcer: "6.1 (B2)",
        modalidad: cursoModalidad,
        bimestre: cursoBimestre,
        mes: mesFinal,
        horario: cursoHorario,
        dias: cursoDias,
        docente_id: cursoDocenteId || null,
        activo: cursoEditando ? cursoEditando.activo : true
      };

      if (cursoEditando) {
        await api.put(`paralelos/${cursoEditando.id}/`, payload);
        mostrarNotificacion(`Curso "${cursoNombre}" actualizado correctamente.`);
      } else {
        await api.post("paralelos/", payload);
        mostrarNotificacion(`Curso 6.1 "${cursoNombre}" creado exitosamente.`);
      }

      setMostrarModalCurso(false);
      await cargarCursos();
      await cargarDocentes();
      await cargarEstadisticas();
    } catch (err) {
      mostrarNotificacion("Error al guardar el curso/paralelo.", "error");
    } finally {
      setGuardandoCurso(false);
    }
  }

  async function handleReasignarDocenteRapido(cursoId, nuevoDocenteId) {
    try {
      await api.post("admin/cursos/asignar-docente/", {
        curso_id: cursoId,
        docente_id: nuevoDocenteId
      });
      mostrarNotificacion("Docente asignado correctamente al curso.");
      await cargarCursos();
      await cargarDocentes();
      await cargarEstadisticas();
    } catch (err) {
      mostrarNotificacion("Error al reasignar docente.", "error");
    }
  }

  async function handleVerEstudiantesCurso(curso) {
    setCursoSeleccionadoEstudiantes(curso);
    setMostrarModalEstudiantes(true);
    setCargandoEstudiantesCurso(true);

    try {
      const res = await api.get(`paralelos/${curso.id}/estudiantes/`);
      setListaEstudiantesCurso(res.data || []);
    } catch (err) {
      console.error("Error al cargar estudiantes:", err);
      setListaEstudiantesCurso([]);
    } finally {
      setCargandoEstudiantesCurso(false);
    }
  }

  // ===================== CAMBIAR CONTRASEÑA ADMIN =====================
  async function handleCambiarPassword(e) {
    e.preventDefault();
    setPwdErr("");
    setPwdMsg("");

    if (pwdNueva.length < 6) {
      setPwdErr("La contraseña debe tener al menos 6 caracteres.");
      return;
    }
    if (pwdNueva !== pwdConfirmar) {
      setPwdErr("Las contraseñas no coinciden.");
      return;
    }

    setGuardandoPwd(true);
    try {
      const res = await api.post("auth/cambiar-password/", {
        password_actual: pwdActual,
        nueva_password: pwdNueva,
        confirmar_password: pwdConfirmar
      });
      setPwdMsg(res.data?.detail || "Contraseña actualizada exitosamente.");
      setTimeout(() => {
        setMostrarModalPassword(false);
        setPwdActual("");
        setPwdNueva("");
        setPwdConfirmar("");
        setPwdMsg("");
      }, 2000);
    } catch (err) {
      setPwdErr(err.response?.data?.detail || "Error al actualizar contraseña.");
    } finally {
      setGuardandoPwd(false);
    }
  }

  // ===================== FILTROS =====================
  const bimestresLista = [
    { id: "Bimestre I", label: "Bimestre I (Ene - Feb)" },
    { id: "Bimestre II", label: "Bimestre II (Mar - Abr)" },
    { id: "Bimestre III", label: "Bimestre III (May - Jun)" },
    { id: "Bimestre IV", label: "Bimestre IV (Jul - Ago)" },
    { id: "Bimestre V", label: "Bimestre V (Sep - Oct)" },
    { id: "Bimestre VI", label: "Bimestre VI (Nov - Dic)" }
  ];

  const docentesFiltrados = docentes.filter((d) => {
    const q = busquedaDocente.toLowerCase().trim();
    const coincide =
      d.nombre_completo.toLowerCase().includes(q) ||
      d.email.toLowerCase().includes(q) ||
      (d.ci && String(d.ci).includes(q));

    if (filtroEstadoDocente === "activos") return coincide && d.activo;
    if (filtroEstadoDocente === "inactivos") return coincide && !d.activo;
    return coincide;
  });

  const cursosFiltrados = cursos.filter((c) => {
    const q = busquedaCurso.toLowerCase().trim();
    const coincideTexto =
      c.nombre.toLowerCase().includes(q) ||
      (c.docente_nombre && c.docente_nombre.toLowerCase().includes(q)) ||
      (c.horario && c.horario.toLowerCase().includes(q));

    const coincideBimestre = filtroBimestre === "todos" || c.bimestre === filtroBimestre;
    const coincideModalidad = filtroModalidad === "todos" || c.modalidad === filtroModalidad;
    const coincideDocente =
      filtroDocente === "todos" ||
      (filtroDocente === "sin_docente" ? !c.docente_id : c.docente_id === filtroDocente);

    return coincideTexto && coincideBimestre && coincideModalidad && coincideDocente;
  });

  const cursosSinDocente = cursos.filter((c) => !c.docente_id);

  return (
    <>
      <div className="app-layout">
        {/* SIDEBAR */}
        <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} isOpen={sidebarOpen} />

      {/* CONTENIDO PRINCIPAL FLUIDO */}
      <div className="main-content-wrapper">
        {/* TOPBAR LIMPIA Y ESPACIADA */}
        <header className="topbar">
          <div style={{ display: "flex", alignItems: "center", gap: "1rem", minWidth: 0 }}>
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="btn-toggle-sidebar"
              title={sidebarOpen ? "Ocultar menú lateral" : "Mostrar menú lateral"}
            >
              <Menu size={18} />
              {!sidebarOpen && <span style={{ marginLeft: "0.3rem" }}>{t("menu")}</span>}
            </button>
            <div className="topbar-title">
              <h1 style={{ fontSize: "1.2rem", fontWeight: "800", color: "var(--vino-primary)", margin: 0 }}>
                {activeTab === "dashboard" && "Dashboard Ejecutivo y Estadísticas"}
                {activeTab === "docentes" && "Gestión de Plantel Docente"}
                {activeTab === "cursos" && "Cursos Nivel 6.1 (Equivalente B2)"}
                {activeTab === "asignaciones" && "Distribución y Asignación Docente"}
              </h1>
              <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", margin: "0.15rem 0 0 0" }}>
                Centro de Enseñanza y Traducción de Idiomas • CETI
              </p>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexShrink: 0 }}>
            <LanguageToggle />
            <span
              className="badge"
              style={{
                margin: 0,
                fontSize: "0.72rem",
                padding: "0.3rem 0.65rem",
                background: "var(--vino-subtle)",
                color: "var(--vino-primary)",
                border: "1px solid var(--vino-border)"
              }}
            >
              ADMINISTRADOR
            </span>
            <button
              onClick={() => setMostrarModalPassword(true)}
              className="btn-secondary"
              style={{ padding: "0.45rem 0.75rem", fontSize: "0.8rem", display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
              title="Seguridad de la cuenta"
            >
              <Lock size={14} />
              <span>Seguridad</span>
            </button>
          </div>
        </header>

        {/* NOTIFICACIONES */}
        {alertaExito && (
          <div style={{ margin: "1rem 2.5rem 0", background: "#F0FDF4", border: "1px solid #BBF7D0", color: "#15803D", padding: "0.65rem 1.25rem", borderRadius: "0.65rem", display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.85rem" }}>
            <CheckCircle2 size={16} />
            <span>{alertaExito}</span>
          </div>
        )}
        {alertaError && (
          <div style={{ margin: "1rem 2.5rem 0", background: "#FEF2F2", border: "1px solid #FECACA", color: "#DC2626", padding: "0.65rem 1.25rem", borderRadius: "0.65rem", display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.85rem" }}>
            <AlertCircle size={16} />
            <span>{alertaError}</span>
          </div>
        )}

        {/* CUERPO DE PÁGINA (PAGE-BODY DE ANCHO COMPLETO) */}
        <main className="page-body">
          {/* ======================================================== */}
          {/* TAB 1: DASHBOARD Y MÉTRICAS                             */}
          {/* ======================================================== */}
          {activeTab === "dashboard" && (
            <div>
              {/* BANNER INSTITUCIONAL DEL MODELO ACADÉMICO */}
              <div
                style={{
                  background: "linear-gradient(135deg, #7B1832 0%, #4B0E1E 100%)",
                  borderRadius: "1rem",
                  padding: "1.75rem 2rem",
                  color: "#FFFFFF",
                  marginBottom: "1.75rem",
                  boxShadow: "0 8px 24px rgba(123, 24, 50, 0.2)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "1.25rem"
                }}
              >
                <div style={{ maxWidth: "720px" }}>
                  <div style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", background: "rgba(255, 255, 255, 0.15)", padding: "0.2rem 0.65rem", borderRadius: "999px", fontSize: "0.72rem", fontWeight: "700", letterSpacing: "0.05em", marginBottom: "0.65rem" }}>
                    <Sparkles size={13} /> MODELO ACADÉMICO CETI • B2
                  </div>
                  <h2 style={{ fontSize: "1.35rem", fontWeight: "800", marginBottom: "0.35rem", letterSpacing: "-0.01em" }}>
                    Gestión Académica del Nivel 6.1 (Equivalente B2 MCER)
                  </h2>
                  <p style={{ fontSize: "0.85rem", opacity: 0.92, lineHeight: "1.5" }}>
                    El sistema opera por <strong>bimestres académicos</strong> con horarios asignados y dos modalidades:
                    <strong> Cursos Regulares</strong> (completan el 6.1 en ese bimestre / 2 meses) y
                    <strong> Cursos Acelerados</strong> (1 mes de duración, completando 2 cursos en 2 bimestres).
                  </p>
                </div>
                <div style={{ display: "flex", gap: "0.65rem" }}>
                  <button
                    onClick={abrirModalCrearCurso}
                    style={{
                      background: "#FFFFFF",
                      color: "var(--vino-primary)",
                      border: "none",
                      padding: "0.65rem 1.15rem",
                      borderRadius: "0.65rem",
                      fontWeight: "700",
                      fontSize: "0.82rem",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.4rem",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.15)"
                    }}
                  >
                    <PlusCircle size={15} /> Crear Curso 6.1
                  </button>
                  <button
                    onClick={abrirModalCrearDocente}
                    style={{
                      background: "rgba(255, 255, 255, 0.15)",
                      color: "#FFFFFF",
                      border: "1px solid rgba(255, 255, 255, 0.3)",
                      padding: "0.65rem 1.15rem",
                      borderRadius: "0.65rem",
                      fontWeight: "700",
                      fontSize: "0.82rem",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.4rem"
                    }}
                  >
                    <Users size={15} /> Nuevo Docente
                  </button>
                </div>
              </div>

              {/* TARJETAS KPI */}
              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-icon-wrapper" style={{ background: "var(--vino-subtle)", color: "var(--vino-primary)" }}>
                    <Users size={22} />
                  </div>
                  <div className="kpi-content">
                    <span className="kpi-title">Docentes CETI</span>
                    <span className="kpi-value">{loadingStats ? "..." : estadisticas?.total_docentes || 0}</span>
                    <span style={{ fontSize: "0.72rem", color: "#16A34A", fontWeight: "600" }}>
                      {loadingStats ? "" : `${estadisticas?.docentes_activos || 0} habilitados`}
                    </span>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-icon-wrapper" style={{ background: "#EFF6FF", color: "#2563EB" }}>
                    <Layers size={22} />
                  </div>
                  <div className="kpi-content">
                    <span className="kpi-title">Cursos 6.1 (B2)</span>
                    <span className="kpi-value">{loadingStats ? "..." : estadisticas?.total_cursos_6_1 || 0}</span>
                    <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                      {loadingStats ? "" : `${estadisticas?.cursos_regulares || 0} Reg. • ${estadisticas?.cursos_acelerados || 0} Acel.`}
                    </span>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-icon-wrapper" style={{ background: "#F0FDF4", color: "#16A34A" }}>
                    <GraduationCap size={22} />
                  </div>
                  <div className="kpi-content">
                    <span className="kpi-title">Estudiantes en 6.1</span>
                    <span className="kpi-value">{loadingStats ? "..." : estadisticas?.total_estudiantes || 0}</span>
                    <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>Matriculados</span>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-icon-wrapper" style={{ background: "#FEF3C7", color: "#D97706" }}>
                    <BookOpen size={22} />
                  </div>
                  <div className="kpi-content">
                    <span className="kpi-title">Ensayos Evaluados</span>
                    <span className="kpi-value">{loadingStats ? "..." : estadisticas?.total_ensayos || 0}</span>
                    <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                      {loadingStats ? "" : `${estadisticas?.total_consignas || 0} consignas`}
                    </span>
                  </div>
                </div>
              </div>

              {/* DISTRIBUCIÓN POR BIMESTRE Y MODALIDAD */}
              <div className="admin-card" style={{ marginBottom: "1.75rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem", flexWrap: "wrap", gap: "0.5rem" }}>
                  <div>
                    <h3 style={{ fontSize: "1.05rem", fontWeight: "800", color: "var(--text-main)", margin: 0 }}>
                      Distribución Académica por Bimestres (Gestión 2026)
                    </h3>
                    <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", margin: "0.2rem 0 0 0" }}>
                      Planificación de cursos Regulares (2 meses) y Acelerados (1 mes)
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: "1rem", fontSize: "0.78rem", fontWeight: "600" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                      <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: "var(--vino-primary)" }}></span> Regular (2 meses)
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                      <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#2563EB" }}></span> Acelerado (1 mes)
                    </span>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "1rem" }}>
                  {(estadisticas?.distribucion_bimestres || bimestresLista.map(b => ({ bimestre: b.id, regulares: 0, acelerados: 0, total: 0 }))).map((b, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: "#F8FAFC",
                        border: "1px solid var(--border-light)",
                        borderRadius: "0.75rem",
                        padding: "1rem",
                        textAlign: "center"
                      }}
                    >
                      <span style={{ fontSize: "0.82rem", fontWeight: "700", color: "var(--text-main)", display: "block", marginBottom: "0.4rem" }}>
                        {b.bimestre}
                      </span>
                      <div style={{ fontSize: "1.5rem", fontWeight: "800", color: "var(--text-main)", marginBottom: "0.4rem" }}>
                        {b.total} <span style={{ fontSize: "0.75rem", fontWeight: "500", color: "var(--text-muted)" }}>cursos</span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "center", gap: "0.4rem", fontSize: "0.72rem" }}>
                        <span className="admin-badge-regular">{b.regulares} Reg.</span>
                        <span className="admin-badge-acelerado">{b.acelerados} Acel.</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* ACCESOS DIRECTOS */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1.25rem" }}>
                <div
                  onClick={() => setActiveTab("docentes")}
                  className="admin-card"
                  style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "1rem" }}
                >
                  <div style={{ width: "42px", height: "42px", borderRadius: "0.75rem", background: "var(--vino-subtle)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--vino-primary)", flexShrink: 0 }}>
                    <Users size={20} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <h4 style={{ fontSize: "0.95rem", fontWeight: "800", color: "var(--text-main)", margin: 0 }}>Plantel Docente</h4>
                    <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: "0.15rem 0 0 0" }}>Crear docentes, generar credenciales y ver cursos a cargo</p>
                  </div>
                  <ChevronRight size={16} color="#94A3B8" />
                </div>

                <div
                  onClick={() => setActiveTab("cursos")}
                  className="admin-card"
                  style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "1rem" }}
                >
                  <div style={{ width: "42px", height: "42px", borderRadius: "0.75rem", background: "#EFF6FF", display: "flex", alignItems: "center", justifyContent: "center", color: "#2563EB", flexShrink: 0 }}>
                    <Layers size={20} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <h4 style={{ fontSize: "0.95rem", fontWeight: "800", color: "var(--text-main)", margin: 0 }}>Cursos Nivel 6.1 (B2)</h4>
                    <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: "0.15rem 0 0 0" }}>Gestionar paralelos, horarios, regulares y acelerados</p>
                  </div>
                  <ChevronRight size={16} color="#94A3B8" />
                </div>

                <div
                  onClick={() => setActiveTab("asignaciones")}
                  className="admin-card"
                  style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "1rem" }}
                >
                  <div style={{ width: "42px", height: "42px", borderRadius: "0.75rem", background: "#F0FDF4", display: "flex", alignItems: "center", justifyContent: "center", color: "#16A34A", flexShrink: 0 }}>
                    <GraduationCap size={20} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <h4 style={{ fontSize: "0.95rem", fontWeight: "800", color: "var(--text-main)", margin: 0 }}>Asignación Académica</h4>
                    <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: "0.15rem 0 0 0" }}>Distribuir horarios y cursos a docentes en tiempo real</p>
                  </div>
                  <ChevronRight size={16} color="#94A3B8" />
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 2: GESTIÓN DE DOCENTES                              */}
          {/* ======================================================== */}
          {activeTab === "docentes" && (
            <div>
              {/* TOOLBAR CON BOTÓN Y FILTROS ESTILIZADOS */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem", flexWrap: "wrap", gap: "1rem" }}>
                <div style={{ display: "flex", gap: "0.75rem", flex: 1, minWidth: "280px", alignItems: "center" }}>
                  <div style={{ flex: 1, position: "relative" }}>
                    <Search size={15} color="#94A3B8" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }} />
                    <input
                      className="input-field"
                      style={{ paddingLeft: "2.35rem", fontSize: "0.85rem", height: "42px", boxSizing: "border-box" }}
                      placeholder="Buscar docente por nombre, correo o C.I..."
                      value={busquedaDocente}
                      onChange={(e) => setBusquedaDocente(e.target.value)}
                    />
                  </div>
                  <select
                    className="filter-select"
                    value={filtroEstadoDocente}
                    onChange={(e) => setFiltroEstadoDocente(e.target.value)}
                  >
                    <option value="todos">Todos los estados</option>
                    <option value="activos">Solo Activos</option>
                    <option value="inactivos">Solo Inactivos</option>
                  </select>
                </div>

                <button
                  onClick={abrirModalCrearDocente}
                  className="btn-primary"
                  style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", padding: "0 1.25rem", height: "42px", width: "auto", margin: 0 }}
                >
                  <PlusCircle size={16} />
                  <span>Nuevo Docente</span>
                </button>
              </div>

              {/* LISTA EN GRID BALANCEADO */}
              {loadingDocentes ? (
                <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-muted)" }}>
                  <RefreshCw className="animate-spin" size={24} style={{ margin: "0 auto 0.5rem auto" }} />
                  <p>Cargando información del plantel docente...</p>
                </div>
              ) : docentesFiltrados.length === 0 ? (
                <div className="admin-card" style={{ textAlign: "center", padding: "3rem" }}>
                  <Users size={36} color="#94A3B8" style={{ margin: "0 auto 0.75rem auto" }} />
                  <h3 style={{ fontSize: "1rem", fontWeight: "700", color: "var(--text-main)" }}>No se encontraron docentes</h3>
                  <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginTop: "0.25rem" }}>
                    {busquedaDocente ? "No hay resultados para la búsqueda ingresada." : "Comienza creando el primer docente del CETI con el botón 'Nuevo Docente'."}
                  </p>
                </div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(360px, 1fr))", gap: "1.25rem" }}>
                  {docentesFiltrados.map((doc) => (
                    <div key={doc.id} className="admin-card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                      <div>
                        {/* Cabecera Docente */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.85rem" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                            <div
                              style={{
                                width: "42px",
                                height: "42px",
                                borderRadius: "0.75rem",
                                background: doc.activo ? "var(--vino-subtle)" : "#F1F5F9",
                                color: doc.activo ? "var(--vino-primary)" : "#64748B",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontWeight: "800",
                                fontSize: "1rem"
                              }}
                            >
                              {doc.nombre ? doc.nombre[0].toUpperCase() : "D"}
                            </div>
                            <div>
                              <h3 style={{ fontSize: "0.98rem", fontWeight: "800", color: "var(--text-main)", margin: 0 }}>
                                {doc.nombre_completo}
                              </h3>
                              <span style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                                {doc.email} {doc.ci ? `• C.I. ${doc.ci}` : ""}
                              </span>
                            </div>
                          </div>

                          <span
                            style={{
                              fontSize: "0.7rem",
                              fontWeight: "700",
                              padding: "0.2rem 0.55rem",
                              borderRadius: "999px",
                              background: doc.activo ? "#F0FDF4" : "#FEF2F2",
                              color: doc.activo ? "#16A34A" : "#DC2626",
                              border: `1px solid ${doc.activo ? "#BBF7D0" : "#FECACA"}`
                            }}
                          >
                            {doc.activo ? "Activo" : "Inactivo"}
                          </span>
                        </div>

                        {/* Métricas del docente */}
                        <div style={{ display: "flex", gap: "0.75rem", background: "#F8FAFC", padding: "0.6rem 0.85rem", borderRadius: "0.6rem", marginBottom: "0.85rem", fontSize: "0.78rem" }}>
                          <div style={{ flex: 1 }}>
                            <span style={{ color: "var(--text-muted)", display: "block", fontSize: "0.7rem" }}>Cursos 6.1 a cargo</span>
                            <strong style={{ color: "var(--text-main)", fontSize: "0.95rem" }}>{doc.total_cursos}</strong>
                          </div>
                          <div style={{ flex: 1, borderLeft: "1px solid var(--border-light)", paddingLeft: "0.75rem" }}>
                            <span style={{ color: "var(--text-muted)", display: "block", fontSize: "0.7rem" }}>Estudiantes totales</span>
                            <strong style={{ color: "var(--text-main)", fontSize: "0.95rem" }}>{doc.total_estudiantes}</strong>
                          </div>
                        </div>

                        {/* Cursos asignados con Horario y Badge estilizado */}
                        <div style={{ marginBottom: "1rem" }}>
                          <span style={{ fontSize: "0.72rem", fontWeight: "700", color: "var(--text-muted)", textTransform: "uppercase", display: "block", marginBottom: "0.45rem" }}>
                            Cursos Asignados ({doc.cursos?.length || 0}):
                          </span>
                          {doc.cursos && doc.cursos.length > 0 ? (
                            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
                              {doc.cursos.map((c) => (
                                <span
                                  key={c.id}
                                  className={c.modalidad === "ACELERADO" ? "admin-badge-acelerado" : "admin-badge-regular"}
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "0.35rem",
                                    padding: "0.3rem 0.65rem",
                                    borderRadius: "0.45rem",
                                    fontSize: "0.76rem",
                                    fontWeight: "700",
                                    background: c.modalidad === "ACELERADO" ? "#EFF6FF" : "#FDF2F4",
                                    color: c.modalidad === "ACELERADO" ? "#1D4ED8" : "#7B1832",
                                    border: `1px solid ${c.modalidad === "ACELERADO" ? "#BFDBFE" : "rgba(123, 24, 50, 0.28)"}`
                                  }}
                                  title={`${c.bimestre} • ${c.horario || "07:00 - 08:30"}`}
                                >
                                  <span>{c.nombre}</span>
                                  <span style={{ opacity: 0.85, fontWeight: "500", fontSize: "0.7rem" }}>
                                    ({c.modalidad === "ACELERADO" ? "Acel." : "Reg."} • {c.horario ? c.horario.split(" ")[0] : "07:00"})
                                  </span>
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span style={{ fontSize: "0.75rem", color: "#94A3B8", fontStyle: "italic" }}>
                              Sin cursos asignados actualmente.
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Botones de acción */}
                      <div style={{ display: "flex", gap: "0.5rem", borderTop: "1px solid var(--border-light)", paddingTop: "0.75rem" }}>
                        <button
                          onClick={() => abrirModalEditarDocente(doc)}
                          className="btn-secondary"
                          style={{ flex: 1, padding: "0.45rem 0.65rem", fontSize: "0.78rem", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.3rem" }}
                        >
                          <Edit3 size={13} /> Editar
                        </button>
                        <button
                          onClick={() => handleResetPasswordDocente(doc)}
                          className="btn-secondary"
                          style={{ padding: "0.45rem 0.65rem", fontSize: "0.78rem", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.3rem" }}
                          title="Restablecer contraseña temporal"
                        >
                          <KeyRound size={13} /> Clave
                        </button>
                        <button
                          onClick={() => handleToggleActivoDocente(doc)}
                          style={{
                            background: doc.activo ? "#FEF2F2" : "#F0FDF4",
                            border: `1px solid ${doc.activo ? "#FECACA" : "#BBF7D0"}`,
                            color: doc.activo ? "#DC2626" : "#16A34A",
                            borderRadius: "0.5rem",
                            padding: "0.45rem 0.65rem",
                            fontSize: "0.78rem",
                            cursor: "pointer",
                            fontWeight: "600"
                          }}
                          title={doc.activo ? "Desactivar docente" : "Reactivar docente"}
                        >
                          {doc.activo ? <UserX size={13} /> : <UserCheck size={13} />}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 3: CURSOS NIVEL 6.1 (B2) CON HORARIOS               */}
          {/* ======================================================== */}
          {activeTab === "cursos" && (
            <div>
              {/* FILTROS Y ACCIÓN */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem", flexWrap: "wrap", gap: "0.85rem" }}>
                <div style={{ display: "flex", gap: "0.65rem", flex: 1, minWidth: "300px", flexWrap: "wrap", alignItems: "center" }}>
                  <div style={{ flex: 1, minWidth: "180px", position: "relative" }}>
                    <Search size={15} color="#94A3B8" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }} />
                    <input
                      className="input-field"
                      style={{ paddingLeft: "2.35rem", fontSize: "0.82rem", height: "42px", boxSizing: "border-box" }}
                      placeholder="Buscar curso, horario o docente..."
                      value={busquedaCurso}
                      onChange={(e) => setBusquedaCurso(e.target.value)}
                    />
                  </div>

                  <select
                    className="filter-select"
                    value={filtroBimestre}
                    onChange={(e) => setFiltroBimestre(e.target.value)}
                  >
                    <option value="todos">Todos los Bimestres</option>
                    {bimestresLista.map((b) => (
                      <option key={b.id} value={b.id}>{b.label}</option>
                    ))}
                  </select>

                  <select
                    className="filter-select"
                    value={filtroModalidad}
                    onChange={(e) => setFiltroModalidad(e.target.value)}
                  >
                    <option value="todos">Todas las Modalidades</option>
                    <option value="REGULAR">📘 Regular (2 meses)</option>
                    <option value="ACELERADO">⚡ Acelerado (1 mes)</option>
                  </select>

                  <select
                    className="filter-select"
                    value={filtroDocente}
                    onChange={(e) => setFiltroDocente(e.target.value)}
                  >
                    <option value="todos">Todos los Docentes</option>
                    <option value="sin_docente">⚠️ Sin Docente Asignado</option>
                    {docentes.map((d) => (
                      <option key={d.id} value={d.id}>{d.nombre_completo}</option>
                    ))}
                  </select>
                </div>

                <button
                  onClick={abrirModalCrearCurso}
                  className="btn-primary"
                  style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", padding: "0 1.25rem", height: "42px", width: "auto", margin: 0 }}
                >
                  <PlusCircle size={16} />
                  <span>Crear Curso 6.1</span>
                </button>
              </div>

              {/* LISTADO DE CURSOS */}
              {loadingCursos ? (
                <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-muted)" }}>
                  <RefreshCw className="animate-spin" size={24} style={{ margin: "0 auto 0.5rem auto" }} />
                  <p>Cargando cursos 6.1...</p>
                </div>
              ) : cursosFiltrados.length === 0 ? (
                <div className="admin-card" style={{ textAlign: "center", padding: "3rem" }}>
                  <Layers size={36} color="#94A3B8" style={{ margin: "0 auto 0.75rem auto" }} />
                  <h3 style={{ fontSize: "1rem", fontWeight: "700", color: "var(--text-main)" }}>No hay cursos con los filtros seleccionados</h3>
                  <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginTop: "0.25rem" }}>
                    Ajusta los filtros o crea un nuevo curso para este bimestre con el botón 'Crear Curso 6.1'.
                  </p>
                </div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: "1.25rem" }}>
                  {cursosFiltrados.map((c) => (
                    <div key={c.id} className="admin-card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                      <div>
                        {/* Cabecera Curso */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.75rem" }}>
                          <div>
                            <span
                              className={c.modalidad === "ACELERADO" ? "admin-badge-acelerado" : "admin-badge-regular"}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "0.3rem",
                                padding: "0.25rem 0.6rem",
                                borderRadius: "0.4rem",
                                fontSize: "0.74rem",
                                fontWeight: "700",
                                background: c.modalidad === "ACELERADO" ? "#EFF6FF" : "#FDF2F4",
                                color: c.modalidad === "ACELERADO" ? "#1D4ED8" : "#7B1832",
                                border: `1px solid ${c.modalidad === "ACELERADO" ? "#BFDBFE" : "rgba(123, 24, 50, 0.28)"}`,
                                marginBottom: "0.4rem"
                              }}
                            >
                              {c.modalidad === "ACELERADO" ? "⚡ Acelerado (1 mes)" : "📘 Regular (2 meses)"}
                            </span>
                            <h3 style={{ fontSize: "1.1rem", fontWeight: "800", color: "var(--text-main)", margin: 0 }}>
                              {c.nombre}
                            </h3>
                          </div>
                          <span className="badge" style={{ margin: 0, fontSize: "0.72rem", padding: "0.2rem 0.55rem" }}>
                            Nivel {c.nivel_mcer || "6.1 (B2)"}
                          </span>
                        </div>

                        {/* Detalles de Periodo y HORARIO */}
                        <div style={{ background: "#F8FAFC", padding: "0.75rem 0.85rem", borderRadius: "0.6rem", marginBottom: "0.85rem", fontSize: "0.78rem", display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", color: "var(--text-main)" }}>
                            <Calendar size={13} color="#64748B" />
                            <strong>{c.bimestre || "Bimestre I"}</strong>
                            <span style={{ color: "var(--text-muted)" }}>• {c.modalidad === "ACELERADO" ? (c.mes || "Mes 1") : "Bimestre Completo"}</span>
                          </div>

                          {/* HORARIO DEL CURSO DESTACADO */}
                          <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", color: "var(--vino-primary)", fontWeight: "700", fontSize: "0.8rem", background: "#FFFFFF", padding: "0.35rem 0.6rem", borderRadius: "0.45rem", border: "1px solid var(--border-light)" }}>
                            <Clock size={14} color="var(--vino-primary)" />
                            <span>{c.dias || "Lunes a Viernes"} • {c.horario || "07:00 - 08:30"}</span>
                          </div>
                        </div>

                        {/* Docente Asignado */}
                        <div style={{ marginBottom: "0.85rem" }}>
                          <span style={{ fontSize: "0.72rem", fontWeight: "700", color: "var(--text-muted)", textTransform: "uppercase", display: "block", marginBottom: "0.3rem" }}>
                            Docente Responsable:
                          </span>
                          {c.docente_id ? (
                            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", background: "#FFFFFF", border: "1px solid var(--border-light)", padding: "0.45rem 0.75rem", borderRadius: "0.5rem" }}>
                              <div style={{ width: "26px", height: "26px", borderRadius: "50%", background: "var(--vino-subtle)", color: "var(--vino-primary)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.75rem", fontWeight: "700" }}>
                                {c.docente_nombre ? c.docente_nombre[0].toUpperCase() : "D"}
                              </div>
                              <span style={{ fontSize: "0.82rem", fontWeight: "700", color: "var(--text-main)" }}>
                                {c.docente_nombre}
                              </span>
                            </div>
                          ) : (
                            <div style={{ background: "#FEF3C7", border: "1px solid #FCD34D", color: "#92400E", padding: "0.45rem 0.75rem", borderRadius: "0.5rem", fontSize: "0.78rem", fontWeight: "600", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                              <AlertCircle size={14} />
                              <span>Sin docente asignado</span>
                            </div>
                          )}
                        </div>

                        {/* Métricas alumnos */}
                        <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginBottom: "0.75rem" }}>
                          👥 <strong>{c.total_estudiantes || 0}</strong> estudiantes inscritos • 📝 <strong>{c.total_consignas || 0}</strong> consignas
                        </div>
                      </div>

                      {/* Botones de acción */}
                      <div style={{ display: "flex", gap: "0.5rem", borderTop: "1px solid var(--border-light)", paddingTop: "0.75rem" }}>
                        <button
                          onClick={() => handleVerEstudiantesCurso(c)}
                          className="btn-secondary"
                          style={{ flex: 1, padding: "0.45rem 0.65rem", fontSize: "0.78rem" }}
                        >
                          Ver Estudiantes ({c.total_estudiantes || 0})
                        </button>
                        <button
                          onClick={() => abrirModalEditarCurso(c)}
                          className="btn-secondary"
                          style={{ padding: "0.45rem 0.65rem", fontSize: "0.78rem", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
                          title="Editar curso y horario"
                        >
                          <Edit3 size={13} /> Editar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 4: ASIGNACIÓN ACADÉMICA (PANEL ARRIBA + GRID COMPLETO) */}
          {/* ======================================================== */}
          {activeTab === "asignaciones" && (
            <div>
              {/* ================= PANEL RESUMEN ARRIBA (IMAGEN 3 REDISEÑADA EN LA CABECERA) ================= */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                  gap: "1.25rem",
                  marginBottom: "1.75rem"
                }}
              >
                {/* CARD 1: COBERTURA ACADÉMICA */}
                <div className="admin-card" style={{ background: "#FFFFFF" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
                    <div style={{ width: "32px", height: "32px", borderRadius: "0.5rem", background: "var(--vino-subtle)", color: "var(--vino-primary)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <ShieldCheck size={18} />
                    </div>
                    <div>
                      <h4 style={{ fontSize: "0.95rem", fontWeight: "800", color: "var(--text-main)", margin: 0 }}>
                        Cobertura Académica 6.1
                      </h4>
                      <span style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>Docentes y cursos asignados</span>
                    </div>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", fontSize: "0.82rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", padding: "0.35rem 0", borderBottom: "1px solid #F1F5F9" }}>
                      <span style={{ color: "var(--text-muted)" }}>Total Cursos Creados:</span>
                      <strong>{cursos.length}</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", padding: "0.35rem 0", borderBottom: "1px solid #F1F5F9" }}>
                      <span style={{ color: "var(--text-muted)" }}>Cursos con Docente:</span>
                      <strong style={{ color: "#16A34A" }}>{cursos.length - cursosSinDocente.length}</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", padding: "0.35rem 0" }}>
                      <span style={{ color: "var(--text-muted)" }}>Cursos sin Docente:</span>
                      <strong style={{ color: cursosSinDocente.length > 0 ? "#DC2626" : "#16A34A" }}>
                        {cursosSinDocente.length}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* CARD 2: BANDEJA DE CURSOS SIN DOCENTE */}
                <div
                  className="admin-card"
                  style={{
                    borderColor: cursosSinDocente.length > 0 ? "#FCD34D" : "#BBF7D0",
                    background: cursosSinDocente.length > 0 ? "#FFFBEB" : "#F0FDF4"
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
                    <div style={{ width: "32px", height: "32px", borderRadius: "0.5rem", background: cursosSinDocente.length > 0 ? "#FEF3C7" : "#DCFCE7", color: cursosSinDocente.length > 0 ? "#D97706" : "#16A34A", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {cursosSinDocente.length > 0 ? <AlertCircle size={18} /> : <CheckCircle size={18} />}
                    </div>
                    <div>
                      <h4 style={{ fontSize: "0.95rem", fontWeight: "800", color: cursosSinDocente.length > 0 ? "#92400E" : "#15803D", margin: 0 }}>
                        {cursosSinDocente.length > 0 ? `Cursos sin Docente (${cursosSinDocente.length})` : "Asignación Completa"}
                      </h4>
                      <span style={{ fontSize: "0.74rem", color: cursosSinDocente.length > 0 ? "#B45309" : "#166534" }}>
                        {cursosSinDocente.length > 0 ? "Requiere asignación inmediata" : "Todos los cursos tienen docente"}
                      </span>
                    </div>
                  </div>

                  {cursosSinDocente.length > 0 ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", maxHeight: "110px", overflowY: "auto" }}>
                      {cursosSinDocente.map((c) => (
                        <div key={c.id} style={{ background: "#FFFFFF", border: "1px solid #FDE68A", padding: "0.45rem 0.75rem", borderRadius: "0.5rem", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                          <div>
                            <strong style={{ fontSize: "0.8rem", color: "var(--text-main)", display: "block" }}>{c.nombre}</strong>
                            <span style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>{c.bimestre} • {c.horario || "07:00 - 08:30"}</span>
                          </div>
                          <select
                            className="filter-select"
                            style={{ height: "32px", fontSize: "0.75rem", padding: "0 0.5rem" }}
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) handleReasignarDocenteRapido(c.id, e.target.value);
                            }}
                          >
                            <option value="" disabled>Asignar...</option>
                            {docentes.filter((d) => d.activo).map((d) => (
                              <option key={d.id} value={d.id}>{d.nombre_completo}</option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ color: "#166534", fontSize: "0.82rem", lineHeight: "1.4", padding: "0.5rem 0" }}>
                      ¡Excelente! Cada curso del Nivel 6.1 cuenta con su docente responsable asignado y visible en el sistema.
                    </div>
                  )}
                </div>

                {/* CARD 3: ESTRUCTURA DEL NIVEL 6.1 (B2) */}
                <div className="admin-card" style={{ background: "#FFFFFF" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
                    <div style={{ width: "32px", height: "32px", borderRadius: "0.5rem", background: "var(--vino-subtle)", color: "var(--vino-primary)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <HelpCircle size={18} />
                    </div>
                    <div>
                      <h4 style={{ fontSize: "0.95rem", fontWeight: "800", color: "var(--text-main)", margin: 0 }}>
                        Estructura Nivel 6.1 (B2)
                      </h4>
                      <span style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>Modelo pedagógico CETI</span>
                    </div>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem", fontSize: "0.78rem", color: "var(--text-muted)", lineHeight: "1.4" }}>
                    <div style={{ background: "#FDF2F4", padding: "0.4rem 0.65rem", borderRadius: "0.45rem", border: "1px solid rgba(123, 24, 50, 0.15)" }}>
                      <strong style={{ color: "var(--vino-primary)", display: "block" }}>📘 Regular (1 Bimestre / 2 Meses)</strong>
                      Los estudiantes cursan todo el bimestre para culminar el curso 6.1.
                    </div>
                    <div style={{ background: "#EFF6FF", padding: "0.4rem 0.65rem", borderRadius: "0.45rem", border: "1px solid #BFDBFE" }}>
                      <strong style={{ color: "#1D4ED8", display: "block" }}>⚡ Acelerado (1 Mes)</strong>
                      Cursan en 1 mes (Mes 1 o Mes 2), logrando terminar 2 cursos en 2 bimestres.
                    </div>
                  </div>
                </div>
              </div>

              {/* ================= LISTA DE DOCENTES Y ASIGNACIONES A ANCHO COMPLETO ================= */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                  <div>
                    <h3 style={{ fontSize: "1.05rem", fontWeight: "800", color: "var(--text-main)", margin: 0 }}>
                      Plantel Docente y Horarios Asignados
                    </h3>
                    <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", margin: "0.15rem 0 0 0" }}>
                      Reasigna o transfiere cursos con sus horarios correspondientes
                    </p>
                  </div>
                  <span style={{ fontSize: "0.8rem", fontWeight: "700", color: "var(--text-muted)" }}>
                    {docentes.length} docente(s) registrado(s)
                  </span>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(460px, 1fr))", gap: "1.25rem" }}>
                  {docentes.map((d) => {
                    const cursosDelDocente = cursos.filter((c) => c.docente_id === d.id);
                    return (
                      <div key={d.id} className="admin-card">
                        {/* Cabecera del Docente */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.85rem", borderBottom: "1px solid var(--border-light)", paddingBottom: "0.75rem" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                            <div style={{ width: "38px", height: "38px", borderRadius: "50%", background: "var(--vino-subtle)", color: "var(--vino-primary)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "800", fontSize: "0.95rem" }}>
                              {d.nombre ? d.nombre[0].toUpperCase() : "D"}
                            </div>
                            <div>
                              <h4 style={{ fontSize: "0.95rem", fontWeight: "800", color: "var(--text-main)", margin: 0 }}>
                                {d.nombre_completo}
                              </h4>
                              <span style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                                {d.email} {d.ci ? `• C.I. ${d.ci}` : ""}
                              </span>
                            </div>
                          </div>
                          <span
                            style={{
                              fontSize: "0.75rem",
                              fontWeight: "700",
                              background: cursosDelDocente.length > 0 ? "var(--vino-subtle)" : "#F1F5F9",
                              color: cursosDelDocente.length > 0 ? "var(--vino-primary)" : "#64748B",
                              padding: "0.25rem 0.65rem",
                              borderRadius: "0.4rem",
                              border: `1px solid ${cursosDelDocente.length > 0 ? "var(--vino-border)" : "#CBD5E1"}`
                            }}
                          >
                            {cursosDelDocente.length} curso(s) a cargo
                          </span>
                        </div>

                        {/* Lista de cursos con Horario y selector de reasignación */}
                        <div style={{ marginBottom: "0.85rem" }}>
                          {cursosDelDocente.length > 0 ? (
                            <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem" }}>
                              {cursosDelDocente.map((c) => (
                                <div
                                  key={c.id}
                                  style={{
                                    background: "#F8FAFC",
                                    border: "1px solid var(--border-light)",
                                    padding: "0.65rem 0.85rem",
                                    borderRadius: "0.55rem",
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    gap: "0.75rem",
                                    flexWrap: "wrap"
                                  }}
                                >
                                  <div>
                                    <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", marginBottom: "0.2rem" }}>
                                      <strong style={{ fontSize: "0.88rem", color: "var(--text-main)" }}>
                                        {c.nombre}
                                      </strong>
                                      <span
                                        className={c.modalidad === "ACELERADO" ? "admin-badge-acelerado" : "admin-badge-regular"}
                                        style={{ fontSize: "0.7rem", padding: "0.15rem 0.45rem" }}
                                      >
                                        {c.modalidad === "ACELERADO" ? "⚡ Acel." : "📘 Reg."}
                                      </span>
                                    </div>
                                    <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.74rem", color: "var(--vino-primary)", fontWeight: "600" }}>
                                      <Clock size={12} />
                                      <span>{c.dias || "Lunes a Viernes"} • {c.horario || "07:00 - 08:30"}</span>
                                    </div>
                                  </div>

                                  <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                                    <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>Reasignar:</span>
                                    <select
                                      className="filter-select"
                                      style={{ height: "34px", fontSize: "0.76rem", padding: "0 0.5rem" }}
                                      value={c.docente_id || ""}
                                      onChange={(e) => handleReasignarDocenteRapido(c.id, e.target.value)}
                                    >
                                      {docentes.map((docOpt) => (
                                        <option key={docOpt.id} value={docOpt.id}>
                                          {docOpt.nombre_completo}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div style={{ textAlign: "center", padding: "1.25rem", color: "#94A3B8", fontSize: "0.8rem", background: "#FAF9F8", borderRadius: "0.5rem" }}>
                              Este docente no tiene cursos asignados actualmente.
                            </div>
                          )}
                        </div>

                        {/* Asignar curso directo */}
                        <div style={{ borderTop: "1px dashed var(--border-light)", paddingTop: "0.75rem" }}>
                          <select
                            className="filter-select"
                            style={{ width: "100%", height: "38px", fontSize: "0.8rem" }}
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) handleReasignarDocenteRapido(e.target.value, d.id);
                            }}
                          >
                            <option value="" disabled>+ Asignar otro curso a este docente...</option>
                            {cursos.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.nombre} ({c.bimestre} • {c.horario || "07:00 - 08:30"})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>

      {/* ======================================================== */}
      {/* MODAL 1: CREAR / EDITAR DOCENTE                          */}
      {/* ======================================================== */}
      {mostrarModalDocente && (
        <div
          className="modal-overlay"
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: "100vw",
            height: "100vh",
            backgroundColor: "rgba(15, 23, 42, 0.72)",
            backdropFilter: "blur(6px)",
            WebkitBackdropFilter: "blur(6px)",
            zIndex: 99999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1.25rem",
            boxSizing: "border-box"
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setMostrarModalDocente(false);
          }}
        >
          <div
            className="modal-content modal-animate"
            style={{
              maxWidth: "520px",
              width: "100%",
              background: "#FFFFFF",
              borderRadius: "1.25rem",
              boxShadow: "0 25px 60px -15px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(0, 0, 0, 0.08)",
              maxHeight: "90vh",
              overflowY: "auto",
              position: "relative",
              margin: "auto"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "0.5rem", background: "var(--vino-subtle)", color: "var(--vino-primary)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Users size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: "1.15rem", fontWeight: "800", color: "var(--text-main)", margin: 0 }}>
                    {docenteEditando ? "Editar Información del Docente" : "Crear Nuevo Docente CETI"}
                  </h3>
                  <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    {docenteEditando ? "Actualiza los datos del profesor" : "Habilita una cuenta institucional con rol DOCENTE"}
                  </span>
                </div>
              </div>
              <button onClick={() => setMostrarModalDocente(false)} className="btn-close-modal">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleGuardarDocente} style={{ padding: "1.25rem 1.5rem" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
                <div className="form-group">
                  <label>Nombre *</label>
                  <input
                    className="input-field"
                    placeholder="Ej. Luciana"
                    value={docenteNombre}
                    onChange={(e) => setDocenteNombre(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Apellido *</label>
                  <input
                    className="input-field"
                    placeholder="Ej. Mansilla"
                    value={docenteApellido}
                    onChange={(e) => setDocenteApellido(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: "1rem" }}>
                <label>Correo Electrónico Institucional *</label>
                <input
                  type="email"
                  className="input-field"
                  placeholder="ej. lmansilla@ceti.edu"
                  value={docenteEmail}
                  onChange={(e) => setDocenteEmail(e.target.value)}
                  required
                />
              </div>

              <div className="form-group" style={{ marginBottom: "1rem" }}>
                <label>Cédula de Identidad (C.I.)</label>
                <input
                  type="number"
                  className="input-field"
                  placeholder="Ej. 12345678"
                  value={docenteCi}
                  onChange={(e) => setDocenteCi(e.target.value)}
                />
              </div>

              {!docenteEditando && (
                <div className="form-group" style={{ marginBottom: "1.25rem" }}>
                  <label>Contraseña Inicial (Opcional)</label>
                  <input
                    type="password"
                    className="input-field"
                    placeholder="Dejar vacío para generar 'Docente-XXXXXX'"
                    value={docentePassword}
                    onChange={(e) => setDocentePassword(e.target.value)}
                  />
                  <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.25rem" }}>
                    Si se deja vacío, el sistema genera automáticamente una clave temporal y la muestra en pantalla.
                  </span>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem", marginTop: "1rem" }}>
                <button
                  type="button"
                  onClick={() => setMostrarModalDocente(false)}
                  className="btn-secondary"
                  disabled={guardandoDocente}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={guardandoDocente}
                  style={{ width: "auto" }}
                >
                  {guardandoDocente ? "Guardando..." : (docenteEditando ? "Guardar Cambios" : "Crear Docente")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: CREDENCIALES GENERADAS                          */}
      {/* ======================================================== */}
      {mostrarModalCredenciales && credencialesData && (
        <div
          className="modal-overlay"
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: "100vw",
            height: "100vh",
            backgroundColor: "rgba(15, 23, 42, 0.72)",
            backdropFilter: "blur(6px)",
            WebkitBackdropFilter: "blur(6px)",
            zIndex: 99999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1.25rem",
            boxSizing: "border-box"
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setMostrarModalCredenciales(false);
          }}
        >
          <div
            className="modal-content modal-animate"
            style={{
              maxWidth: "480px",
              width: "100%",
              background: "#FFFFFF",
              borderRadius: "1.25rem",
              boxShadow: "0 25px 60px -15px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(0, 0, 0, 0.08)",
              maxHeight: "90vh",
              overflowY: "auto",
              position: "relative",
              margin: "auto"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header" style={{ background: "#F0FDF4", borderBottom: "1px solid #BBF7D0" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                <ShieldCheck size={24} color="#15803D" />
                <div>
                  <h3 style={{ fontSize: "1.15rem", fontWeight: "800", color: "#15803D", margin: 0 }}>
                    Credenciales de Acceso Generadas
                  </h3>
                  <span style={{ fontSize: "0.78rem", color: "#166534" }}>
                    Entrega estas credenciales al docente para su ingreso
                  </span>
                </div>
              </div>
              <button onClick={() => setMostrarModalCredenciales(false)} className="btn-close-modal">
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: "1.5rem" }}>
              <div style={{ background: "#FFFFFF", border: "1px solid var(--border-light)", borderRadius: "0.75rem", padding: "1rem 1.25rem", marginBottom: "1.25rem", display: "flex", flexDirection: "column", gap: "0.65rem", fontSize: "0.88rem" }}>
                <div>
                  <span style={{ color: "var(--text-muted)", fontSize: "0.75rem", display: "block" }}>Docente:</span>
                  <strong>{credencialesData.nombre}</strong>
                </div>
                <div>
                  <span style={{ color: "var(--text-muted)", fontSize: "0.75rem", display: "block" }}>Usuario / Correo:</span>
                  <code style={{ background: "#F1F5F9", padding: "0.2rem 0.5rem", borderRadius: "0.3rem", fontWeight: "700" }}>{credencialesData.email}</code>
                </div>
                <div>
                  <span style={{ color: "var(--text-muted)", fontSize: "0.75rem", display: "block" }}>C.I.:</span>
                  <span>{credencialesData.ci}</span>
                </div>
                <div>
                  <span style={{ color: "var(--text-muted)", fontSize: "0.75rem", display: "block" }}>Contraseña Temporal:</span>
                  <code style={{ background: "var(--vino-subtle)", color: "var(--vino-primary)", padding: "0.3rem 0.6rem", borderRadius: "0.35rem", fontWeight: "800", fontSize: "1rem" }}>
                    {credencialesData.password}
                  </code>
                </div>
              </div>

              <div style={{ display: "flex", gap: "0.75rem" }}>
                <button
                  onClick={() => {
                    const texto = `CETI • Credenciales Docente\nDocente: ${credencialesData.nombre}\nUsuario/Correo: ${credencialesData.email}\nC.I.: ${credencialesData.ci}\nContraseña: ${credencialesData.password}`;
                    navigator.clipboard.writeText(texto);
                    setCopiado(true);
                    setTimeout(() => setCopiado(false), 3000);
                  }}
                  className="btn-primary"
                  style={{ flex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.4rem", margin: 0 }}
                >
                  {copiado ? <Check size={16} /> : <Copy size={16} />}
                  <span>{copiado ? "¡Credenciales Copiadas!" : "Copiar Credenciales"}</span>
                </button>
                <button onClick={() => setMostrarModalCredenciales(false)} className="btn-secondary">
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 3: CREAR / EDITAR CURSO 6.1 (B2) CON HORARIO       */}
      {/* ======================================================== */}
      {mostrarModalCurso && (
        <div
          className="modal-overlay"
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: "100vw",
            height: "100vh",
            backgroundColor: "rgba(15, 23, 42, 0.72)",
            backdropFilter: "blur(6px)",
            WebkitBackdropFilter: "blur(6px)",
            zIndex: 99999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1.25rem",
            boxSizing: "border-box"
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setMostrarModalCurso(false);
          }}
        >
          <div
            className="modal-content modal-animate"
            style={{
              maxWidth: "580px",
              width: "100%",
              background: "#FFFFFF",
              borderRadius: "1.25rem",
              boxShadow: "0 25px 60px -15px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(0, 0, 0, 0.08)",
              maxHeight: "90vh",
              overflowY: "auto",
              position: "relative",
              margin: "auto"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "0.5rem", background: "#EFF6FF", color: "#2563EB", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Layers size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: "1.15rem", fontWeight: "800", color: "var(--text-main)", margin: 0 }}>
                    {cursoEditando ? "Editar Curso Nivel 6.1" : "Crear Curso Nivel 6.1 (Equivalente B2)"}
                  </h3>
                  <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    Configuración de horarios y periodo para el CETI
                  </span>
                </div>
              </div>
              <button onClick={() => setMostrarModalCurso(false)} className="btn-close-modal">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleGuardarCurso} style={{ padding: "1.25rem 1.5rem" }}>
              <div style={{ background: "var(--vino-subtle)", border: "1px solid var(--vino-border)", borderRadius: "0.65rem", padding: "0.75rem 1rem", marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "0.65rem" }}>
                <Sparkles size={18} color="var(--vino-primary)" />
                <div style={{ fontSize: "0.82rem" }}>
                  <strong style={{ color: "var(--vino-primary)", display: "block" }}>Nivel Académico: 6.1 (Equivalente B2 MCER)</strong>
                  <span style={{ color: "var(--vino-dark)" }}>Este nivel está estandarizado para redacción y evaluación de ensayos.</span>
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: "1rem" }}>
                <label>Nombre del Paralelo / Curso *</label>
                <input
                  className="input-field"
                  placeholder="Ej. Paralelo A, Paralelo B, Grupo 1..."
                  value={cursoNombre}
                  onChange={(e) => setCursoNombre(e.target.value)}
                  required
                  autoFocus
                />
              </div>

              {/* Modalidad: Regular vs Acelerado */}
              <div className="form-group" style={{ marginBottom: "1.25rem" }}>
                <label>Modalidad de Cursado *</label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem", marginTop: "0.25rem" }}>
                  <div
                    onClick={() => {
                      setCursoModalidad("REGULAR");
                      setCursoMes("Bimestre Completo");
                    }}
                    style={{
                      background: cursoModalidad === "REGULAR" ? "var(--vino-subtle)" : "#FFFFFF",
                      border: `2px solid ${cursoModalidad === "REGULAR" ? "var(--vino-primary)" : "var(--border-light)"}`,
                      borderRadius: "0.75rem",
                      padding: "0.85rem",
                      cursor: "pointer",
                      transition: "all 0.15s ease"
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.25rem" }}>
                      <strong style={{ fontSize: "0.88rem", color: cursoModalidad === "REGULAR" ? "var(--vino-primary)" : "var(--text-main)" }}>
                        📘 Regular
                      </strong>
                      {cursoModalidad === "REGULAR" && <Check size={16} color="var(--vino-primary)" />}
                    </div>
                    <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", margin: 0 }}>
                      Dura el <strong>bimestre completo (2 meses)</strong>. Concluyen el nivel 6.1 en ese periodo.
                    </p>
                  </div>

                  <div
                    onClick={() => {
                      setCursoModalidad("ACELERADO");
                      if (cursoMes === "Bimestre Completo") setCursoMes("Mes 1");
                    }}
                    style={{
                      background: cursoModalidad === "ACELERADO" ? "#EFF6FF" : "#FFFFFF",
                      border: `2px solid ${cursoModalidad === "ACELERADO" ? "#2563EB" : "var(--border-light)"}`,
                      borderRadius: "0.75rem",
                      padding: "0.85rem",
                      cursor: "pointer",
                      transition: "all 0.15s ease"
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.25rem" }}>
                      <strong style={{ fontSize: "0.88rem", color: cursoModalidad === "ACELERADO" ? "#2563EB" : "var(--text-main)" }}>
                        ⚡ Acelerado
                      </strong>
                      {cursoModalidad === "ACELERADO" && <Check size={16} color="#2563EB" />}
                    </div>
                    <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", margin: 0 }}>
                      Dura <strong>1 mes</strong>. En dos bimestres acaban 2 cursos acelerados.
                    </p>
                  </div>
                </div>
              </div>

              {/* Bimestre y Mes */}
              <div style={{ display: "grid", gridTemplateColumns: cursoModalidad === "ACELERADO" ? "1fr 1fr" : "1fr", gap: "1rem", marginBottom: "1rem" }}>
                <div className="form-group">
                  <label>Bimestre Académico *</label>
                  <select
                    className="filter-select"
                    style={{ width: "100%" }}
                    value={cursoBimestre}
                    onChange={(e) => setCursoBimestre(e.target.value)}
                  >
                    {bimestresLista.map((b) => (
                      <option key={b.id} value={b.id}>{b.label}</option>
                    ))}
                  </select>
                </div>

                {cursoModalidad === "ACELERADO" && (
                  <div className="form-group">
                    <label>Mes del Bimestre *</label>
                    <select
                      className="filter-select"
                      style={{ width: "100%" }}
                      value={cursoMes}
                      onChange={(e) => setCursoMes(e.target.value)}
                    >
                      <option value="Mes 1">Mes 1 (Primer mes del bimestre)</option>
                      <option value="Mes 2">Mes 2 (Segundo mes del bimestre)</option>
                    </select>
                  </div>
                )}
              </div>

              {/* HORARIOS Y DÍAS DEL CURSO */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
                <div className="form-group">
                  <label>Días de Cursado *</label>
                  <select
                    className="filter-select"
                    style={{ width: "100%" }}
                    value={cursoDias}
                    onChange={(e) => setCursoDias(e.target.value)}
                  >
                    {diasDisponibles.map((diaOpt) => (
                      <option key={diaOpt} value={diaOpt}>{diaOpt}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Horario de Clases *</label>
                  <select
                    className="filter-select"
                    style={{ width: "100%" }}
                    value={cursoHorario}
                    onChange={(e) => setCursoHorario(e.target.value)}
                  >
                    {horariosDisponibles.map((horaOpt) => (
                      <option key={horaOpt} value={horaOpt}>{horaOpt}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Docente Responsable */}
              <div className="form-group" style={{ marginBottom: "1.25rem" }}>
                <label>Docente Responsable</label>
                <select
                  className="filter-select"
                  style={{ width: "100%" }}
                  value={cursoDocenteId}
                  onChange={(e) => setCursoDocenteId(e.target.value)}
                >
                  <option value="">-- Sin docente asignado por ahora --</option>
                  {docentes.filter((d) => d.activo).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nombre_completo} ({d.email})
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem", marginTop: "1.25rem" }}>
                <button
                  type="button"
                  onClick={() => setMostrarModalCurso(false)}
                  className="btn-secondary"
                  disabled={guardandoCurso}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={guardandoCurso}
                  style={{ width: "auto" }}
                >
                  {guardandoCurso ? "Guardando..." : (cursoEditando ? "Actualizar Curso" : "Crear Curso 6.1")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 4: VER ESTUDIANTES DEL CURSO                       */}
      {/* ======================================================== */}
      {mostrarModalEstudiantes && cursoSeleccionadoEstudiantes && (
        <div
          className="modal-overlay"
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: "100vw",
            height: "100vh",
            backgroundColor: "rgba(15, 23, 42, 0.72)",
            backdropFilter: "blur(6px)",
            WebkitBackdropFilter: "blur(6px)",
            zIndex: 99999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1.25rem",
            boxSizing: "border-box"
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setMostrarModalEstudiantes(false);
          }}
        >
          <div
            className="modal-content modal-animate"
            style={{
              maxWidth: "620px",
              width: "100%",
              background: "#FFFFFF",
              borderRadius: "1.25rem",
              boxShadow: "0 25px 60px -15px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(0, 0, 0, 0.08)",
              maxHeight: "90vh",
              overflowY: "auto",
              position: "relative",
              margin: "auto"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "0.5rem", background: "#F0FDF4", color: "#16A34A", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <GraduationCap size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: "1.15rem", fontWeight: "800", color: "var(--text-main)", margin: 0 }}>
                    Estudiantes Matriculados
                  </h3>
                  <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    {cursoSeleccionadoEstudiantes.nombre} • {cursoSeleccionadoEstudiantes.bimestre} ({cursoSeleccionadoEstudiantes.horario || "07:00 - 08:30"})
                  </span>
                </div>
              </div>
              <button onClick={() => setMostrarModalEstudiantes(false)} className="btn-close-modal">
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: "1.5rem" }}>
              {cargandoEstudiantesCurso ? (
                <div style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>
                  <RefreshCw className="animate-spin" size={24} style={{ margin: "0 auto 0.5rem auto" }} />
                  <p>Cargando lista de estudiantes...</p>
                </div>
              ) : listaEstudiantesCurso.length === 0 ? (
                <div style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>
                  <GraduationCap size={36} color="#CBD5E1" style={{ margin: "0 auto 0.5rem auto" }} />
                  <p>No hay estudiantes matriculados aún en este curso.</p>
                </div>
              ) : (
                <div style={{ maxHeight: "350px", overflowY: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border-light)", textAlign: "left", color: "var(--text-muted)" }}>
                        <th style={{ padding: "0.5rem" }}>Estudiante</th>
                        <th style={{ padding: "0.5rem" }}>C.I.</th>
                        <th style={{ padding: "0.5rem" }}>Usuario / Correo</th>
                        <th style={{ padding: "0.5rem" }}>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {listaEstudiantesCurso.map((est) => (
                        <tr key={est.id} style={{ borderBottom: "1px solid #F1F5F9" }}>
                          <td style={{ padding: "0.6rem 0.5rem", fontWeight: "600" }}>{est.apellido}, {est.nombre}</td>
                          <td style={{ padding: "0.6rem 0.5rem" }}>{est.ci || "-"}</td>
                          <td style={{ padding: "0.6rem 0.5rem", color: "var(--text-muted)" }}>{est.username || est.email}</td>
                          <td style={{ padding: "0.6rem 0.5rem" }}>
                            <span style={{ fontSize: "0.72rem", padding: "0.15rem 0.45rem", borderRadius: "999px", background: est.activo ? "#F0FDF4" : "#FEF2F2", color: est.activo ? "#16A34A" : "#DC2626" }}>
                              {est.activo ? "Activo" : "Inactivo"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "1.25rem" }}>
                <button onClick={() => setMostrarModalEstudiantes(false)} className="btn-secondary">
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 5: CAMBIAR CONTRASEÑA ADMIN                        */}
      {/* ======================================================== */}
      {mostrarModalPassword && (
        <div
          className="modal-overlay"
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: "100vw",
            height: "100vh",
            backgroundColor: "rgba(15, 23, 42, 0.72)",
            backdropFilter: "blur(6px)",
            WebkitBackdropFilter: "blur(6px)",
            zIndex: 99999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1.25rem",
            boxSizing: "border-box"
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setMostrarModalPassword(false);
          }}
        >
          <div
            className="modal-content modal-animate"
            style={{
              maxWidth: "460px",
              width: "100%",
              background: "#FFFFFF",
              borderRadius: "1.25rem",
              boxShadow: "0 25px 60px -15px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(0, 0, 0, 0.08)",
              maxHeight: "90vh",
              overflowY: "auto",
              position: "relative",
              margin: "auto"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "0.5rem", background: "var(--vino-subtle)", color: "var(--vino-primary)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Lock size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: "1.15rem", fontWeight: "800", color: "var(--text-main)", margin: 0 }}>
                    Seguridad de la Cuenta Admin
                  </h3>
                  <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    Actualiza tu contraseña de acceso administrativo
                  </span>
                </div>
              </div>
              <button onClick={() => setMostrarModalPassword(false)} className="btn-close-modal">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCambiarPassword} style={{ padding: "1.25rem 1.5rem" }}>
              {pwdErr && <div className="alert-error" style={{ marginBottom: "1rem" }}>{pwdErr}</div>}
              {pwdMsg && (
                <div style={{ background: "#F0FDF4", border: "1px solid #BBF7D0", color: "#15803D", padding: "0.65rem 0.85rem", borderRadius: "0.5rem", fontSize: "0.85rem", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                  <CheckCircle2 size={16} /> <span>{pwdMsg}</span>
                </div>
              )}

              <div className="form-group" style={{ marginBottom: "1rem" }}>
                <label>Contraseña Actual</label>
                <input
                  type="password"
                  className="input-field"
                  placeholder="Tu contraseña actual"
                  value={pwdActual}
                  onChange={(e) => setPwdActual(e.target.value)}
                  required
                />
              </div>

              <div className="form-group" style={{ marginBottom: "1rem" }}>
                <label>Nueva Contraseña * (mínimo 6 caracteres)</label>
                <input
                  type="password"
                  className="input-field"
                  placeholder="Nueva contraseña deseada"
                  value={pwdNueva}
                  onChange={(e) => setPwdNueva(e.target.value)}
                  required
                />
              </div>

              <div className="form-group" style={{ marginBottom: "1.25rem" }}>
                <label>Confirmar Nueva Contraseña *</label>
                <input
                  type="password"
                  className="input-field"
                  placeholder="Repite la nueva contraseña"
                  value={pwdConfirmar}
                  onChange={(e) => setPwdConfirmar(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
                <button
                  type="button"
                  onClick={() => setMostrarModalPassword(false)}
                  className="btn-secondary"
                  disabled={guardandoPwd}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={guardandoPwd}
                  style={{ width: "auto" }}
                >
                  {guardandoPwd ? "Actualizando..." : "Actualizar Contraseña"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
