import { useState, useEffect, useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import { LanguageContext } from "../context/LanguageContext";
import Sidebar from "../components/Sidebar";
import LanguageToggle from "../components/LanguageToggle";
import DashboardDocenteAnalitico from "../components/DashboardDocenteAnalitico";
import api from "../services/api";
import { 
  FileText, 
  Users, 
  Award, 
  PlusCircle, 
  ArrowRight, 
  CheckCircle2, 
  Search, 
  UserPlus, 
  Trash2, 
  Edit3, 
  Check, 
  X, 
  Layers, 
  GraduationCap, 
  KeyRound, 
  Mail, 
  Copy, 
  ShieldCheck, 
  AlertCircle, 
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  FolderCheck,
  Eye,
  Sparkles,
  Filter,
  Calendar,
  Clock,
  BookOpen,
  PenTool,
  Upload,
  Download
} from "lucide-react";

function generarUsernameEstudiante(nombre, ci, fallbackEmail) {
  if (nombre && ci) {
    const nombreNorm = nombre.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().split(" ")[0].replace(/[^a-z]/g, "");
    const ciDigitos = String(ci).replace(/\D/g, "");
    const ciTres = ciDigitos.length >= 3 ? ciDigitos.slice(0, 3) : ciDigitos;
    if (nombreNorm && ciTres) {
      return `${nombreNorm}${ciTres}`;
    }
  }
  return fallbackEmail ? fallbackEmail.split("@")[0] : "";
}

export default function DocentePage() {
  const { user } = useContext(AuthContext);
  const { t } = useContext(LanguageContext);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mostrarPanelCursos, setMostrarPanelCursos] = useState(true);

  // State: Consignas
  const [consignas, setConsignas] = useState([]);
  const [loadingConsignas, setLoadingConsignas] = useState(true);
  const [submittingConsigna, setSubmittingConsigna] = useState(false);
  const [consignaSuccess, setConsignaSuccess] = useState("");
  const [consignaError, setConsignaError] = useState("");

  // Consigna Form
  const [titulo, setTitulo] = useState("");
  const [enunciado, setEnunciado] = useState("");
  const [palabrasMinimas, setPalabrasMinimas] = useState(150);
  const [palabrasMaximas, setPalabrasMaximas] = useState(200);
  const [grupoConsignaId, setGrupoConsignaId] = useState("");
  const [busquedaConsignas, setBusquedaConsignas] = useState("");

  // State: Grupos / Cursos
  const [grupos, setGrupos] = useState([]);
  const [loadingGrupos, setLoadingGrupos] = useState(true);
  const [selectedGrupoId, setSelectedGrupoId] = useState(null);

  // Nuevo Grupo Form
  const [mostrarCrearGrupo, setMostrarCrearGrupo] = useState(false);
  const [nuevoGrupoNombre, setNuevoGrupoNombre] = useState("");
  const [nuevoGrupoNivel, setNuevoGrupoNivel] = useState("B2");
  const [creandoGrupo, setCreandoGrupo] = useState(false);
  const [grupoMsg, setGrupoMsg] = useState("");

  // Editar Grupo
  const [editandoGrupoId, setEditandoGrupoId] = useState(null);
  const [editNombreGrupo, setEditNombreGrupo] = useState("");

  // State: Estudiantes Registrados
  const [estudiantes, setEstudiantes] = useState([]);
  const [loadingEstudiantes, setLoadingEstudiantes] = useState(false);
  const [mostrarModalEstudiante, setMostrarModalEstudiante] = useState(false);
  const [estudianteEditando, setEstudianteEditando] = useState(null); // null = nuevo, objeto = editar
  const [estudianteNombre, setEstudianteNombre] = useState("");
  const [estudianteApellido, setEstudianteApellido] = useState("");
  const [estudianteCi, setEstudianteCi] = useState("");
  const [estudianteEmail, setEstudianteEmail] = useState("");
  const [regenerarPasswordEdit, setRegenerarPasswordEdit] = useState(false);
  const [guardandoEstudiante, setGuardandoEstudiante] = useState(false);
  const [estudianteMsg, setEstudianteMsg] = useState("");
  const [estudianteFormError, setEstudianteFormError] = useState("");
  const [estudianteCreadoModal, setEstudianteCreadoModal] = useState(null);
  const [copiadoPassword, setCopiadoPassword] = useState(false);

  // State: Importación Masiva por Excel / CSV
  const [mostrarModalImportar, setMostrarModalImportar] = useState(false);
  const [archivoExcel, setArchivoExcel] = useState(null);
  const [importandoExcel, setImportandoExcel] = useState(false);
  const [importarError, setImportarError] = useState("");
  const [resultadoImportacion, setResultadoImportacion] = useState(null);
  const [copiadoFilaId, setCopiadoFilaId] = useState(null);

  // State: Entregas de Ensayos por Estudiantes
  const [ensayos, setEnsayos] = useState([]);
  const [loadingEnsayos, setLoadingEnsayos] = useState(true);
  const [filtroParaleloEntrega, setFiltroParaleloEntrega] = useState("TODOS");
  const [filtroConsignaEntrega, setFiltroConsignaEntrega] = useState("TODAS");
  const [filtroTipoTestEntrega, setFiltroTipoTestEntrega] = useState("TODOS");
  const [busquedaEntrega, setBusquedaEntrega] = useState("");
  const [ensayoSeleccionadoModal, setEnsayoSeleccionadoModal] = useState(null);
  const [copiadoEnsayoTexto, setCopiadoEnsayoTexto] = useState(false);

  useEffect(() => {
    cargarDatos();
  }, []);

  async function cargarDatos() {
    await Promise.all([cargarGrupos(), cargarConsignas(), cargarEnsayos()]);
  }

  async function cargarEnsayos() {
    setLoadingEnsayos(true);
    try {
      const res = await api.get("ensayos/");
      setEnsayos(res.data);
    } catch (err) {
      console.error("Error al cargar entregas de ensayos:", err);
    } finally {
      setLoadingEnsayos(false);
    }
  }

  function handleCopiarTextoEnsayo(texto) {
    if (!texto) return;
    navigator.clipboard.writeText(texto);
    setCopiadoEnsayoTexto(true);
    setTimeout(() => setCopiadoEnsayoTexto(false), 2000);
  }

  async function cargarGrupos() {
    setLoadingGrupos(true);
    try {
      const res = await api.get("grupos/");
      setGrupos(res.data);
      if (res.data.length > 0 && !selectedGrupoId) {
        setSelectedGrupoId(res.data[0].id);
        cargarEstudiantes(res.data[0].id);
      }
    } catch (err) {
      console.error("Error al cargar grupos:", err);
    } finally {
      setLoadingGrupos(false);
    }
  }

  async function cargarConsignas() {
    setLoadingConsignas(true);
    try {
      const res = await api.get("consignas/");
      setConsignas(res.data);
    } catch (err) {
      console.error("Error al cargar consignas:", err);
    } finally {
      setLoadingConsignas(false);
    }
  }

  async function cargarEstudiantes(grupoId) {
    if (!grupoId) return;
    setLoadingEstudiantes(true);
    try {
      const res = await api.get(`grupos/${grupoId}/estudiantes/`);
      setEstudiantes(res.data);
    } catch (err) {
      console.error("Error al cargar estudiantes:", err);
    } finally {
      setLoadingEstudiantes(false);
    }
  }

  function handleSelectGrupo(gId) {
    setSelectedGrupoId(gId);
    setEstudianteMsg("");
    setEstudianteFormError("");
    cargarEstudiantes(gId);
  }

  // Crear nuevo grupo
  async function handleCrearGrupo(e) {
    e.preventDefault();
    setGrupoMsg("");
    setCreandoGrupo(true);
    try {
      const res = await api.post("grupos/", {
        nombre: nuevoGrupoNombre.trim(),
        nivel_mcer: nuevoGrupoNivel,
      });
      const nuevos = [res.data, ...grupos];
      setGrupos(nuevos);
      setSelectedGrupoId(res.data.id);
      cargarEstudiantes(res.data.id);
      setNuevoGrupoNombre("");
      setMostrarCrearGrupo(false);
      setGrupoMsg("¡Curso / Paralelo creado correctamente!");
    } catch (err) {
      setGrupoMsg("Error al crear el curso.");
    } finally {
      setCreandoGrupo(false);
    }
  }

  // Guardar edición de grupo
  async function handleGuardarEditarGrupo(gId) {
    if (!editNombreGrupo.trim()) return;
    try {
      const res = await api.patch(`grupos/${gId}/`, {
        nombre: editNombreGrupo.trim()
      });
      setGrupos(grupos.map(g => g.id === gId ? { ...g, nombre: res.data.nombre } : g));
      setEditandoGrupoId(null);
    } catch (err) {
      console.error("Error al editar curso:", err);
    }
  }

  // Abrir modal para Crear Estudiante
  function handleAbrirModalCrear() {
    setEstudianteEditando(null);
    setEstudianteNombre("");
    setEstudianteApellido("");
    setEstudianteCi("");
    setEstudianteEmail("");
    setRegenerarPasswordEdit(false);
    setEstudianteFormError("");
    setMostrarModalEstudiante(true);
  }

  // Abrir modal para Editar Estudiante
  function handleAbrirModalEditar(est) {
    setEstudianteEditando(est);
    setEstudianteNombre(est.nombre || "");
    setEstudianteApellido(est.apellido || "");
    setEstudianteCi(est.ci || "");
    setEstudianteEmail(est.email || "");
    setRegenerarPasswordEdit(false);
    setEstudianteFormError("");
    setMostrarModalEstudiante(true);
  }

  function handleCerrarModalEstudiante() {
    setMostrarModalEstudiante(false);
    setEstudianteEditando(null);
    setEstudianteFormError("");
  }

  // Guardar Estudiante (Crear o Editar)
  async function handleGuardarEstudiante(e) {
    e.preventDefault();
    if (!selectedGrupoId) return;
    setEstudianteFormError("");
    setGuardandoEstudiante(true);
    setCopiadoPassword(false);

    try {
      if (estudianteEditando) {
        // Modo Editar (PATCH)
        const res = await api.patch(`grupos/${selectedGrupoId}/estudiantes/${estudianteEditando.id}/`, {
          nombre: estudianteNombre.trim(),
          apellido: estudianteApellido.trim(),
          ci: estudianteCi.trim(),
          email: estudianteEmail.trim(),
          regenerar_password: regenerarPasswordEdit,
        });

        setEstudiantes(estudiantes.map(est => est.id === estudianteEditando.id ? { ...est, ...res.data } : est));
        setMostrarModalEstudiante(false);
        if (res.data.temp_password) {
          setEstudianteCreadoModal(res.data);
        }
        setEstudianteMsg(`¡Datos de ${res.data.nombre} ${res.data.apellido} actualizados correctamente!`);
      } else {
        // Modo Crear (POST)
        const res = await api.post(`grupos/${selectedGrupoId}/estudiantes/`, {
          nombre: estudianteNombre.trim(),
          apellido: estudianteApellido.trim(),
          ci: estudianteCi.trim(),
          email: estudianteEmail.trim(),
        });

        setEstudiantes([...estudiantes, res.data]);
        setMostrarModalEstudiante(false);
        setEstudianteCreadoModal(res.data);
        if (res.data.es_nuevo_usuario === false) {
          setEstudianteMsg(`¡Estudiante matriculado con éxito! Ya existía en el sistema y se ha conservado su contraseña actual.`);
        } else {
          setEstudianteMsg(`¡Estudiante registrado con éxito! Se ha generado su contraseña temporal.`);
        }
        setGrupos(grupos.map(g => g.id === selectedGrupoId ? { ...g, total_estudiantes: (g.total_estudiantes || 0) + 1 } : g));
      }
    } catch (err) {
      const errorDetalle = err.response?.data?.detail || "Error al procesar los datos del estudiante.";
      setEstudianteFormError(errorDetalle);
    } finally {
      setGuardandoEstudiante(false);
    }
  }

  function handleCopiarCredenciales(est) {
    if (!est) return;
    const passwordSolo = est.temp_password || "";
    navigator.clipboard.writeText(passwordSolo);
    setCopiadoPassword(true);
    setTimeout(() => setCopiadoPassword(false), 3000);
  }

  function handleAbrirModalImportar() {
    setArchivoExcel(null);
    setImportarError("");
    setMostrarModalImportar(true);
  }

  async function handleDescargarPlantillaExcel() {
    if (!selectedGrupoId) return;
    try {
      const res = await api.get(`grupos/${selectedGrupoId}/plantilla-estudiantes/`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `plantilla_estudiantes_${grupoSeleccionado?.nombre || "curso"}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Error al descargar plantilla Excel:", err);
      setImportarError("No se pudo descargar la plantilla Excel.");
    }
  }

  async function handleSubirExcelEstudiantes(e) {
    e.preventDefault();
    if (!selectedGrupoId || !archivoExcel) {
      setImportarError("Selecciona un archivo Excel (.xlsx) o CSV (.csv) antes de importar.");
      return;
    }
    setImportarError("");
    setImportandoExcel(true);

    try {
      const formData = new FormData();
      formData.append("archivo", archivoExcel);

      const res = await api.post(`grupos/${selectedGrupoId}/importar-estudiantes/`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const nuevosImportados = res.data.importados || [];
      // Combinar con la lista actual preservando temp_password de los recién importados
      setEstudiantes((prev) => {
        const mapa = new Map(prev.map((item) => [item.id, item]));
        for (const imp of nuevosImportados) {
          mapa.set(imp.id, imp);
        }
        return Array.from(mapa.values());
      });

      setGrupos((prevGrupos) =>
        prevGrupos.map((g) =>
          g.id === selectedGrupoId
            ? { ...g, total_estudiantes: (g.total_estudiantes || 0) + nuevosImportados.length }
            : g
        )
      );

      setResultadoImportacion(res.data);
      setMostrarModalImportar(false);
      setArchivoExcel(null);
    } catch (err) {
      const detalle = err.response?.data?.detail || "Error al procesar el archivo de estudiantes.";
      const errs = err.response?.data?.errores;
      if (errs && errs.length > 0) {
        setImportarError(`${detalle} (${errs.map((x) => `Fila ${x.fila}: ${x.error}`).join(" | ")})`);
      } else {
        setImportarError(detalle);
      }
    } finally {
      setImportandoExcel(false);
    }
  }

  function handleDescargarCredencialesCSV(lista) {
    if (!lista || lista.length === 0) return;
    const encabezados = ["Nombres", "Apellidos", "CI", "Usuario_Login", "Correo", "Password_Temporal", "Correo_Enviado"];
    const filas = lista.map((est) => [
      `"${(est.nombre || "").replace(/"/g, '""')}"`,
      `"${(est.apellido || "").replace(/"/g, '""')}"`,
      `"${(est.ci || "").replace(/"/g, '""')}"`,
      `"${(est.username || "").replace(/"/g, '""')}"`,
      `"${(est.email || "").replace(/"/g, '""')}"`,
      `"${(est.temp_password || "").replace(/"/g, '""')}"`,
      est.email_enviado ? "SI" : "NO",
    ]);
    const csvContent = "\uFEFF" + [encabezados.join(","), ...filas.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `credenciales_${grupoSeleccionado?.nombre || "curso"}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  }

  // Quitar Estudiante
  async function handleQuitarEstudiante(estId) {
    if (!window.confirm("¿Está seguro de quitar a este estudiante del curso?")) return;
    try {
      await api.delete(`grupos/${selectedGrupoId}/estudiantes/${estId}/`);
      setEstudiantes(estudiantes.filter(e => e.id !== estId));
      setGrupos(grupos.map(g => g.id === selectedGrupoId ? { ...g, total_estudiantes: Math.max(0, (g.total_estudiantes || 1) - 1) } : g));
    } catch (err) {
      console.error("Error al quitar estudiante:", err);
    }
  }



  // Crear Consigna
  async function handleCrearConsigna(e) {
    e.preventDefault();
    setConsignaSuccess("");
    setConsignaError("");
    setSubmittingConsigna(true);

    try {
      const payload = {
        titulo: titulo.trim(),
        enunciado: enunciado.trim(),
        palabras_minimas: parseInt(palabrasMinimas) || 150,
        palabras_maximas: parseInt(palabrasMaximas) || 200,
      };
      if (grupoConsignaId) {
        payload.grupo = grupoConsignaId;
      }

      const res = await api.post("consignas/", payload);
      setConsignas([res.data, ...consignas]);
      setTitulo("");
      setEnunciado("");
      setConsignaSuccess("¡Consigna publicada y asignada exitosamente!");
    } catch (err) {
      setConsignaError(err.response?.data?.detail || "Error al crear la consigna.");
    } finally {
      setSubmittingConsigna(false);
    }
  }

  function plantillaEjemplo(tipo) {
    if (tipo === "tecnologia") {
      setTitulo("Artificial Intelligence in Higher Education: Benefits and Risks");
      setEnunciado("Write an argumentative essay analyzing how artificial intelligence tools impact modern university education. Provide at least two clear arguments and support them with relevant academic examples.");
    } else if (tipo === "ambiente") {
      setTitulo("Urban Mobility and Environmental Sustainability in Developing Cities");
      setEnunciado("Discuss the effectiveness of promoting public bicycle systems versus expanding electric bus fleets to reduce carbon emissions in metropolitan areas.");
    } else if (tipo === "idiomas") {
      setTitulo("The Global Relevance of English Proficiency in STEM Careers");
      setEnunciado("Explain why English is considered the lingua franca of science and technology, and argue whether universities should mandate bilingual graduation requirements.");
    }
  }

  const grupoSeleccionado = grupos.find(g => g.id === selectedGrupoId);

  const consignasFiltradas = consignas.filter((c) =>
    c.titulo.toLowerCase().includes(busquedaConsignas.toLowerCase()) ||
    c.enunciado.toLowerCase().includes(busquedaConsignas.toLowerCase())
  );

  const ensayosFiltrados = (ensayos || []).filter((e) => {
    if (filtroParaleloEntrega !== "TODOS" && String(e.paralelo_id) !== String(filtroParaleloEntrega)) {
      return false;
    }
    if (filtroConsignaEntrega !== "TODAS" && String(e.consigna) !== String(filtroConsignaEntrega)) {
      return false;
    }
    if (filtroTipoTestEntrega !== "TODOS" && e.tipo_test !== filtroTipoTestEntrega) {
      return false;
    }
    if (busquedaEntrega.trim()) {
      const q = busquedaEntrega.toLowerCase().trim();
      const matchEstudiante = e.estudiante_nombre?.toLowerCase().includes(q);
      const matchEmail = e.estudiante_email?.toLowerCase().includes(q);
      const matchCi = e.estudiante_ci?.toLowerCase().includes(q);
      const matchConsigna = e.consigna_titulo?.toLowerCase().includes(q);
      const matchTexto = e.texto?.toLowerCase().includes(q);
      return Boolean(matchEstudiante || matchEmail || matchCi || matchConsigna || matchTexto);
    }
    return true;
  });

  return (
    <div className="app-layout">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />

      <div className="main-content-wrapper">
        <header className="topbar">
          <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="btn-toggle-sidebar"
              title={sidebarOpen ? "Ocultar menú lateral" : "Mostrar menú lateral"}
            >
              <Menu size={18} />
              {!sidebarOpen && <span>{t("menu")}</span>}
            </button>
            <div className="topbar-title">
              <h1>
                {activeTab === "dashboard" && t("docente_tab_dashboard")}
                {activeTab === "consignas" && t("docente_tab_consignas")}
                {activeTab === "estudiantes" && t("docente_tab_estudiantes")}
                {activeTab === "entregas" && t("docente_tab_entregas")}
              </h1>
              <p>{t("institution_name")}</p>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.85rem", flexWrap: "wrap" }}>
            <LanguageToggle />
            <span className="badge" style={{ margin: 0 }}>{t("docente_active")}</span>
          </div>
        </header>

        <main className="page-body">
          {/* ===================== TAB 1: DASHBOARD ===================== */}
          {activeTab === "dashboard" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>
              {/* Dashboard Analítico Grupal (Actividad 20 - Mockup CETI B2) */}
              <DashboardDocenteAnalitico grupos={grupos} onSelectParalelo={setSelectedGrupoId} />

              {/* Banner de Acciones Rápidas */}
              <div
                style={{
                  background: "linear-gradient(135deg, var(--vino-primary) 0%, var(--vino-light) 100%)",
                  borderRadius: "1rem",
                  padding: "2rem 2.25rem",
                  color: "#FFFFFF",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  boxShadow: "0 10px 25px -5px rgba(123, 24, 50, 0.25)",
                  marginBottom: "2rem",
                }}
              >
                <div>
                  <h2 style={{ fontSize: "1.45rem", fontWeight: "800", marginBottom: "0.4rem" }}>
                    {t("dashboard_banner_title")}
                  </h2>
                  <p style={{ opacity: 0.9, fontSize: "0.9rem", maxWidth: "620px" }}>
                    {t("dashboard_banner_desc")}
                  </p>
                </div>
                <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                  <button
                    onClick={() => setActiveTab("consignas")}
                    style={{
                      background: "#FFFFFF",
                      color: "var(--vino-primary)",
                      border: "none",
                      padding: "0.8rem 1.25rem",
                      borderRadius: "0.65rem",
                      fontWeight: "700",
                      fontSize: "0.88rem",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.45rem",
                    }}
                  >
                    <PlusCircle size={17} />
                    <span>{t("btn_new_consigna")}</span>
                  </button>
                  <button
                    onClick={() => setActiveTab("entregas")}
                    style={{
                      background: "rgba(255,255,255,0.22)",
                      color: "#FFFFFF",
                      border: "1px solid rgba(255,255,255,0.35)",
                      padding: "0.8rem 1.25rem",
                      borderRadius: "0.65rem",
                      fontWeight: "700",
                      fontSize: "0.88rem",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.45rem",
                    }}
                  >
                    <FolderCheck size={17} />
                    <span>{t("btn_view_submissions")} ({ensayos.length})</span>
                  </button>
                  <button
                    onClick={() => setActiveTab("estudiantes")}
                    style={{
                      background: "rgba(255,255,255,0.15)",
                      color: "#FFFFFF",
                      border: "1px solid rgba(255,255,255,0.25)",
                      padding: "0.8rem 1.25rem",
                      borderRadius: "0.65rem",
                      fontWeight: "700",
                      fontSize: "0.88rem",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.45rem",
                    }}
                  >
                    <Users size={17} />
                    <span>Ver Estudiantes</span>
                  </button>
                </div>
              </div>

              {/* Vista previa de consignas recientes */}
              <section className="dashboard-content">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
                  <div>
                    <h3 style={{ color: "var(--navy-accent)", fontSize: "1.2rem", fontWeight: "700" }}>
                      Consignas Recientes
                    </h3>
                    <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                      Temas de redacción activos para los cursos
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveTab("consignas")}
                    style={{ background: "none", border: "none", color: "var(--vino-primary)", fontWeight: "700", fontSize: "0.85rem", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}
                  >
                    Ver todas ({consignas.length}) <ArrowRight size={14} />
                  </button>
                </div>

                {loadingConsignas ? (
                  <p style={{ color: "var(--text-muted)", textAlign: "center", padding: "2rem" }}>Cargando...</p>
                ) : consignas.length === 0 ? (
                  <p style={{ color: "var(--text-muted)", textAlign: "center", padding: "2rem" }}>No hay consignas registradas todavía.</p>
                ) : (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "1rem" }}>
                    {consignas.slice(0, 3).map((c) => (
                      <div
                        key={c.id}
                        style={{
                          background: "#FFFFFF",
                          border: "1px solid var(--border-light)",
                          borderLeft: "4px solid var(--vino-primary)",
                          borderRadius: "0.75rem",
                          padding: "1.2rem",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.4rem" }}>
                          <span style={{ fontSize: "0.7rem", fontWeight: "700", background: "var(--vino-subtle)", color: "var(--vino-primary)", padding: "0.2rem 0.5rem", borderRadius: "9999px" }}>
                            Nivel {c.nivel_mcer || "B2"}
                          </span>
                          <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                            📏 {c.palabras_minimas}-{c.palabras_maximas} palabras
                          </span>
                        </div>
                        <h4 style={{ fontSize: "0.95rem", fontWeight: "700", color: "var(--text-main)", marginBottom: "0.3rem" }}>{c.titulo}</h4>
                        <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>
                          {c.enunciado}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ===================== TAB 2: CONSIGNAS ===================== */}
          {activeTab === "consignas" && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1.1fr", gap: "1.75rem", alignItems: "start" }}>
              {/* Formulario */}
              <section className="dashboard-content">
                <div style={{ marginBottom: "1.25rem" }}>
                  <h3 style={{ color: "var(--vino-primary)", fontSize: "1.25rem", fontWeight: "700" }}>
                    Publicar Nueva Consigna
                  </h3>
                  <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                    Define las instrucciones y asigna al curso correspondiente.
                  </p>
                </div>

                {consignaSuccess && (
                  <div style={{ background: "#F0FDF4", border: "1px solid #BBF7D0", color: "#15803D", padding: "0.75rem 1rem", borderRadius: "0.6rem", fontSize: "0.85rem", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <CheckCircle2 size={16} />
                    <span>{consignaSuccess}</span>
                  </div>
                )}

                {consignaError && (
                  <div className="alert-error" style={{ marginBottom: "1rem" }}>
                    {consignaError}
                  </div>
                )}

                <form onSubmit={handleCrearConsigna} className="auth-form">
                  <div className="form-group">
                    <label htmlFor="titulo">Título de la Consigna</label>
                    <input
                      id="titulo"
                      className="input-field"
                      value={titulo}
                      onChange={(e) => setTitulo(e.target.value)}
                      placeholder="Ej. Should schools ban mobile phones?"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="enunciado">Prompt de Redacción / Instrucciones</label>
                    <textarea
                      id="enunciado"
                      className="input-field"
                      rows={4}
                      value={enunciado}
                      onChange={(e) => setEnunciado(e.target.value)}
                      placeholder="Write an argumentative essay discussing..."
                      required
                      style={{ resize: "vertical", minHeight: "110px" }}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                    <div className="form-group">
                      <label htmlFor="grupoConsigna">Asignar al Curso / Paralelo</label>
                      <select
                        id="grupoConsigna"
                        className="input-field"
                        value={grupoConsignaId}
                        onChange={(e) => setGrupoConsignaId(e.target.value)}
                      >
                        <option value="">(Selección automática / Principal)</option>
                        {grupos.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.nombre} ({g.nivel_mcer})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label>Rango de Palabras</label>
                      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                        <input
                          type="number"
                          className="input-field"
                          value={palabrasMinimas}
                          onChange={(e) => setPalabrasMinimas(e.target.value)}
                          placeholder="Mín"
                          min={50}
                        />
                        <span>-</span>
                        <input
                          type="number"
                          className="input-field"
                          value={palabrasMaximas}
                          onChange={(e) => setPalabrasMaximas(e.target.value)}
                          placeholder="Máx"
                          min={100}
                        />
                      </div>
                    </div>
                  </div>

                  <div style={{ margin: "0.25rem 0", fontSize: "0.8rem", color: "var(--text-muted)" }}>
                    <span style={{ fontWeight: "600", color: "#374151" }}>Plantillas Temáticas B2:</span>
                    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "0.4rem" }}>
                      <button type="button" onClick={() => plantillaEjemplo("tecnologia")} className="chip-btn">
                        🤖 Inteligencia Artificial
                      </button>
                      <button type="button" onClick={() => plantillaEjemplo("ambiente")} className="chip-btn">
                        🌱 Medio Ambiente
                      </button>
                      <button type="button" onClick={() => plantillaEjemplo("idiomas")} className="chip-btn">
                        🌍 Lengua Global
                      </button>
                    </div>
                  </div>

                  <button type="submit" className="btn-primary" disabled={submittingConsigna}>
                    {submittingConsigna ? "Guardando..." : "+ Publicar Consigna al Curso"}
                  </button>
                </form>
              </section>

              {/* Listado */}
              <section className="dashboard-content">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                  <div>
                    <h3 style={{ color: "var(--navy-accent)", fontSize: "1.25rem", fontWeight: "700" }}>
                      Consignas Registradas
                    </h3>
                    <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                      Total publicadas: <strong>{consignas.length}</strong>
                    </p>
                  </div>
                  <button
                    onClick={cargarConsignas}
                    style={{ background: "#F1F5F9", border: "1px solid #CBD5E1", borderRadius: "0.5rem", padding: "0.4rem 0.8rem", fontSize: "0.75rem", cursor: "pointer", fontWeight: "600" }}
                  >
                    🔄 Recargar
                  </button>
                </div>

                <div style={{ position: "relative", marginBottom: "1rem" }}>
                  <Search size={16} color="#94A3B8" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }} />
                  <input
                    className="input-field"
                    style={{ paddingLeft: "2.35rem", fontSize: "0.85rem" }}
                    placeholder="Buscar consigna..."
                    value={busquedaConsignas}
                    onChange={(e) => setBusquedaConsignas(e.target.value)}
                  />
                </div>

                {loadingConsignas ? (
                  <p style={{ color: "var(--text-muted)", textAlign: "center", padding: "2rem" }}>Cargando...</p>
                ) : consignasFiltradas.length === 0 ? (
                  <p style={{ color: "var(--text-muted)", textAlign: "center", padding: "2rem" }}>No se encontraron consignas.</p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "1rem", maxHeight: "540px", overflowY: "auto" }}>
                    {consignasFiltradas.map((c) => (
                      <div
                        key={c.id}
                        style={{
                          background: "#FFFFFF",
                          border: "1px solid var(--border-light)",
                          borderLeft: "4px solid var(--vino-primary)",
                          borderRadius: "0.75rem",
                          padding: "1.2rem",
                          boxShadow: "0 2px 6px rgba(0, 0, 0, 0.02)",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.4rem" }}>
                          <h4 style={{ color: "var(--text-main)", fontSize: "1rem", fontWeight: "700" }}>{c.titulo}</h4>
                          <span style={{ fontSize: "0.7rem", fontWeight: "700", background: "var(--vino-subtle)", color: "var(--vino-primary)", padding: "0.2rem 0.5rem", borderRadius: "9999px", whiteSpace: "nowrap" }}>
                            Nivel {c.nivel_mcer || "B2"}
                          </span>
                        </div>
                        <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", marginBottom: "0.75rem" }}>{c.enunciado}</p>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "#64748B", borderTop: "1px solid #F1F5F9", paddingTop: "0.5rem" }}>
                          <span>👥 {c.grupo_nombre || "Paralelo B2"}</span>
                          <span>📏 {c.palabras_minimas}-{c.palabras_maximas} palabras</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ===================== TAB 3: GESTIÓN DE CURSOS Y ESTUDIANTES ===================== */}
          {activeTab === "estudiantes" && (
                <div style={{ display: "grid", gridTemplateColumns: mostrarPanelCursos ? "320px minmax(0, 1fr)" : "minmax(0, 1fr)", gap: "1.75rem", alignItems: "start" }}>
                  {/* Columna Izquierda: Paralelos / Cursos */}
                  {mostrarPanelCursos && (
                    <section className="dashboard-content" style={{ padding: "1.5rem" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                          <h3 style={{ color: "var(--navy-accent)", fontSize: "1.1rem", fontWeight: "700" }}>
                            Mis Paralelos
                          </h3>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                          <button
                            onClick={() => setMostrarCrearGrupo(!mostrarCrearGrupo)}
                            style={{
                              background: "var(--vino-primary)",
                              color: "#FFFFFF",
                              border: "none",
                              padding: "0.35rem 0.75rem",
                              borderRadius: "0.5rem",
                              fontSize: "0.78rem",
                              fontWeight: "700",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              gap: "0.3rem"
                            }}
                          >
                            <PlusCircle size={14} />
                            <span>Nuevo</span>
                          </button>
                          <button
                            onClick={() => setMostrarPanelCursos(false)}
                            title="Ocultar panel de cursos"
                            style={{
                              background: "#F1F5F9",
                              border: "1px solid #CBD5E1",
                              color: "#64748B",
                              padding: "0.35rem 0.5rem",
                              borderRadius: "0.5rem",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center"
                            }}
                          >
                            <PanelLeftClose size={16} />
                          </button>
                        </div>
                      </div>

                      {grupoMsg && (
                        <div style={{ background: "#F0FDF4", border: "1px solid #BBF7D0", color: "#15803D", padding: "0.5rem", borderRadius: "0.5rem", fontSize: "0.78rem", marginBottom: "0.75rem" }}>
                          {grupoMsg}
                        </div>
                      )}

                      {/* Formulario Crear Grupo */}
                      {mostrarCrearGrupo && (
                        <form onSubmit={handleCrearGrupo} style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", padding: "1rem", borderRadius: "0.65rem", marginBottom: "1rem" }}>
                          <h4 style={{ fontSize: "0.85rem", fontWeight: "700", color: "var(--vino-primary)", marginBottom: "0.5rem" }}>
                            Crear Paralelo / Curso
                          </h4>
                          <div style={{ marginBottom: "0.5rem" }}>
                            <input
                              className="input-field"
                              style={{ fontSize: "0.82rem", padding: "0.5rem 0.75rem" }}
                              placeholder="Nombre ej. Paralelo B2 - Mañana"
                              value={nuevoGrupoNombre}
                              onChange={(e) => setNuevoGrupoNombre(e.target.value)}
                              required
                              autoFocus
                            />
                          </div>
                          <div style={{ marginBottom: "0.75rem" }}>
                            <select
                              className="input-field"
                              style={{ fontSize: "0.82rem", padding: "0.5rem 0.75rem" }}
                              value={nuevoGrupoNivel}
                              onChange={(e) => setNuevoGrupoNivel(e.target.value)}
                            >
                              <option value="B2">Nivel MCER B2</option>
                              <option value="B1">Nivel MCER B1</option>
                              <option value="C1">Nivel MCER C1</option>
                            </select>
                          </div>
                          <div style={{ display: "flex", gap: "0.5rem" }}>
                            <button type="submit" className="btn-primary" style={{ padding: "0.55rem 0.9rem", fontSize: "0.82rem", margin: 0 }} disabled={creandoGrupo}>
                              {creandoGrupo ? "Creando..." : "Guardar Curso"}
                            </button>
                            <button type="button" onClick={() => setMostrarCrearGrupo(false)} className="btn-secondary" style={{ padding: "0.55rem 0.9rem", fontSize: "0.82rem", margin: 0 }}>
                              Cancelar
                            </button>
                          </div>
                        </form>
                      )}

                      {/* Lista de Grupos */}
                      {loadingGrupos ? (
                        <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>Cargando cursos...</p>
                      ) : grupos.length === 0 ? (
                        <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>No hay paralelos creados.</p>
                      ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                          {grupos.map((g) => {
                            const isSelected = selectedGrupoId === g.id;
                            const isEditing = editandoGrupoId === g.id;

                            return (
                              <div
                                key={g.id}
                                onClick={() => !isEditing && handleSelectGrupo(g.id)}
                                style={{
                                  padding: "0.85rem 1rem",
                                  borderRadius: "0.65rem",
                                  border: `1.5px solid ${isSelected ? "var(--vino-primary)" : "var(--border-light)"}`,
                                  background: isSelected ? "var(--vino-subtle)" : "#FFFFFF",
                                  cursor: isEditing ? "default" : "pointer",
                                  transition: "all 0.15s ease",
                                }}
                              >
                                {isEditing ? (
                                  <div style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
                                    <input
                                      className="input-field"
                                      style={{ padding: "0.35rem 0.5rem", fontSize: "0.82rem" }}
                                      value={editNombreGrupo}
                                      onChange={(e) => setEditNombreGrupo(e.target.value)}
                                      autoFocus
                                    />
                                    <button onClick={() => handleGuardarEditarGrupo(g.id)} style={{ background: "#16A34A", color: "#FFFFFF", border: "none", borderRadius: "0.4rem", padding: "0.35rem 0.5rem", cursor: "pointer" }}>
                                      <Check size={14} />
                                    </button>
                                    <button onClick={() => setEditandoGrupoId(null)} style={{ background: "#DC2626", color: "#FFFFFF", border: "none", borderRadius: "0.4rem", padding: "0.35rem 0.5rem", cursor: "pointer" }}>
                                      <X size={14} />
                                    </button>
                                  </div>
                                ) : (
                                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                    <div>
                                      <h4 style={{ fontSize: "0.9rem", fontWeight: "700", color: isSelected ? "var(--vino-primary)" : "var(--text-main)" }}>
                                        {g.nombre}
                                      </h4>
                                      <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                                        {g.nivel_mcer} • {g.total_estudiantes || 0} estudiantes
                                      </span>
                                    </div>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setEditandoGrupoId(g.id);
                                        setEditNombreGrupo(g.nombre);
                                      }}
                                      title="Editar nombre de paralelo"
                                      style={{ background: "none", border: "none", color: "#94A3B8", cursor: "pointer", padding: "0.2rem" }}
                                    >
                                      <Edit3 size={14} />
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  )}

                  {/* Columna Derecha: Estudiantes Registrados en el Curso Seleccionado */}
                  <section className="dashboard-content" style={{ minWidth: 0, width: "100%", boxSizing: "border-box" }}>
                    {grupoSeleccionado ? (
                      <div>
                        {/* Header del Curso */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "1.5px solid var(--border-light)", paddingBottom: "1.5rem", marginBottom: "1.75rem", flexWrap: "wrap", gap: "1rem" }}>
                          <div>
                            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.5rem", flexWrap: "wrap" }}>
                              <button
                                onClick={() => setMostrarPanelCursos(!mostrarPanelCursos)}
                                title={mostrarPanelCursos ? "Ocultar lista de cursos" : "Mostrar lista de cursos"}
                                style={{
                                  background: mostrarPanelCursos ? "#F1F5F9" : "var(--vino-subtle)",
                                  border: `1.5px solid ${mostrarPanelCursos ? "#CBD5E1" : "var(--vino-border)"}`,
                                  color: mostrarPanelCursos ? "#334155" : "var(--vino-primary)",
                                  padding: "0.35rem 0.75rem",
                                  borderRadius: "0.6rem",
                                  fontWeight: "700",
                                  fontSize: "0.82rem",
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "0.4rem",
                                  transition: "all 0.15s ease"
                                }}
                              >
                                {mostrarPanelCursos ? <PanelLeftClose size={15} /> : <PanelLeftOpen size={15} />}
                                <span>{mostrarPanelCursos ? "Ocultar Paralelos" : `Ver Paralelos (${grupos.length})`}</span>
                              </button>
                              <span className="badge" style={{ margin: 0, fontSize: "0.85rem", padding: "0.3rem 0.75rem" }}>Nivel {grupoSeleccionado.nivel_mcer}</span>
                              <span style={{ fontSize: "0.85rem", color: "var(--text-muted)", fontWeight: "700" }}>Bimestre: {grupoSeleccionado.periodo_codigo || "2do Bimestre"}</span>
                            </div>
                            <h2 style={{ fontSize: "1.6rem", fontWeight: "800", color: "var(--text-main)", letterSpacing: "-0.02em" }}>
                              {grupoSeleccionado.nombre}
                            </h2>
                            <p style={{ fontSize: "0.95rem", color: "var(--text-muted)", marginTop: "0.35rem" }}>
                              Estudiantes registrados en este curso: <strong style={{ color: "var(--vino-primary)", fontSize: "1.05rem" }}>{estudiantes.length}</strong>
                            </p>
                          </div>

                          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
                            <button
                              onClick={handleAbrirModalImportar}
                              style={{
                                background: "#FFFFFF",
                                color: "var(--vino-primary)",
                                border: "1.5px solid var(--vino-primary)",
                                padding: "0.75rem 1.25rem",
                                borderRadius: "0.75rem",
                                fontWeight: "800",
                                fontSize: "0.92rem",
                                cursor: "pointer",
                                display: "flex",
                                alignItems: "center",
                                gap: "0.55rem",
                                transition: "all 0.15s ease"
                              }}
                            >
                              <Upload size={18} />
                              <span>Subir Excel / CSV</span>
                            </button>

                            <button
                              onClick={handleAbrirModalCrear}
                              style={{
                                background: "linear-gradient(135deg, var(--vino-primary), var(--vino-light))",
                                color: "#FFFFFF",
                                border: "none",
                                padding: "0.75rem 1.4rem",
                                borderRadius: "0.75rem",
                                fontWeight: "800",
                                fontSize: "0.92rem",
                                cursor: "pointer",
                                display: "flex",
                                alignItems: "center",
                                gap: "0.55rem",
                                boxShadow: "0 4px 14px rgba(123, 24, 50, 0.25)",
                                transition: "all 0.15s ease"
                              }}
                            >
                              <UserPlus size={18} />
                              <span>+ Agregar Estudiante</span>
                            </button>
                          </div>
                        </div>

                        {/* Panel de Resultados de Importación Masiva (Excel / CSV) */}
                        {resultadoImportacion && (
                          <div style={{
                            background: "#F0FDF4",
                            border: "1.5px solid #86EFAC",
                            borderRadius: "0.85rem",
                            padding: "1.25rem 1.5rem",
                            marginBottom: "1.5rem",
                            boxShadow: "0 4px 14px rgba(22, 163, 74, 0.08)"
                          }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "0.85rem" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "0.55rem" }}>
                                <CheckCircle2 size={22} color="#16A34A" />
                                <h3 style={{ fontSize: "1.05rem", fontWeight: "800", color: "#166534", margin: 0 }}>
                                  ¡Importación Masiva Completada! ({resultadoImportacion.total_importados} estudiante(s) registrado(s))
                                </h3>
                              </div>
                              <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                                {resultadoImportacion.importados?.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => handleDescargarCredencialesCSV(resultadoImportacion.importados)}
                                    style={{
                                      background: "#166534",
                                      color: "#FFFFFF",
                                      border: "none",
                                      padding: "0.5rem 0.95rem",
                                      borderRadius: "0.55rem",
                                      fontSize: "0.82rem",
                                      fontWeight: "700",
                                      cursor: "pointer",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "0.4rem"
                                    }}
                                  >
                                    <Download size={15} />
                                    <span>Descargar Credenciales (CSV / Excel)</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setResultadoImportacion(null)}
                                  style={{ background: "none", border: "none", color: "#64748B", cursor: "pointer", padding: "0.2rem" }}
                                  title="Cerrar resumen"
                                >
                                  <X size={18} />
                                </button>
                              </div>
                            </div>

                            <p style={{ fontSize: "0.88rem", color: "#15803D", marginBottom: "0.9rem" }}>
                              Se enviaron las credenciales por correo electrónico y también puedes visualizar o copiar la contraseña temporal de cada estudiante aquí abajo:
                            </p>

                            {resultadoImportacion.importados?.length > 0 && (
                              <div style={{ overflowX: "auto", background: "#FFFFFF", borderRadius: "0.65rem", border: "1px solid #BBF7D0", marginBottom: resultadoImportacion.errores?.length ? "0.9rem" : 0 }}>
                                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem", textAlign: "left" }}>
                                  <thead>
                                    <tr style={{ background: "#F8FAFC", borderBottom: "1px solid #E2E8F0", color: "#475569", fontWeight: "800" }}>
                                      <th style={{ padding: "0.65rem 0.85rem" }}>Estudiante</th>
                                      <th style={{ padding: "0.65rem 0.85rem" }}>Usuario Login</th>
                                      <th style={{ padding: "0.65rem 0.85rem" }}>C.I.</th>
                                      <th style={{ padding: "0.65rem 0.85rem" }}>Correo</th>
                                      <th style={{ padding: "0.65rem 0.85rem" }}>Contraseña Temporal</th>
                                      <th style={{ padding: "0.65rem 0.85rem" }}>Envío Correo</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {resultadoImportacion.importados.map((imp) => (
                                      <tr key={imp.id} style={{ borderBottom: "1px solid #F1F5F9" }}>
                                        <td style={{ padding: "0.65rem 0.85rem", fontWeight: "700", color: "#1E293B" }}>
                                          {imp.nombre} {imp.apellido}
                                        </td>
                                        <td style={{ padding: "0.65rem 0.85rem", fontWeight: "800", color: "var(--vino-primary)" }}>
                                          {imp.username}
                                        </td>
                                        <td style={{ padding: "0.65rem 0.85rem", color: "#334155", fontWeight: "600" }}>
                                          {imp.ci}
                                        </td>
                                        <td style={{ padding: "0.65rem 0.85rem", color: "#475569" }}>
                                          {imp.email}
                                        </td>
                                        <td style={{ padding: "0.65rem 0.85rem" }}>
                                          <div style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", background: "#FEF2F2", border: "1px dashed #FCA5A5", padding: "0.25rem 0.6rem", borderRadius: "0.45rem" }}>
                                            <span style={{ fontFamily: "monospace", fontWeight: "800", color: "#991B1B", fontSize: "0.92rem" }}>
                                              {imp.temp_password}
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                navigator.clipboard.writeText(imp.temp_password || "");
                                                setCopiadoFilaId(imp.id);
                                                setTimeout(() => setCopiadoFilaId(null), 2500);
                                              }}
                                              style={{ background: "var(--vino-primary)", color: "#FFF", border: "none", borderRadius: "0.35rem", padding: "0.2rem 0.45rem", fontSize: "0.75rem", fontWeight: "700", cursor: "pointer" }}
                                            >
                                              {copiadoFilaId === imp.id ? "¡Copiado!" : "Copiar"}
                                            </button>
                                          </div>
                                        </td>
                                        <td style={{ padding: "0.65rem 0.85rem" }}>
                                          <span style={{
                                            fontSize: "0.75rem",
                                            fontWeight: "800",
                                            padding: "0.2rem 0.55rem",
                                            borderRadius: "999px",
                                            background: imp.email_enviado ? "#DCFCE7" : "#FEF3C7",
                                            color: imp.email_enviado ? "#166534" : "#92400E"
                                          }}>
                                            {imp.email_enviado ? "Enviado" : "Ver clave aquí"}
                                          </span>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}

                            {resultadoImportacion.errores?.length > 0 && (
                              <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: "0.6rem", padding: "0.75rem 1rem", color: "#991B1B", fontSize: "0.84rem" }}>
                                <strong>Filas con observaciones ({resultadoImportacion.errores.length}):</strong>
                                <ul style={{ margin: "0.35rem 0 0 1.2rem", padding: 0 }}>
                                  {resultadoImportacion.errores.map((er, i) => (
                                    <li key={i}>Fila {er.fila}: {er.error}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Modal / Alerta de Credenciales Generadas */}
                        {estudianteCreadoModal && (
                          <div style={{
                            background: "#F0FDF4",
                            border: "1.5px solid #86EFAC",
                            borderRadius: "0.85rem",
                            padding: "1.25rem 1.5rem",
                            marginBottom: "1.5rem",
                            boxShadow: "0 4px 14px rgba(22, 163, 74, 0.08)",
                            position: "relative"
                          }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.75rem" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                <CheckCircle2 size={22} color="#16A34A" />
                                <h3 style={{ fontSize: "1.05rem", fontWeight: "800", color: "#166534" }}>
                                  ¡Estudiante Registrado con Éxito!
                                </h3>
                              </div>
                              <button
                                onClick={() => setEstudianteCreadoModal(null)}
                                style={{ background: "none", border: "none", color: "#64748B", cursor: "pointer", padding: "0.2rem" }}
                                title="Cerrar aviso"
                              >
                                <X size={18} />
                              </button>
                            </div>

                            <p style={{ fontSize: "0.9rem", color: "#15803D", marginBottom: "1rem" }}>
                              Se ha matriculado al alumno en <strong>{grupoSeleccionado.nombre}</strong> y se generó su contraseña temporal de acceso.
                            </p>

                            <div style={{
                              background: "#FFFFFF",
                              border: "1px solid #BBF7D0",
                              borderRadius: "0.65rem",
                              padding: "1rem",
                              display: "grid",
                              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                              gap: "1rem",
                              marginBottom: "1rem"
                            }}>
                              <div>
                                <span style={{ fontSize: "0.75rem", color: "#64748B", textTransform: "uppercase", fontWeight: "800" }}>Estudiante</span>
                                <p style={{ fontWeight: "700", color: "#1E293B", fontSize: "0.98rem", marginTop: "0.2rem" }}>
                                  {estudianteCreadoModal.nombre} {estudianteCreadoModal.apellido}
                                </p>
                              </div>
                              <div>
                                <span style={{ fontSize: "0.75rem", color: "#64748B", textTransform: "uppercase", fontWeight: "800" }}>Usuario de Login</span>
                                <p style={{ fontWeight: "800", color: "var(--vino-primary)", fontSize: "0.98rem", marginTop: "0.2rem" }}>
                                  {estudianteCreadoModal.username || generarUsernameEstudiante(estudianteCreadoModal.nombre, estudianteCreadoModal.ci, estudianteCreadoModal.email)}
                                </p>
                              </div>
                              <div>
                                <span style={{ fontSize: "0.75rem", color: "#64748B", textTransform: "uppercase", fontWeight: "800" }}>C.I.</span>
                                <p style={{ fontWeight: "700", color: "#334155", fontSize: "0.98rem", marginTop: "0.2rem" }}>
                                  {estudianteCreadoModal.ci || "—"}
                                </p>
                              </div>
                              <div>
                                <span style={{ fontSize: "0.75rem", color: "#64748B", textTransform: "uppercase", fontWeight: "800" }}>Correo Registrado</span>
                                <p style={{ fontWeight: "600", color: "#334155", fontSize: "0.92rem", marginTop: "0.2rem", wordBreak: "break-all" }}>
                                  {estudianteCreadoModal.email}
                                </p>
                              </div>
                              {estudianteCreadoModal.es_nuevo_usuario === false ? (
                                <div style={{ gridColumn: "1 / -1", background: "#F0FDF4", padding: "0.85rem 1.15rem", borderRadius: "0.6rem", border: "1px dashed #86EFAC", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                  <div>
                                    <span style={{ fontSize: "0.85rem", color: "#166534", fontWeight: "800" }}>🔒 Contraseña Preservada:</span>
                                    <p style={{ fontSize: "0.82rem", color: "#166534", marginTop: "0.25rem", margin: 0 }}>
                                      Este estudiante ya estaba registrado en el sistema CETI. Continúa utilizando su contraseña habitual.
                                    </p>
                                  </div>
                                  <button
                                    onClick={() => handleCopiarCredenciales(estudianteCreadoModal)}
                                    style={{
                                      background: "#166534",
                                      color: "#FFFFFF",
                                      border: "none",
                                      padding: "0.55rem 1rem",
                                      borderRadius: "0.55rem",
                                      fontSize: "0.85rem",
                                      fontWeight: "700",
                                      cursor: "pointer",
                                      display: "flex",
                                      alignItems: "center",
                                      gap: "0.45rem",
                                      flexShrink: 0
                                    }}
                                  >
                                    <Copy size={15} />
                                    <span>{copiadoPassword ? "¡Copiado!" : "Copiar Datos"}</span>
                                  </button>
                                </div>
                              ) : (
                                <div style={{ gridColumn: "1 / -1", background: "#FEF2F2", padding: "0.85rem 1.15rem", borderRadius: "0.6rem", border: "1px dashed #FCA5A5", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                  <div>
                                    <span style={{ fontSize: "0.82rem", color: "#991B1B", fontWeight: "800" }}>🔑 Contraseña Temporal Generada:</span>
                                    <div style={{ fontFamily: "monospace", fontSize: "1.2rem", fontWeight: "800", color: "#991B1B", letterSpacing: "1.5px", marginTop: "0.25rem" }}>
                                      {estudianteCreadoModal.temp_password || "test1234"}
                                    </div>
                                  </div>
                                  <button
                                    onClick={() => handleCopiarCredenciales(estudianteCreadoModal)}
                                    style={{
                                      background: "var(--vino-primary)",
                                      color: "#FFFFFF",
                                      border: "none",
                                      padding: "0.55rem 1rem",
                                      borderRadius: "0.55rem",
                                      fontSize: "0.85rem",
                                      fontWeight: "700",
                                      cursor: "pointer",
                                      display: "flex",
                                      alignItems: "center",
                                      gap: "0.45rem"
                                    }}
                                  >
                                    <Copy size={15} />
                                    <span>{copiadoPassword ? "¡Contraseña Copiada!" : "Copiar Contraseña"}</span>
                                  </button>
                                </div>
                              )}
                            </div>

                            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.85rem", color: estudianteCreadoModal.email_enviado ? "#15803D" : "#D97706" }}>
                              <Mail size={16} />
                              <span>
                                {estudianteCreadoModal.email_enviado
                                  ? `Credenciales enviadas automáticamente al correo institucional del alumno (${estudianteCreadoModal.email}).`
                                  : `Aviso: El correo de credenciales no pudo ser despachado por SMTP; entrega la clave temporal directamente.`}
                              </span>
                            </div>
                          </div>
                        )}

                        {estudianteMsg && !estudianteCreadoModal && (
                          <div style={{ background: estudianteMsg.includes("éxito") || estudianteMsg.includes("correctamente") ? "#F0FDF4" : "#FEF2F2", border: `1px solid ${estudianteMsg.includes("éxito") || estudianteMsg.includes("correctamente") ? "#BBF7D0" : "#FECACA"}`, color: estudianteMsg.includes("éxito") || estudianteMsg.includes("correctamente") ? "#15803D" : "#DC2626", padding: "0.85rem 1.15rem", borderRadius: "0.65rem", fontSize: "0.92rem", fontWeight: "600", marginBottom: "1.5rem" }}>
                            {estudianteMsg}
                          </div>
                        )}

                        {/* MODAL FLOTANTE AGREGAR / EDITAR ESTUDIANTE */}
                        {mostrarModalEstudiante && (
                          <div 
                            style={{
                              position: "fixed",
                              top: 0,
                              left: 0,
                              right: 0,
                              bottom: 0,
                              backgroundColor: "rgba(15, 23, 42, 0.65)",
                              backdropFilter: "blur(6px)",
                              WebkitBackdropFilter: "blur(6px)",
                              zIndex: 9999,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              padding: "1rem"
                            }}
                            onClick={handleCerrarModalEstudiante}
                          >
                            <div 
                              className="modal-animate"
                              style={{
                                background: "#FFFFFF",
                                borderRadius: "1.25rem",
                                boxShadow: "0 25px 50px -12px rgba(123, 24, 50, 0.25), 0 12px 24px -8px rgba(0, 0, 0, 0.15)",
                                width: "100%",
                                maxWidth: "540px",
                                overflow: "hidden",
                                border: "1px solid rgba(226, 232, 240, 0.9)"
                              }}
                              onClick={(e) => e.stopPropagation()}
                            >
                              {/* Modal Header */}
                              <div style={{
                                background: "linear-gradient(135deg, var(--vino-primary) 0%, var(--vino-light) 100%)",
                                padding: "1.35rem 1.5rem",
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                borderBottom: "1px solid rgba(255, 255, 255, 0.12)"
                              }}>
                                <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
                                  <div style={{
                                    width: "42px",
                                    height: "42px",
                                    borderRadius: "0.75rem",
                                    background: "rgba(255, 255, 255, 0.18)",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    color: "#FFFFFF",
                                    flexShrink: 0
                                  }}>
                                    <UserPlus size={22} color="#FFFFFF" />
                                  </div>
                                  <div>
                                    <h3 style={{ fontSize: "1.2rem", fontWeight: "800", margin: 0, color: "#FFFFFF" }}>
                                      {estudianteEditando ? "Editar Datos del Estudiante" : "Agregar Nuevo Estudiante"}
                                    </h3>
                                    <p style={{ fontSize: "0.82rem", color: "rgba(255, 255, 255, 0.85)", margin: "0.15rem 0 0 0", fontWeight: "500" }}>
                                      {estudianteEditando 
                                        ? "Actualiza la información del alumno matriculado" 
                                        : `Matricular alumno en ${grupoSeleccionado?.nombre || "el paralelo"}`}
                                    </p>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={handleCerrarModalEstudiante}
                                  style={{
                                    background: "rgba(255, 255, 255, 0.15)",
                                    border: "1px solid rgba(255, 255, 255, 0.25)",
                                    borderRadius: "50%",
                                    width: "34px",
                                    height: "34px",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    color: "#FFFFFF",
                                    cursor: "pointer",
                                    transition: "all 0.15s ease"
                                  }}
                                  onMouseEnter={(e) => {
                                    e.currentTarget.style.background = "rgba(255, 255, 255, 0.3)";
                                    e.currentTarget.style.transform = "scale(1.05)";
                                  }}
                                  onMouseLeave={(e) => {
                                    e.currentTarget.style.background = "rgba(255, 255, 255, 0.15)";
                                    e.currentTarget.style.transform = "scale(1)";
                                  }}
                                  title="Cerrar modal"
                                >
                                  <X size={18} color="#FFFFFF" />
                                </button>
                              </div>

                              {/* Modal Body / Form */}
                              <form onSubmit={handleGuardarEstudiante} style={{ padding: "1.5rem" }}>
                                {estudianteFormError && (
                                  <div style={{
                                    background: "#FEF2F2",
                                    border: "1px solid #FECACA",
                                    color: "#DC2626",
                                    padding: "0.75rem 1rem",
                                    borderRadius: "0.75rem",
                                    fontSize: "0.85rem",
                                    fontWeight: "600",
                                    marginBottom: "1.25rem",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "0.5rem"
                                  }}>
                                    <AlertCircle size={16} color="#DC2626" />
                                    <span>{estudianteFormError}</span>
                                  </div>
                                )}

                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
                                  <div className="form-group">
                                    <label style={{ fontSize: "0.85rem", fontWeight: "700", color: "#334155", marginBottom: "0.35rem", display: "block" }}>
                                      Nombres <span style={{ color: "var(--vino-primary)" }}>*</span>
                                    </label>
                                    <input
                                      className="input-field"
                                      style={{ fontSize: "0.92rem", padding: "0.7rem 0.9rem", borderRadius: "0.65rem" }}
                                      placeholder="Ej. Juan Carlos"
                                      value={estudianteNombre}
                                      onChange={(e) => setEstudianteNombre(e.target.value)}
                                      required
                                      autoFocus
                                    />
                                  </div>
                                  <div className="form-group">
                                    <label style={{ fontSize: "0.85rem", fontWeight: "700", color: "#334155", marginBottom: "0.35rem", display: "block" }}>
                                      Apellidos <span style={{ color: "var(--vino-primary)" }}>*</span>
                                    </label>
                                    <input
                                      className="input-field"
                                      style={{ fontSize: "0.92rem", padding: "0.7rem 0.9rem", borderRadius: "0.65rem" }}
                                      placeholder="Ej. Perez Gomez"
                                      value={estudianteApellido}
                                      onChange={(e) => setEstudianteApellido(e.target.value)}
                                      required
                                    />
                                  </div>
                                </div>

                                <div style={{ display: "grid", gridTemplateColumns: "1.1fr 0.9fr", gap: "1rem", marginBottom: "1.25rem" }}>
                                  <div className="form-group">
                                    <label style={{ fontSize: "0.85rem", fontWeight: "700", color: "#334155", marginBottom: "0.35rem", display: "block" }}>
                                      C.I. / Documento <span style={{ color: "var(--vino-primary)" }}>*</span>
                                    </label>
                                    <input
                                      className="input-field"
                                      style={{ fontSize: "0.92rem", padding: "0.7rem 0.9rem", borderRadius: "0.65rem" }}
                                      placeholder="Ej. 13248284"
                                      value={estudianteCi}
                                      onChange={(e) => setEstudianteCi(e.target.value)}
                                      required
                                    />
                                  </div>
                                  <div className="form-group">
                                    <label style={{ fontSize: "0.85rem", fontWeight: "700", color: "#64748B", marginBottom: "0.35rem", display: "block" }}>
                                      Usuario de Acceso
                                    </label>
                                    <div style={{
                                      background: "#F8FAFC",
                                      border: "1.5px dashed #CBD5E1",
                                      borderRadius: "0.65rem",
                                      padding: "0.7rem 0.9rem",
                                      fontSize: "0.92rem",
                                      fontWeight: "800",
                                      color: "var(--vino-primary)",
                                      display: "flex",
                                      alignItems: "center",
                                      gap: "0.45rem",
                                      minHeight: "44px"
                                    }}>
                                      <KeyRound size={15} color="var(--vino-primary)" />
                                      <span style={{ letterSpacing: "0.02em" }}>
                                        {generarUsernameEstudiante(estudianteNombre, estudianteCi, estudianteEmail) || "(Automático)"}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="form-group" style={{ marginBottom: "1.25rem" }}>
                                  <label style={{ fontSize: "0.85rem", fontWeight: "700", color: "#334155", marginBottom: "0.35rem", display: "block" }}>
                                    Correo Electrónico <span style={{ color: "var(--vino-primary)" }}>*</span>
                                  </label>
                                  <input
                                    type="email"
                                    className="input-field"
                                    style={{ fontSize: "0.92rem", padding: "0.7rem 0.9rem", borderRadius: "0.65rem" }}
                                    placeholder="alumno@universidad.edu.bo"
                                    value={estudianteEmail}
                                    onChange={(e) => setEstudianteEmail(e.target.value)}
                                    required
                                  />
                                  <span style={{ fontSize: "0.78rem", color: "#64748B", marginTop: "0.4rem", display: "flex", alignItems: "center", gap: "0.35rem" }}>
                                    <Mail size={13} color="#94A3B8" />
                                    A este correo se enviarán las instrucciones de acceso y la clave temporal.
                                  </span>
                                </div>

                                {estudianteEditando && (
                                  <>
                                    {estudianteEditando.temp_password && (
                                      <div style={{
                                        background: "#FEF2F2",
                                        border: "1px dashed #FCA5A5",
                                        padding: "0.85rem 1rem",
                                        borderRadius: "0.75rem",
                                        marginBottom: "1rem",
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        gap: "0.75rem"
                                      }}>
                                        <div>
                                          <span style={{ fontSize: "0.78rem", fontWeight: "800", color: "#991B1B", textTransform: "uppercase" }}>
                                            🔑 Contraseña Temporal Generada
                                          </span>
                                          <div style={{ fontFamily: "monospace", fontSize: "1.1rem", fontWeight: "800", color: "#991B1B", marginTop: "0.2rem" }}>
                                            {estudianteEditando.temp_password}
                                          </div>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => handleCopiarCredenciales(estudianteEditando)}
                                          style={{
                                            background: "var(--vino-primary)",
                                            color: "#FFFFFF",
                                            border: "none",
                                            padding: "0.5rem 0.9rem",
                                            borderRadius: "0.5rem",
                                            fontSize: "0.82rem",
                                            fontWeight: "700",
                                            cursor: "pointer",
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "0.4rem"
                                          }}
                                        >
                                          <Copy size={14} />
                                          <span>{copiadoPassword ? "¡Copiada!" : "Copiar Clave"}</span>
                                        </button>
                                      </div>
                                    )}
                                    <div style={{
                                      background: "#FFFBEB",
                                      border: "1px solid #FDE68A",
                                      padding: "0.85rem 1rem",
                                      borderRadius: "0.75rem",
                                      marginBottom: "1.25rem",
                                      display: "flex",
                                      alignItems: "center",
                                      gap: "0.65rem"
                                    }}>
                                      <input
                                        type="checkbox"
                                        id="regenerar"
                                        checked={regenerarPasswordEdit}
                                        onChange={(e) => setRegenerarPasswordEdit(e.target.checked)}
                                        style={{ width: "18px", height: "18px", accentColor: "var(--vino-primary)", cursor: "pointer" }}
                                      />
                                      <label htmlFor="regenerar" style={{ fontSize: "0.85rem", fontWeight: "700", color: "#92400E", cursor: "pointer" }}>
                                        Regenerar, mostrar en pantalla y enviar por correo nueva contraseña temporal
                                      </label>
                                    </div>
                                  </>
                                )}

                                <div style={{
                                  display: "flex",
                                  justifyContent: "flex-end",
                                  alignItems: "center",
                                  gap: "0.75rem",
                                  paddingTop: "1.25rem",
                                  borderTop: "1px solid #F1F5F9",
                                  marginTop: "0.5rem"
                                }}>
                                  <button 
                                    type="button" 
                                    onClick={handleCerrarModalEstudiante} 
                                    className="btn-secondary" 
                                    style={{ margin: 0, minWidth: "110px" }}
                                  >
                                    Cancelar
                                  </button>
                                  <button 
                                    type="submit" 
                                    className="btn-primary" 
                                    style={{ 
                                      margin: 0, 
                                      width: "auto", 
                                      minWidth: "170px",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      justifyContent: "center",
                                      gap: "0.5rem"
                                    }} 
                                    disabled={guardandoEstudiante}
                                  >
                                    {guardandoEstudiante ? (
                                      <span>Guardando...</span>
                                    ) : (
                                      <>
                                        <Check size={18} />
                                        <span>{estudianteEditando ? "Actualizar Datos" : "Guardar Estudiante"}</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              </form>
                            </div>
                          </div>
                        )}

                        {/* MODAL FLOTANTE IMPORTAR ESTUDIANTES DESDE EXCEL / CSV */}
                        {mostrarModalImportar && (
                          <div
                            style={{
                              position: "fixed",
                              top: 0,
                              left: 0,
                              right: 0,
                              bottom: 0,
                              backgroundColor: "rgba(15, 23, 42, 0.65)",
                              backdropFilter: "blur(6px)",
                              WebkitBackdropFilter: "blur(6px)",
                              zIndex: 9999,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              padding: "1rem"
                            }}
                            onClick={() => !importandoExcel && setMostrarModalImportar(false)}
                          >
                            <div
                              className="modal-animate"
                              style={{
                                background: "#FFFFFF",
                                borderRadius: "1.25rem",
                                boxShadow: "0 25px 50px -12px rgba(123, 24, 50, 0.25), 0 12px 24px -8px rgba(0, 0, 0, 0.15)",
                                width: "100%",
                                maxWidth: "560px",
                                overflow: "hidden",
                                border: "1px solid rgba(226, 232, 240, 0.9)"
                              }}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div style={{
                                background: "linear-gradient(135deg, var(--vino-primary) 0%, var(--vino-light) 100%)",
                                padding: "1.35rem 1.5rem",
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center"
                              }}>
                                <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
                                  <div style={{
                                    width: "42px",
                                    height: "42px",
                                    borderRadius: "0.75rem",
                                    background: "rgba(255, 255, 255, 0.18)",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    color: "#FFFFFF"
                                  }}>
                                    <Upload size={22} color="#FFFFFF" />
                                  </div>
                                  <div>
                                    <h3 style={{ fontSize: "1.18rem", fontWeight: "800", margin: 0, color: "#FFFFFF" }}>
                                      Subir Estudiantes por Excel / CSV
                                    </h3>
                                    <p style={{ fontSize: "0.82rem", color: "rgba(255, 255, 255, 0.85)", margin: "0.15rem 0 0 0", fontWeight: "500" }}>
                                      Curso destino: {grupoSeleccionado?.nombre}
                                    </p>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => !importandoExcel && setMostrarModalImportar(false)}
                                  style={{
                                    background: "rgba(255, 255, 255, 0.15)",
                                    border: "1px solid rgba(255, 255, 255, 0.25)",
                                    borderRadius: "50%",
                                    width: "34px",
                                    height: "34px",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    color: "#FFFFFF",
                                    cursor: "pointer"
                                  }}
                                >
                                  <X size={18} color="#FFFFFF" />
                                </button>
                              </div>

                              <form onSubmit={handleSubirExcelEstudiantes} style={{ padding: "1.5rem" }}>
                                {importarError && (
                                  <div style={{
                                    background: "#FEF2F2",
                                    border: "1px solid #FECACA",
                                    color: "#DC2626",
                                    padding: "0.75rem 1rem",
                                    borderRadius: "0.75rem",
                                    fontSize: "0.84rem",
                                    fontWeight: "600",
                                    marginBottom: "1.1rem",
                                    display: "flex",
                                    alignItems: "flex-start",
                                    gap: "0.5rem"
                                  }}>
                                    <AlertCircle size={16} color="#DC2626" style={{ flexShrink: 0, marginTop: "2px" }} />
                                    <span>{importarError}</span>
                                  </div>
                                )}

                                <div style={{
                                  background: "#F8FAFC",
                                  border: "1px solid #E2E8F0",
                                  borderRadius: "0.75rem",
                                  padding: "1rem",
                                  marginBottom: "1.15rem",
                                  fontSize: "0.86rem",
                                  color: "#334155"
                                }}>
                                  <p style={{ fontWeight: "800", margin: "0 0 0.45rem 0", color: "#1E293B" }}>
                                    Columnas requeridas en tu archivo Excel (.xlsx) o CSV:
                                  </p>
                                  <ul style={{ margin: "0 0 0.85rem 1.2rem", padding: 0, lineHeight: 1.55 }}>
                                    <li><strong>Nombres</strong> y <strong>Apellidos</strong> *(o una sola columna <strong>Nombre Completo</strong>)*</li>
                                    <li><strong>CI</strong> *(Cédula de Identidad / Documento)*</li>
                                    <li><strong>Correo</strong> *(Correo electrónico al que se enviará su contraseña temporal)*</li>
                                  </ul>
                                  <button
                                    type="button"
                                    onClick={handleDescargarPlantillaExcel}
                                    style={{
                                      background: "#FFFFFF",
                                      color: "var(--vino-primary)",
                                      border: "1.5px solid var(--vino-primary)",
                                      padding: "0.45rem 0.9rem",
                                      borderRadius: "0.55rem",
                                      fontSize: "0.82rem",
                                      fontWeight: "700",
                                      cursor: "pointer",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "0.4rem"
                                    }}
                                  >
                                    <Download size={15} />
                                    <span>Descargar Plantilla Excel (.xlsx)</span>
                                  </button>
                                </div>

                                <div className="form-group" style={{ marginBottom: "1.25rem" }}>
                                  <label style={{ fontSize: "0.86rem", fontWeight: "700", color: "#334155", marginBottom: "0.4rem", display: "block" }}>
                                    Seleccionar archivo Excel (.xlsx) o CSV (.csv) <span style={{ color: "var(--vino-primary)" }}>*</span>
                                  </label>
                                  <input
                                    type="file"
                                    accept=".xlsx,.csv"
                                    onChange={(e) => setArchivoExcel(e.target.files?.[0] || null)}
                                    className="input-field"
                                    style={{ padding: "0.65rem", borderRadius: "0.65rem", fontSize: "0.88rem" }}
                                    required
                                  />
                                </div>

                                <div style={{
                                  display: "flex",
                                  justifyContent: "flex-end",
                                  alignItems: "center",
                                  gap: "0.75rem",
                                  paddingTop: "1rem",
                                  borderTop: "1px solid #F1F5F9"
                                }}>
                                  <button
                                    type="button"
                                    onClick={() => setMostrarModalImportar(false)}
                                    className="btn-secondary"
                                    style={{ margin: 0, minWidth: "110px" }}
                                    disabled={importandoExcel}
                                  >
                                    Cancelar
                                  </button>
                                  <button
                                    type="submit"
                                    className="btn-primary"
                                    style={{
                                      margin: 0,
                                      width: "auto",
                                      minWidth: "210px",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      justifyContent: "center",
                                      gap: "0.5rem"
                                    }}
                                    disabled={importandoExcel}
                                  >
                                    {importandoExcel ? (
                                      <span>Importando y enviando correos...</span>
                                    ) : (
                                      <>
                                        <Upload size={18} />
                                        <span>Importar y Enviar Claves</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              </form>
                            </div>
                          </div>
                        )}

                        {/* Tabla de Estudiantes */}
                        {loadingEstudiantes ? (
                          <p style={{ color: "var(--text-muted)", textAlign: "center", padding: "3rem", fontSize: "1rem" }}>Cargando estudiantes...</p>
                        ) : estudiantes.length === 0 ? (
                          <div style={{ textAlign: "center", padding: "3.5rem 1.5rem", color: "var(--text-muted)" }}>
                            <GraduationCap size={44} color="#94A3B8" style={{ margin: "0 auto 1rem auto" }} />
                            <p style={{ fontWeight: "700", fontSize: "1.1rem", color: "var(--text-main)" }}>No hay estudiantes registrados en este curso.</p>
                            <p style={{ fontSize: "0.92rem", marginTop: "0.35rem" }}>
                              Utiliza el botón <strong>"+ Agregar Estudiante"</strong> para registrar alumnos y enviarles su clave temporal.
                            </p>
                          </div>
                        ) : (
                          <div style={{
                            width: "100%",
                            overflowX: "auto",
                            WebkitOverflowScrolling: "touch",
                            borderRadius: "0.75rem",
                            border: "1.5px solid var(--border-light)",
                            background: "#FFFFFF",
                            boxShadow: "0 1px 4px rgba(0,0,0,0.02)"
                          }}>
                            <table style={{ width: "100%", minWidth: "720px", borderCollapse: "collapse", textAlign: "left" }}>
                              <thead>
                                <tr style={{ borderBottom: "2px solid var(--border-light)", background: "#FAF9F8", color: "#475569", fontSize: "0.82rem", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: "800" }}>
                                  <th style={{ padding: "1rem 1.15rem" }}>Estudiante</th>
                                  <th style={{ padding: "1rem 1.15rem" }}>Usuario Login</th>
                                  <th style={{ padding: "1rem 1.15rem" }}>C.I. / Documento</th>
                                  <th style={{ padding: "1rem 1.15rem" }}>Correo Electrónico</th>
                                  <th style={{ padding: "1rem 1.15rem" }}>Estado</th>
                                  <th style={{ padding: "1rem 1.15rem", textAlign: "right" }}>Acciones</th>
                                </tr>
                              </thead>
                              <tbody>
                                {estudiantes.map((est) => (
                                  <tr key={est.id} style={{ borderBottom: "1px solid var(--border-light)", transition: "background 0.15s ease" }}>
                                    <td style={{ padding: "1rem 1.15rem", fontWeight: "700", color: "var(--text-main)" }}>
                                      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                                        <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "var(--vino-subtle)", color: "var(--vino-primary)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "800", fontSize: "0.85rem", flexShrink: 0 }}>
                                          {est.nombre ? est.nombre.charAt(0).toUpperCase() : "E"}
                                        </div>
                                        <span style={{ fontSize: "0.98rem" }}>{est.nombre} {est.apellido}</span>
                                      </div>
                                    </td>
                                    <td style={{ padding: "1rem 1.15rem" }}>
                                      <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem", alignItems: "flex-start" }}>
                                        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", fontSize: "0.88rem", fontWeight: "800", background: "var(--vino-subtle)", color: "var(--vino-primary)", padding: "0.35rem 0.75rem", borderRadius: "0.5rem", border: "1px solid rgba(123,24,50,0.15)" }}>
                                          <KeyRound size={14} />
                                          <span>{est.username || generarUsernameEstudiante(est.nombre, est.ci, est.email)}</span>
                                        </span>
                                        {est.temp_password && (
                                          <span style={{ fontSize: "0.76rem", fontFamily: "monospace", fontWeight: "800", color: "#991B1B", background: "#FEF2F2", border: "1px dashed #FCA5A5", padding: "0.15rem 0.5rem", borderRadius: "0.35rem" }}>
                                            🔑 {est.temp_password}
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td style={{ padding: "1rem 1.15rem", color: "#1E293B", fontWeight: "700", fontSize: "0.95rem" }}>
                                      {est.ci || est.username || "—"}
                                    </td>
                                    <td style={{ padding: "1rem 1.15rem", color: "#475569", fontSize: "0.92rem" }}>
                                      {est.email || "—"}
                                    </td>
                                    <td style={{ padding: "1rem 1.15rem" }}>
                                      <span style={{ fontSize: "0.8rem", fontWeight: "800", background: "#F0FDF4", color: "#15803D", padding: "0.3rem 0.7rem", borderRadius: "9999px", border: "1px solid #BBF7D0" }}>
                                        {est.activo ? "Activo" : "Inactivo"}
                                      </span>
                                    </td>
                                    <td style={{ padding: "1rem 1.15rem", textAlign: "right" }}>
                                      <div style={{ display: "inline-flex", gap: "0.5rem", alignItems: "center" }}>
                                        <button
                                          onClick={() => handleAbrirModalEditar(est)}
                                          title="Editar datos del estudiante"
                                          style={{
                                            background: "#FFFFFF",
                                            border: "1.5px solid #CBD5E1",
                                            color: "var(--navy-accent)",
                                            padding: "0.45rem 0.8rem",
                                            borderRadius: "0.55rem",
                                            cursor: "pointer",
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "0.35rem",
                                            fontSize: "0.82rem",
                                            fontWeight: "700",
                                            transition: "all 0.15s ease"
                                          }}
                                        >
                                          <Edit3 size={15} />
                                          <span>Editar</span>
                                        </button>
                                        <button
                                          onClick={() => handleQuitarEstudiante(est.id)}
                                          title="Quitar estudiante del curso"
                                          style={{
                                            background: "#FFFFFF",
                                            border: "1.5px solid #FECACA",
                                            color: "#DC2626",
                                            padding: "0.45rem 0.8rem",
                                            borderRadius: "0.55rem",
                                            cursor: "pointer",
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "0.35rem",
                                            fontSize: "0.82rem",
                                            fontWeight: "700",
                                            transition: "all 0.15s ease"
                                          }}
                                        >
                                          <Trash2 size={15} />
                                          <span>Quitar</span>
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div style={{ textAlign: "center", padding: "4rem 2rem", color: "var(--text-muted)" }}>
                        <Layers size={48} color="#94A3B8" style={{ margin: "0 auto 1rem auto" }} />
                        <h3 style={{ fontSize: "1.2rem", fontWeight: "700", color: "var(--text-main)" }}>Selecciona un Curso o Paralelo</h3>
                        <p style={{ fontSize: "0.95rem", marginTop: "0.5rem" }}>
                          Selecciona un paralelo de la lista de la izquierda para ver y gestionar a sus estudiantes matriculados.
                        </p>
                        {!mostrarPanelCursos && (
                          <button
                            onClick={() => setMostrarPanelCursos(true)}
                            style={{
                              marginTop: "1.25rem",
                              background: "var(--vino-primary)",
                              color: "#FFFFFF",
                              border: "none",
                              padding: "0.65rem 1.25rem",
                              borderRadius: "0.65rem",
                              fontWeight: "700",
                              fontSize: "0.9rem",
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "0.45rem"
                            }}
                          >
                            <PanelLeftOpen size={16} />
                            <span>Abrir Lista de Paralelos</span>
                          </button>
                        )}
                      </div>
                    )}
                  </section>
                </div>
              )}

              {/* ===================== TAB 4: ENTREGAS DE ENSAYOS ===================== */}
              {activeTab === "entregas" && (
                <div>
                  {/* Header y Filtros */}
                  <div className="dashboard-content" style={{ marginBottom: "1.5rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem", marginBottom: "1.25rem" }}>
                      <div>
                        <h3 style={{ color: "var(--navy-accent)", fontSize: "1.25rem", fontWeight: "800", margin: 0 }}>
                          {t("entregas_header_title")}
                        </h3>
                        <p style={{ color: "var(--text-muted)", fontSize: "0.88rem", marginTop: "0.25rem" }}>
                          {t("entregas_header_desc")}
                        </p>
                      </div>
                      <button
                        onClick={cargarEnsayos}
                        className="btn-secondary"
                        style={{ padding: "0.5rem 0.9rem", fontSize: "0.85rem" }}
                        title="Refrescar lista de ensayos"
                      >
                        {t("btn_refresh_submissions")}
                      </button>
                    </div>

                    {/* Barra de Filtros */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem", alignItems: "flex-end" }}>
                      {/* Filtro por Paralelo */}
                      <div className="form-group" style={{ margin: 0 }}>
                        <label style={{ fontSize: "0.82rem", fontWeight: "700", color: "#475569", marginBottom: "0.35rem", display: "flex", alignItems: "center", gap: "0.35rem" }}>
                          <Layers size={14} color="var(--vino-primary)" />
                          <span>{t("filter_by_paralelo")}</span>
                        </label>
                        <select
                          className="input-field"
                          style={{ fontSize: "0.88rem", padding: "0.6rem 0.8rem", borderRadius: "0.6rem" }}
                          value={filtroParaleloEntrega}
                          onChange={(e) => setFiltroParaleloEntrega(e.target.value)}
                        >
                          <option value="TODOS">{t("filter_all_paralelos")} ({ensayos.length})</option>
                          {grupos.map((g) => {
                            const cant = ensayos.filter(e => e.paralelo_id === g.id).length;
                            return (
                              <option key={g.id} value={g.id}>
                                {g.nombre} ({cant} {t("words_label")})
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      {/* Filtro por Consigna */}
                      <div className="form-group" style={{ margin: 0 }}>
                        <label style={{ fontSize: "0.82rem", fontWeight: "700", color: "#475569", marginBottom: "0.35rem", display: "flex", alignItems: "center", gap: "0.35rem" }}>
                          <FileText size={14} color="var(--vino-primary)" />
                          <span>{t("filter_by_consigna")}</span>
                        </label>
                        <select
                          className="input-field"
                          style={{ fontSize: "0.88rem", padding: "0.6rem 0.8rem", borderRadius: "0.6rem" }}
                          value={filtroConsignaEntrega}
                          onChange={(e) => setFiltroConsignaEntrega(e.target.value)}
                        >
                          <option value="TODAS">{t("filter_all_consignas")}</option>
                          {consignas.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.titulo.length > 35 ? `${c.titulo.slice(0, 35)}...` : c.titulo}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Filtro por Tipo de Prueba */}
                      <div className="form-group" style={{ margin: 0 }}>
                        <label style={{ fontSize: "0.82rem", fontWeight: "700", color: "#475569", marginBottom: "0.35rem", display: "flex", alignItems: "center", gap: "0.35rem" }}>
                          <Filter size={14} color="var(--vino-primary)" />
                          <span>{t("filter_test_type")}</span>
                        </label>
                        <select
                          className="input-field"
                          style={{ fontSize: "0.88rem", padding: "0.6rem 0.8rem", borderRadius: "0.6rem" }}
                          value={filtroTipoTestEntrega}
                          onChange={(e) => setFiltroTipoTestEntrega(e.target.value)}
                        >
                          <option value="TODOS">{t("filter_all_types")}</option>
                          <option value="PRE_TEST">{t("kpi_pre_test")}</option>
                          <option value="POST_TEST">{t("kpi_post_test")}</option>
                          <option value="PRACTICA">{t("kpi_practice")}</option>
                        </select>
                      </div>

                      {/* Búsqueda por Estudiante / Texto */}
                      <div className="form-group" style={{ margin: 0 }}>
                        <label style={{ fontSize: "0.82rem", fontWeight: "700", color: "#475569", marginBottom: "0.35rem", display: "flex", alignItems: "center", gap: "0.35rem" }}>
                          <Search size={14} color="var(--vino-primary)" />
                          <span>{t("search_label")}</span>
                        </label>
                        <div style={{ position: "relative" }}>
                          <Search size={16} color="#94A3B8" style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)" }} />
                          <input
                            className="input-field"
                            style={{ paddingLeft: "2.2rem", paddingRight: "0.8rem", fontSize: "0.88rem", padding: "0.6rem 0.8rem 0.6rem 2.2rem", borderRadius: "0.6rem" }}
                            placeholder={t("search_placeholder")}
                            value={busquedaEntrega}
                            onChange={(e) => setBusquedaEntrega(e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Tarjetas KPI de Resumen */}
                  <div className="kpi-grid" style={{ marginBottom: "1.5rem" }}>
                    <div className="kpi-card" style={{ padding: "1.1rem" }}>
                      <div className="kpi-icon-wrapper" style={{ background: "var(--vino-subtle)", color: "var(--vino-primary)" }}>
                        <FolderCheck size={20} />
                      </div>
                      <div className="kpi-content">
                        <span className="kpi-title" style={{ fontSize: "0.75rem" }}>{t("kpi_total_submissions")}</span>
                        <span className="kpi-value" style={{ fontSize: "1.35rem" }}>{ensayos.length}</span>
                      </div>
                    </div>

                    <div className="kpi-card" style={{ padding: "1.1rem" }}>
                      <div className="kpi-icon-wrapper" style={{ background: "#FAF5FF", color: "#7E22CE" }}>
                        <Award size={20} />
                      </div>
                      <div className="kpi-content">
                        <span className="kpi-title" style={{ fontSize: "0.75rem" }}>{t("kpi_pre_test")}</span>
                        <span className="kpi-value" style={{ fontSize: "1.35rem" }}>
                          {ensayos.filter(e => e.tipo_test === "PRE_TEST").length}
                        </span>
                      </div>
                    </div>

                    <div className="kpi-card" style={{ padding: "1.1rem" }}>
                      <div className="kpi-icon-wrapper" style={{ background: "#F0FDF4", color: "#15803D" }}>
                        <Award size={20} />
                      </div>
                      <div className="kpi-content">
                        <span className="kpi-title" style={{ fontSize: "0.75rem" }}>{t("kpi_post_test")}</span>
                        <span className="kpi-value" style={{ fontSize: "1.35rem" }}>
                          {ensayos.filter(e => e.tipo_test === "POST_TEST").length}
                        </span>
                      </div>
                    </div>

                    <div className="kpi-card" style={{ padding: "1.1rem" }}>
                      <div className="kpi-icon-wrapper" style={{ background: "#EFF6FF", color: "#1D4ED8" }}>
                        <PenTool size={20} />
                      </div>
                      <div className="kpi-content">
                        <span className="kpi-title" style={{ fontSize: "0.75rem" }}>{t("kpi_practice")}</span>
                        <span className="kpi-value" style={{ fontSize: "1.35rem" }}>
                          {ensayos.filter(e => e.tipo_test === "PRACTICA").length}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Tabla / Lista de Ensayos Entregados */}
                  <div className="dashboard-content" style={{ padding: 0, overflow: "hidden" }}>
                    <div style={{ padding: "1.25rem 1.5rem", borderBottom: "1px solid var(--border-light)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <h4 style={{ fontSize: "1.05rem", fontWeight: "800", color: "var(--text-main)", margin: 0 }}>
                        {t("table_submissions_title")} ({ensayosFiltrados.length})
                      </h4>
                    </div>

                    {loadingEnsayos ? (
                      <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-muted)" }}>
                        <Clock size={32} color="#94A3B8" style={{ margin: "0 auto 0.5rem auto", animation: "spin 2s linear infinite" }} />
                        <p style={{ fontSize: "0.95rem" }}>Cargando entregas de ensayos...</p>
                      </div>
                    ) : ensayosFiltrados.length === 0 ? (
                      <div style={{ textAlign: "center", padding: "4rem 2rem", color: "var(--text-muted)" }}>
                        <FolderCheck size={48} color="#CBD5E1" style={{ margin: "0 auto 1rem auto" }} />
                        <h4 style={{ fontSize: "1.1rem", fontWeight: "700", color: "#475569", margin: "0 0 0.5rem 0" }}>
                          No hay ensayos entregados
                        </h4>
                        <p style={{ fontSize: "0.9rem", maxWidth: "450px", margin: "0 auto" }}>
                          {busquedaEntrega || filtroParaleloEntrega !== "TODOS" || filtroConsignaEntrega !== "TODAS" || filtroTipoTestEntrega !== "TODOS"
                            ? "No se encontraron entregas que coincidan con los filtros aplicados. Intenta restablecer los filtros."
                            : "Cuando los estudiantes matriculados en tus paralelos redacten y envíen sus ensayos, aparecerán listados aquí automáticamente."}
                        </p>
                      </div>
                    ) : (
                      <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "0.9rem" }}>
                          <thead>
                            <tr style={{ background: "#F8FAFC", borderBottom: "1.5px solid var(--border-light)", color: "#64748B", fontSize: "0.78rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                              <th style={{ padding: "0.9rem 1.15rem", fontWeight: "800" }}>{t("table_student")}</th>
                              <th style={{ padding: "0.9rem 1.15rem", fontWeight: "800" }}>{t("table_paralelo")}</th>
                              <th style={{ padding: "0.9rem 1.15rem", fontWeight: "800" }}>{t("table_topic")}</th>
                              <th style={{ padding: "0.9rem 1.15rem", fontWeight: "800" }}>{t("table_test_type")}</th>
                              <th style={{ padding: "0.9rem 1.15rem", fontWeight: "800" }}>{t("table_words")}</th>
                              <th style={{ padding: "0.9rem 1.15rem", fontWeight: "800" }}>{t("table_date")}</th>
                              <th style={{ padding: "0.9rem 1.15rem", fontWeight: "800" }}>{t("table_evaluation")}</th>
                              <th style={{ padding: "0.9rem 1.15rem", fontWeight: "800", textAlign: "right" }}>{t("table_actions")}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {ensayosFiltrados.map((ensayo) => {
                              const fechaFmt = ensayo.fecha_entrega
                                ? new Date(ensayo.fecha_entrega).toLocaleString("es-BO", {
                                    day: "2-digit",
                                    month: "2-digit",
                                    year: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit"
                                  })
                                : "—";

                              const tipoBadgeColors = {
                                PRE_TEST: { bg: "#FAF5FF", text: "#7E22CE", border: "#E9D5FF", label: t("kpi_pre_test") },
                                POST_TEST: { bg: "#F0FDF4", text: "#15803D", border: "#BBF7D0", label: t("kpi_post_test") },
                                PRACTICA: { bg: "#EFF6FF", text: "#1D4ED8", border: "#BFDBFE", label: t("kpi_practice") }
                              };

                              const badgeInfo = tipoBadgeColors[ensayo.tipo_test] || tipoBadgeColors.PRACTICA;

                              return (
                                <tr key={ensayo.id} style={{ borderBottom: "1px solid var(--border-light)", transition: "background 0.15s ease" }}>
                                  {/* Estudiante */}
                                  <td style={{ padding: "1rem 1.15rem" }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                                      <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "var(--vino-subtle)", color: "var(--vino-primary)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "800", fontSize: "0.85rem", flexShrink: 0 }}>
                                        {ensayo.estudiante_nombre ? ensayo.estudiante_nombre.charAt(0).toUpperCase() : "E"}
                                      </div>
                                      <div>
                                        <p style={{ fontWeight: "700", color: "var(--text-main)", margin: 0 }}>
                                          {ensayo.estudiante_nombre || "Estudiante"}
                                        </p>
                                        <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: "0.15rem 0 0 0" }}>
                                          {ensayo.estudiante_ci ? `C.I. ${ensayo.estudiante_ci}` : (ensayo.estudiante_email || "")}
                                        </p>
                                      </div>
                                    </div>
                                  </td>

                                  {/* Paralelo */}
                                  <td style={{ padding: "1rem 1.15rem" }}>
                                    <span style={{ fontSize: "0.82rem", fontWeight: "700", background: "#F1F5F9", color: "#334155", padding: "0.3rem 0.65rem", borderRadius: "0.5rem", border: "1px solid #E2E8F0" }}>
                                      {ensayo.paralelo_nombre || "Paralelo B2"}
                                    </span>
                                  </td>

                                  {/* Consigna */}
                                  <td style={{ padding: "1rem 1.15rem", maxWidth: "220px" }}>
                                    <p style={{ fontWeight: "600", color: "#1E293B", margin: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={ensayo.consigna_titulo}>
                                      {ensayo.consigna_titulo || "Tema de Ensayo"}
                                    </p>
                                  </td>

                                  {/* Tipo de Test */}
                                  <td style={{ padding: "1rem 1.15rem" }}>
                                    <span style={{ fontSize: "0.78rem", fontWeight: "800", background: badgeInfo.bg, color: badgeInfo.text, border: `1px solid ${badgeInfo.border}`, padding: "0.3rem 0.7rem", borderRadius: "9999px" }}>
                                      {badgeInfo.label}
                                    </span>
                                  </td>

                                  {/* Palabras y Fuente */}
                                  <td style={{ padding: "1rem 1.15rem" }}>
                                    <span style={{ fontWeight: "700", color: "#1E293B" }}>{ensayo.total_palabras}</span>
                                    <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginLeft: "0.3rem" }}>{t("words_label")}</span>
                                    <div style={{ fontSize: "0.72rem", color: "#64748B", marginTop: "0.15rem" }}>
                                      {ensayo.fuente === "PDF" ? t("pdf_doc") : t("direct_text")}
                                    </div>
                                  </td>

                                  {/* Fecha */}
                                  <td style={{ padding: "1rem 1.15rem", color: "#475569", fontSize: "0.85rem" }}>
                                    {fechaFmt}
                                  </td>

                                  {/* Estado Evaluación */}
                                  <td style={{ padding: "1rem 1.15rem" }}>
                                    {ensayo.evaluacion ? (
                                      <span style={{ fontSize: "0.78rem", fontWeight: "800", background: "#F0FDF4", color: "#15803D", padding: "0.3rem 0.65rem", borderRadius: "0.5rem", border: "1px solid #BBF7D0", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                                        <Sparkles size={12} color="#16A34A" />
                                        <span>IE: {ensayo.evaluacion.indice_error}</span>
                                      </span>
                                    ) : (
                                      <span style={{ fontSize: "0.78rem", fontWeight: "700", color: "#94A3B8" }}>
                                        {t("pending")}
                                      </span>
                                    )}
                                  </td>

                                  {/* Acciones */}
                                  <td style={{ padding: "1rem 1.15rem", textAlign: "right" }}>
                                    <button
                                      onClick={() => setEnsayoSeleccionadoModal(ensayo)}
                                      className="btn-secondary"
                                      style={{ padding: "0.45rem 0.85rem", fontSize: "0.82rem", margin: 0 }}
                                      title="Ver contenido del ensayo"
                                    >
                                      <Eye size={15} />
                                      <span>{t("btn_view_essay")}</span>
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* MODAL DETALLE DE ENTREGA DE ENSAYO */}
                  {ensayoSeleccionadoModal && (
                    <div
                      style={{
                        position: "fixed",
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: "rgba(15, 23, 42, 0.65)",
                        backdropFilter: "blur(6px)",
                        WebkitBackdropFilter: "blur(6px)",
                        zIndex: 9999,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "1rem"
                      }}
                      onClick={() => setEnsayoSeleccionadoModal(null)}
                    >
                      <div
                        className="modal-animate"
                        style={{
                          background: "#FFFFFF",
                          borderRadius: "1.25rem",
                          boxShadow: "0 25px 50px -12px rgba(123, 24, 50, 0.25), 0 12px 24px -8px rgba(0, 0, 0, 0.15)",
                          width: "100%",
                          maxWidth: "760px",
                          maxHeight: "90vh",
                          overflow: "hidden",
                          display: "flex",
                          flexDirection: "column",
                          border: "1px solid rgba(226, 232, 240, 0.9)"
                        }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {/* Header Modal */}
                        <div style={{
                          background: "linear-gradient(135deg, var(--vino-primary) 0%, var(--vino-light) 100%)",
                          padding: "1.25rem 1.5rem",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          borderBottom: "1px solid rgba(255, 255, 255, 0.12)"
                        }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
                            <div style={{ width: "40px", height: "40px", borderRadius: "0.75rem", background: "rgba(255, 255, 255, 0.18)", display: "flex", alignItems: "center", justifyContent: "center", color: "#FFFFFF", flexShrink: 0 }}>
                              <FolderCheck size={22} color="#FFFFFF" />
                            </div>
                            <div>
                              <h3 style={{ fontSize: "1.15rem", fontWeight: "800", margin: 0, color: "#FFFFFF" }}>
                                Ensayo Entregado • {ensayoSeleccionadoModal.estudiante_nombre}
                              </h3>
                              <p style={{ fontSize: "0.8rem", color: "rgba(255, 255, 255, 0.85)", margin: "0.15rem 0 0 0", fontWeight: "500" }}>
                                {ensayoSeleccionadoModal.paralelo_nombre || "Paralelo B2"} {ensayoSeleccionadoModal.estudiante_ci ? `• C.I. ${ensayoSeleccionadoModal.estudiante_ci}` : ""}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setEnsayoSeleccionadoModal(null)}
                            style={{
                              background: "rgba(255, 255, 255, 0.15)",
                              border: "1px solid rgba(255, 255, 255, 0.25)",
                              borderRadius: "50%",
                              width: "34px",
                              height: "34px",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              color: "#FFFFFF",
                              cursor: "pointer"
                            }}
                            title="Cerrar ventana"
                          >
                            <X size={18} color="#FFFFFF" />
                          </button>
                        </div>

                        {/* Body Modal (Scrollable) */}
                        <div style={{ padding: "1.5rem", overflowY: "auto", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
                          {/* Metadatos en Chips */}
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.65rem" }}>
                            <span style={{ fontSize: "0.82rem", fontWeight: "800", background: "var(--vino-subtle)", color: "var(--vino-primary)", border: "1px solid var(--vino-border)", padding: "0.35rem 0.85rem", borderRadius: "9999px", display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                              <Award size={14} />
                              <span>Tipo: {ensayoSeleccionadoModal.tipo_test}</span>
                            </span>

                            <span style={{ fontSize: "0.82rem", fontWeight: "700", background: "#F1F5F9", color: "#334155", border: "1px solid #CBD5E1", padding: "0.35rem 0.85rem", borderRadius: "9999px", display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                              <PenTool size={14} />
                              <span>{ensayoSeleccionadoModal.total_palabras} palabras</span>
                            </span>

                            <span style={{ fontSize: "0.82rem", fontWeight: "600", background: "#F8FAFC", color: "#64748B", border: "1px solid #E2E8F0", padding: "0.35rem 0.85rem", borderRadius: "9999px", display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                              <Clock size={14} />
                              <span>
                                {ensayoSeleccionadoModal.fecha_entrega
                                  ? new Date(ensayoSeleccionadoModal.fecha_entrega).toLocaleString("es-BO")
                                  : "—"}
                              </span>
                            </span>

                            <span style={{ fontSize: "0.82rem", fontWeight: "600", background: "#F8FAFC", color: "#64748B", border: "1px solid #E2E8F0", padding: "0.35rem 0.85rem", borderRadius: "9999px" }}>
                              Fuente: {ensayoSeleccionadoModal.fuente === "PDF" ? "Archivo PDF" : "Texto Directo"}
                            </span>
                          </div>

                          {/* Consigna */}
                          <div style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: "0.75rem", padding: "1rem 1.25rem" }}>
                            <span style={{ fontSize: "0.75rem", fontWeight: "800", color: "#64748B", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                              Consigna Asignada
                            </span>
                            <h4 style={{ fontSize: "1.05rem", fontWeight: "800", color: "var(--navy-accent)", margin: "0.3rem 0 0.4rem 0" }}>
                              {ensayoSeleccionadoModal.consigna_titulo || "Tema de Redacción"}
                            </h4>
                          </div>

                          {/* Contenido del Ensayo */}
                          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                              <span style={{ fontSize: "0.85rem", fontWeight: "800", color: "#334155", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                                Texto del Ensayo
                              </span>
                              <button
                                onClick={() => handleCopiarTextoEnsayo(ensayoSeleccionadoModal.texto)}
                                className="btn-secondary"
                                style={{ padding: "0.35rem 0.75rem", fontSize: "0.78rem", margin: 0 }}
                              >
                                <Copy size={13} />
                                <span>{copiadoEnsayoTexto ? "¡Copiado!" : "Copiar Texto"}</span>
                              </button>
                            </div>

                            <div style={{
                              background: "#FFFFFF",
                              border: "1.5px solid #E2E8F0",
                              borderRadius: "0.85rem",
                              padding: "1.25rem 1.5rem",
                              fontSize: "0.95rem",
                              lineHeight: 1.75,
                              color: "#1E293B",
                              whiteSpace: "pre-wrap",
                              fontFamily: "Georgia, serif",
                              maxHeight: "320px",
                              overflowY: "auto"
                            }}>
                              {ensayoSeleccionadoModal.texto || "(Sin contenido de texto registrado)"}
                            </div>
                          </div>

                          {/* Sección Evaluación si existe */}
                          {ensayoSeleccionadoModal.evaluacion && (
                            <div style={{ background: "#F0FDF4", border: "1.5px solid #86EFAC", borderRadius: "0.85rem", padding: "1.25rem" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", marginBottom: "0.75rem" }}>
                                <Sparkles size={18} color="#16A34A" />
                                <h4 style={{ fontSize: "0.95rem", fontWeight: "800", color: "#166534", margin: 0 }}>
                                  Resultados de Evaluación Automática (Figura 1.2)
                                </h4>
                              </div>

                              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "0.75rem", marginBottom: "0.75rem" }}>
                                <div style={{ background: "#FFFFFF", border: "1px solid #BBF7D0", padding: "0.65rem 0.85rem", borderRadius: "0.5rem" }}>
                                  <span style={{ fontSize: "0.72rem", color: "#64748B", fontWeight: "700", textTransform: "uppercase" }}>Err. Gramaticales</span>
                                  <p style={{ fontSize: "1.1rem", fontWeight: "800", color: "#DC2626", margin: "0.2rem 0 0 0" }}>
                                    {ensayoSeleccionadoModal.evaluacion.errores_gramaticales}
                                  </p>
                                </div>

                                <div style={{ background: "#FFFFFF", border: "1px solid #BBF7D0", padding: "0.65rem 0.85rem", borderRadius: "0.5rem" }}>
                                  <span style={{ fontSize: "0.72rem", color: "#64748B", fontWeight: "700", textTransform: "uppercase" }}>Err. Léxicos</span>
                                  <p style={{ fontSize: "1.1rem", fontWeight: "800", color: "#D97706", margin: "0.2rem 0 0 0" }}>
                                    {ensayoSeleccionadoModal.evaluacion.errores_lexicos}
                                  </p>
                                </div>

                                <div style={{ background: "#FFFFFF", border: "1px solid #BBF7D0", padding: "0.65rem 0.85rem", borderRadius: "0.5rem" }}>
                                  <span style={{ fontSize: "0.72rem", color: "#64748B", fontWeight: "700", textTransform: "uppercase" }}>Coherencia (1-9)</span>
                                  <p style={{ fontSize: "1.1rem", fontWeight: "800", color: "#2563EB", margin: "0.2rem 0 0 0" }}>
                                    {ensayoSeleccionadoModal.evaluacion.banda_coherencia}
                                  </p>
                                </div>

                                <div style={{ background: "#FFFFFF", border: "1px solid #BBF7D0", padding: "0.65rem 0.85rem", borderRadius: "0.5rem" }}>
                                  <span style={{ fontSize: "0.72rem", color: "#64748B", fontWeight: "700", textTransform: "uppercase" }}>Cohesión (1-9)</span>
                                  <p style={{ fontSize: "1.1rem", fontWeight: "800", color: "#2563EB", margin: "0.2rem 0 0 0" }}>
                                    {ensayoSeleccionadoModal.evaluacion.banda_cohesion}
                                  </p>
                                </div>
                              </div>

                              <div style={{ background: "#FFFFFF", border: "1px solid #BBF7D0", borderRadius: "0.5rem", padding: "0.75rem 1rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                <span style={{ fontSize: "0.85rem", fontWeight: "700", color: "#166534" }}>Índice de Error Ponderado:</span>
                                <span style={{ fontSize: "1.2rem", fontWeight: "900", color: "var(--vino-primary)" }}>
                                  {ensayoSeleccionadoModal.evaluacion.indice_error}
                                </span>
                              </div>

                              {ensayoSeleccionadoModal.evaluacion.retroalimentacion_general && (
                                <div style={{ marginTop: "0.75rem", fontSize: "0.85rem", color: "#166534" }}>
                                  <strong>Retroalimentación:</strong> {ensayoSeleccionadoModal.evaluacion.retroalimentacion_general}
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Footer Modal */}
                        <div style={{ padding: "1rem 1.5rem", borderTop: "1px solid #F1F5F9", display: "flex", justifyContent: "flex-end" }}>
                          <button
                            type="button"
                            onClick={() => setEnsayoSeleccionadoModal(null)}
                            className="btn-secondary"
                            style={{ margin: 0, minWidth: "100px" }}
                          >
                            Cerrar
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </main>
          </div>
        </div>
      );
    }
