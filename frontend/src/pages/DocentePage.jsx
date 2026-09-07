import { useState, useEffect, useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import Sidebar from "../components/Sidebar";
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
  KeyRound
} from "lucide-react";

export default function DocentePage() {
  const { user } = useContext(AuthContext);
  const [activeTab, setActiveTab] = useState("dashboard");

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
  const [mostrarAgregarEstudiante, setMostrarAgregarEstudiante] = useState(false);
  const [estudianteNombre, setEstudianteNombre] = useState("");
  const [estudianteApellido, setEstudianteApellido] = useState("");
  const [estudianteCi, setEstudianteCi] = useState("");
  const [estudianteEmail, setEstudianteEmail] = useState("");
  const [agregandoEstudiante, setAgregandoEstudiante] = useState(false);
  const [estudianteMsg, setEstudianteMsg] = useState("");

  useEffect(() => {
    cargarDatos();
  }, []);

  async function cargarDatos() {
    await Promise.all([cargarGrupos(), cargarConsignas()]);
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

  // Agregar Estudiante
  async function handleAgregarEstudiante(e) {
    e.preventDefault();
    if (!selectedGrupoId) return;
    setEstudianteMsg("");
    setAgregandoEstudiante(true);
    try {
      const res = await api.post(`grupos/${selectedGrupoId}/estudiantes/`, {
        nombre: estudianteNombre.trim(),
        apellido: estudianteApellido.trim(),
        ci: estudianteCi.trim(),
        email: estudianteEmail.trim(),
      });
      setEstudiantes([...estudiantes, res.data]);
      setEstudianteNombre("");
      setEstudianteApellido("");
      setEstudianteCi("");
      setEstudianteEmail("");
      setMostrarAgregarEstudiante(false);
      setEstudianteMsg(`¡Estudiante agregado con éxito! Usuario de login: ${res.data.username}`);
      setGrupos(grupos.map(g => g.id === selectedGrupoId ? { ...g, total_estudiantes: (g.total_estudiantes || 0) + 1 } : g));
    } catch (err) {
      setEstudianteMsg(err.response?.data?.detail || "Error al agregar estudiante.");
    } finally {
      setAgregandoEstudiante(false);
    }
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

  return (
    <div className="app-layout">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

      <div className="main-content-wrapper">
        <header className="topbar">
          <div className="topbar-title">
            <h1>
              {activeTab === "dashboard" && "Dashboard General"}
              {activeTab === "consignas" && "Gestión de Consignas y Temas B2"}
              {activeTab === "estudiantes" && "Gestión de Cursos y Estudiantes"}
            </h1>
            <p>Centro de Enseñanza y Traducción de Idiomas • CETI</p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <span className="badge" style={{ margin: 0 }}>Docente Activo</span>
          </div>
        </header>

        <main className="page-body">
          {/* ===================== TAB 1: DASHBOARD ===================== */}
          {activeTab === "dashboard" && (
            <div>
              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-icon-wrapper" style={{ background: "var(--vino-subtle)", color: "var(--vino-primary)" }}>
                    <FileText size={24} />
                  </div>
                  <div className="kpi-content">
                    <span className="kpi-title">Consignas Activas</span>
                    <span className="kpi-value">{consignas.length}</span>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-icon-wrapper" style={{ background: "#EFF6FF", color: "#2563EB" }}>
                    <Layers size={24} />
                  </div>
                  <div className="kpi-content">
                    <span className="kpi-title">Paralelos / Cursos</span>
                    <span className="kpi-value">{grupos.length}</span>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-icon-wrapper" style={{ background: "#F0FDF4", color: "#16A34A" }}>
                    <Users size={24} />
                  </div>
                  <div className="kpi-content">
                    <span className="kpi-title">Total Estudiantes</span>
                    <span className="kpi-value">
                      {grupos.reduce((acc, g) => acc + (g.total_estudiantes || 0), 0)}
                    </span>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-icon-wrapper" style={{ background: "#FEF3C7", color: "#D97706" }}>
                    <Award size={24} />
                  </div>
                  <div className="kpi-content">
                    <span className="kpi-title">Nivel MCER</span>
                    <span className="kpi-value">B2</span>
                  </div>
                </div>
              </div>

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
                    Administración de Cursos y Consignas B2
                  </h2>
                  <p style={{ opacity: 0.9, fontSize: "0.9rem", maxWidth: "620px" }}>
                    Crea consignas de redacción estructurada o administra los estudiantes registrados en tus paralelos.
                  </p>
                </div>
                <div style={{ display: "flex", gap: "0.75rem" }}>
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
                    <span>Nueva Consigna</span>
                  </button>
                  <button
                    onClick={() => setActiveTab("estudiantes")}
                    style={{
                      background: "rgba(255,255,255,0.18)",
                      color: "#FFFFFF",
                      border: "1px solid rgba(255,255,255,0.3)",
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
            <div style={{ display: "grid", gridTemplateColumns: "320px 1fr", gap: "1.75rem", alignItems: "start" }}>
              {/* Columna Izquierda: Paralelos / Cursos */}
              <section className="dashboard-content" style={{ padding: "1.5rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                  <h3 style={{ color: "var(--navy-accent)", fontSize: "1.1rem", fontWeight: "700" }}>
                    Mis Paralelos
                  </h3>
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
                      <button type="submit" className="btn-primary" style={{ padding: "0.45rem", fontSize: "0.8rem", margin: 0 }} disabled={creandoGrupo}>
                        {creandoGrupo ? "Creando..." : "Guardar Curso"}
                      </button>
                      <button type="button" onClick={() => setMostrarCrearGrupo(false)} style={{ background: "#FFFFFF", border: "1px solid #CBD5E1", padding: "0.45rem 0.75rem", borderRadius: "0.5rem", fontSize: "0.8rem", cursor: "pointer" }}>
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

              {/* Columna Derecha: Estudiantes Registrados en el Curso Seleccionado */}
              <section className="dashboard-content">
                {grupoSeleccionado ? (
                  <div>
                    {/* Header del Curso */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "1px solid var(--border-light)", paddingBottom: "1.25rem", marginBottom: "1.5rem" }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.35rem" }}>
                          <span className="badge" style={{ margin: 0 }}>Nivel {grupoSeleccionado.nivel_mcer}</span>
                          <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "600" }}>Bimestre: {grupoSeleccionado.periodo_codigo || "2do Bimestre"}</span>
                        </div>
                        <h2 style={{ fontSize: "1.35rem", fontWeight: "800", color: "var(--text-main)" }}>
                          {grupoSeleccionado.nombre}
                        </h2>
                        <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginTop: "0.25rem" }}>
                          Estudiantes registrados: <strong>{estudiantes.length}</strong>
                        </p>
                      </div>

                      <button
                        onClick={() => setMostrarAgregarEstudiante(!mostrarAgregarEstudiante)}
                        style={{
                          background: "linear-gradient(135deg, var(--vino-primary), var(--vino-light))",
                          color: "#FFFFFF",
                          border: "none",
                          padding: "0.65rem 1.15rem",
                          borderRadius: "0.65rem",
                          fontWeight: "700",
                          fontSize: "0.85rem",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "0.45rem",
                          boxShadow: "0 4px 12px rgba(123, 24, 50, 0.2)"
                        }}
                      >
                        <UserPlus size={16} />
                        <span>+ Agregar Estudiante</span>
                      </button>
                    </div>

                    {estudianteMsg && (
                      <div style={{ background: estudianteMsg.includes("éxito") ? "#F0FDF4" : "#FEF2F2", border: `1px solid ${estudianteMsg.includes("éxito") ? "#BBF7D0" : "#FECACA"}`, color: estudianteMsg.includes("éxito") ? "#15803D" : "#DC2626", padding: "0.75rem 1rem", borderRadius: "0.6rem", fontSize: "0.85rem", marginBottom: "1.25rem" }}>
                        {estudianteMsg}
                      </div>
                    )}

                    {/* Formulario Agregar Estudiante */}
                    {mostrarAgregarEstudiante && (
                      <div style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: "0.85rem", padding: "1.25rem", marginBottom: "1.5rem" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                          <h3 style={{ fontSize: "0.95rem", fontWeight: "700", color: "var(--navy-accent)" }}>
                            Agregar Estudiante al Curso
                          </h3>
                          <span style={{ fontSize: "0.75rem", color: "var(--vino-primary)", fontWeight: "600" }}>
                            * El usuario de login se generará automáticamente (ej. eva102)
                          </span>
                        </div>

                        <form onSubmit={handleAgregarEstudiante} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1.2fr auto", gap: "0.75rem", alignItems: "end" }}>
                          <div className="form-group">
                            <label style={{ fontSize: "0.78rem" }}>Nombre(s) *</label>
                            <input
                              className="input-field"
                              style={{ padding: "0.6rem 0.75rem", fontSize: "0.85rem" }}
                              placeholder="Ej. Eva"
                              value={estudianteNombre}
                              onChange={(e) => setEstudianteNombre(e.target.value)}
                              required
                            />
                          </div>
                          <div className="form-group">
                            <label style={{ fontSize: "0.78rem" }}>Apellido(s) *</label>
                            <input
                              className="input-field"
                              style={{ padding: "0.6rem 0.75rem", fontSize: "0.85rem" }}
                              placeholder="Ej. Laura"
                              value={estudianteApellido}
                              onChange={(e) => setEstudianteApellido(e.target.value)}
                              required
                            />
                          </div>
                          <div className="form-group">
                            <label style={{ fontSize: "0.78rem" }}>C.I. *</label>
                            <input
                              className="input-field"
                              style={{ padding: "0.6rem 0.75rem", fontSize: "0.85rem" }}
                              placeholder="Ej. 10293847"
                              value={estudianteCi}
                              onChange={(e) => setEstudianteCi(e.target.value)}
                              required
                            />
                          </div>
                          <div className="form-group">
                            <label style={{ fontSize: "0.78rem" }}>Correo (Opcional)</label>
                            <input
                              type="email"
                              className="input-field"
                              style={{ padding: "0.6rem 0.75rem", fontSize: "0.85rem" }}
                              placeholder="Opcional"
                              value={estudianteEmail}
                              onChange={(e) => setEstudianteEmail(e.target.value)}
                            />
                          </div>
                          <div style={{ display: "flex", gap: "0.4rem" }}>
                            <button type="submit" className="btn-primary" style={{ padding: "0.6rem 1rem", fontSize: "0.85rem", margin: 0 }} disabled={agregandoEstudiante}>
                              {agregandoEstudiante ? "Guardando..." : "Registrar"}
                            </button>
                            <button type="button" onClick={() => setMostrarAgregarEstudiante(false)} style={{ background: "#FFFFFF", border: "1px solid #CBD5E1", padding: "0.6rem 0.75rem", borderRadius: "0.65rem", fontSize: "0.85rem", cursor: "pointer" }}>
                              Cancelar
                            </button>
                          </div>
                        </form>
                      </div>
                    )}

                    {/* Tabla de Estudiantes */}
                    {loadingEstudiantes ? (
                      <p style={{ color: "var(--text-muted)", textAlign: "center", padding: "2rem" }}>Cargando estudiantes...</p>
                    ) : estudiantes.length === 0 ? (
                      <div style={{ textAlign: "center", padding: "3rem 1rem", color: "var(--text-muted)" }}>
                        <GraduationCap size={36} color="#94A3B8" style={{ margin: "0 auto 0.75rem auto" }} />
                        <p style={{ fontWeight: "600", fontSize: "1rem" }}>No hay estudiantes registrados en este curso.</p>
                        <p style={{ fontSize: "0.85rem", marginTop: "0.25rem" }}>
                          Utiliza el botón <strong>"+ Agregar Estudiante"</strong> para registrar alumnos por su C.I.
                        </p>
                      </div>
                    ) : (
                      <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "0.88rem" }}>
                          <thead>
                            <tr style={{ borderBottom: "2px solid var(--border-light)", color: "#64748B", fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                              <th style={{ padding: "0.75rem 1rem" }}>Estudiante</th>
                              <th style={{ padding: "0.75rem 1rem" }}>Usuario Login</th>
                              <th style={{ padding: "0.75rem 1rem" }}>C.I. / Documento</th>
                              <th style={{ padding: "0.75rem 1rem" }}>Estado</th>
                              <th style={{ padding: "0.75rem 1rem" }}>Fecha Registro</th>
                              <th style={{ padding: "0.75rem 1rem", textAlign: "right" }}>Acción</th>
                            </tr>
                          </thead>
                          <tbody>
                            {estudiantes.map((est) => (
                              <tr key={est.id} style={{ borderBottom: "1px solid var(--border-light)", transition: "background 0.15s ease" }}>
                                <td style={{ padding: "0.85rem 1rem", fontWeight: "700", color: "var(--text-main)" }}>
                                  <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                                    <div style={{ width: "30px", height: "30px", borderRadius: "50%", background: "var(--vino-subtle)", color: "var(--vino-primary)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "800", fontSize: "0.75rem" }}>
                                      {est.nombre ? est.nombre.charAt(0).toUpperCase() : "E"}
                                    </div>
                                    <span>{est.nombre} {est.apellido}</span>
                                  </div>
                                </td>
                                <td style={{ padding: "0.85rem 1rem" }}>
                                  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", fontSize: "0.78rem", fontWeight: "700", background: "var(--vino-subtle)", color: "var(--vino-primary)", padding: "0.25rem 0.6rem", borderRadius: "0.45rem", border: "1px solid rgba(123,24,50,0.15)" }}>
                                    <KeyRound size={12} />
                                    <span>{est.username || est.email.split('@')[0]}</span>
                                  </span>
                                </td>
                                <td style={{ padding: "0.85rem 1rem", color: "var(--text-muted)", fontWeight: "600" }}>
                                  {est.ci || est.username || "—"}
                                </td>
                                <td style={{ padding: "0.85rem 1rem" }}>
                                  <span style={{ fontSize: "0.72rem", fontWeight: "700", background: "#F0FDF4", color: "#15803D", padding: "0.2rem 0.55rem", borderRadius: "9999px", border: "1px solid #BBF7D0" }}>
                                    {est.activo ? "Activo" : "Inactivo"}
                                  </span>
                                </td>
                                <td style={{ padding: "0.85rem 1rem", color: "var(--text-muted)", fontSize: "0.8rem" }}>
                                  {est.fecha_inscripcion ? new Date(est.fecha_inscripcion).toLocaleDateString("es-ES") : "Registrado"}
                                </td>
                                <td style={{ padding: "0.85rem 1rem", textAlign: "right" }}>
                                  <button
                                    onClick={() => handleQuitarEstudiante(est.id)}
                                    title="Quitar estudiante del curso"
                                    style={{
                                      background: "none",
                                      border: "1px solid #FECACA",
                                      color: "#DC2626",
                                      padding: "0.35rem 0.6rem",
                                      borderRadius: "0.45rem",
                                      cursor: "pointer",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "0.3rem",
                                      fontSize: "0.75rem",
                                      fontWeight: "600"
                                    }}
                                  >
                                    <Trash2 size={13} />
                                    <span>Quitar</span>
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ) : (
                  <p style={{ color: "var(--text-muted)", textAlign: "center", padding: "2rem" }}>
                    Seleccione o cree un paralelo en la columna izquierda.
                  </p>
                )}
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
