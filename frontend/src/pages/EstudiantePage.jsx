import { useState, useEffect, useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import Sidebar from "../components/Sidebar";
import api from "../services/api";
import {
  FileText,
  BookOpen,
  Award,
  Layers,
  PenTool,
  CheckCircle,
  Clock,
  ArrowRight,
  Sparkles,
  HelpCircle,
  History,
  Send,
  AlertCircle
} from "lucide-react";

export default function EstudiantePage() {
  const { user } = useContext(AuthContext);
  const [activeTab, setActiveTab] = useState("dashboard");

  // State: Datos de la BD
  const [consignas, setConsignas] = useState([]);
  const [grupos, setGrupos] = useState([]);
  const [loading, setLoading] = useState(true);

  // State para redactor
  const [consignaSeleccionada, setConsignaSeleccionada] = useState(null);
  const [textoEnsayo, setTextoEnsayo] = useState("");

  useEffect(() => {
    cargarDatosEstudiante();
  }, []);

  async function cargarDatosEstudiante() {
    setLoading(true);
    try {
      const [resConsignas, resGrupos] = await Promise.all([
        api.get("consignas/").catch(() => ({ data: [] })),
        api.get("grupos/").catch(() => ({ data: [] })),
      ]);
      setConsignas(resConsignas.data || []);
      setGrupos(resGrupos.data || []);
      if (resConsignas.data && resConsignas.data.length > 0) {
        setConsignaSeleccionada(resConsignas.data[0]);
      }
    } catch (err) {
      console.error("Error al cargar datos del estudiante:", err);
    } finally {
      setLoading(false);
    }
  }

  function contarPalabras(texto) {
    if (!texto || !texto.trim()) return 0;
    return texto.trim().split(/\s+/).length;
  }

  const numPalabras = contarPalabras(textoEnsayo);
  const minPalabras = consignaSeleccionada?.palabras_minimas || 150;
  const maxPalabras = consignaSeleccionada?.palabras_maximas || 200;
  const dentroDelRango = numPalabras >= minPalabras && numPalabras <= maxPalabras;

  function handleIniciarRedaccion(consigna) {
    setConsignaSeleccionada(consigna);
    setActiveTab("redaccion");
  }

  return (
    <div className="app-layout">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

      <div className="main-content-wrapper">
        <header className="topbar">
          <div className="topbar-title">
            <h1>
              {activeTab === "dashboard" && "Dashboard del Estudiante"}
              {activeTab === "consignas" && "Mis Consignas Asignadas"}
              {activeTab === "redaccion" && "Espacio de Redacción de Ensayo"}
              {activeTab === "historial" && "Historial de Ensayos y Evaluaciones"}
            </h1>
            <p>Centro de Enseñanza y Traducción de Idiomas • CETI</p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <span className="badge" style={{ margin: 0 }}>Estudiante • Nivel B2</span>
          </div>
        </header>

        <main className="page-body">
          {/* ===================== TAB 1: DASHBOARD ===================== */}
          {activeTab === "dashboard" && (
            <div>
              {/* Tarjetas KPI */}
              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-icon-wrapper" style={{ background: "var(--vino-subtle)", color: "var(--vino-primary)" }}>
                    <BookOpen size={24} />
                  </div>
                  <div className="kpi-content">
                    <span className="kpi-title">Consignas Activas</span>
                    <span className="kpi-value">{consignas.length}</span>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-icon-wrapper" style={{ background: "#F0FDF4", color: "#16A34A" }}>
                    <CheckCircle size={24} />
                  </div>
                  <div className="kpi-content">
                    <span className="kpi-title">Ensayos Entregados</span>
                    <span className="kpi-value">0</span>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-icon-wrapper" style={{ background: "#FEF3C7", color: "#D97706" }}>
                    <Award size={24} />
                  </div>
                  <div className="kpi-content">
                    <span className="kpi-title">Nivel Objetivo</span>
                    <span className="kpi-value">I</span>
                  </div>
                </div>
              </div>

              {/* Banner de Bienvenida y Acción */}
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
                    ¡Bienvenido, {user?.nombre || "Estudiante"}!
                  </h2>
                  <p style={{ opacity: 0.9, fontSize: "0.9rem", maxWidth: "600px" }}>
                    Accede a las consignas asignadas por tu docente, redacta tus ensayos argumentativos en inglés y obtén retroalimentación pedagógica formativa.
                  </p>
                </div>
                <div>
                  <button
                    onClick={() => setActiveTab("consignas")}
                    style={{
                      background: "#FFFFFF",
                      color: "var(--vino-primary)",
                      border: "none",
                      padding: "0.8rem 1.4rem",
                      borderRadius: "0.65rem",
                      fontWeight: "700",
                      fontSize: "0.9rem",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.5rem",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.1)"
                    }}
                  >
                    <PenTool size={18} />
                    <span>Ver Mis Consignas</span>
                  </button>
                </div>
              </div>

              {/* Grid 2 Columnas: Consignas Asignadas y Rúbrica B2 */}
              <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "1.75rem", alignItems: "start" }}>
                {/* Columna Izquierda: Temas Activos */}
                <section className="dashboard-content">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
                    <div>
                      <h3 style={{ color: "var(--navy-accent)", fontSize: "1.15rem", fontWeight: "700" }}>
                        Temas de Redacción Asignados
                      </h3>
                      <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                        Selecciona un tema para comenzar tu redacción
                      </p>
                    </div>
                    <span className="chip-btn" style={{ fontSize: "0.75rem", padding: "0.25rem 0.6rem" }}>
                      {consignas.length} Disponibles
                    </span>
                  </div>

                  {loading ? (
                    <p style={{ color: "var(--text-muted)", textAlign: "center", padding: "2rem" }}>Cargando consignas...</p>
                  ) : consignas.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "2.5rem 1rem", color: "var(--text-muted)" }}>
                      <BookOpen size={36} color="#94A3B8" style={{ margin: "0 auto 0.75rem auto" }} />
                      <p style={{ fontWeight: "600", fontSize: "0.95rem" }}>No tienes consignas asignadas actualmente.</p>
                      <p style={{ fontSize: "0.82rem", marginTop: "0.25rem" }}>Tu docente publicará nuevos temas próximamente.</p>
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                      {consignas.map((c) => (
                        <div
                          key={c.id}
                          style={{
                            background: "#FFFFFF",
                            border: "1px solid var(--border-light)",
                            borderLeft: "4px solid var(--vino-primary)",
                            borderRadius: "0.75rem",
                            padding: "1.25rem",
                            transition: "all 0.2s ease"
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                            <span style={{ fontSize: "0.72rem", fontWeight: "700", background: "var(--vino-subtle)", color: "var(--vino-primary)", padding: "0.2rem 0.55rem", borderRadius: "9999px" }}>
                              Nivel {c.nivel_mcer || "B2"}
                            </span>
                            <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                              📏 {c.palabras_minimas} - {c.palabras_maximas} palabras
                            </span>
                          </div>

                          <h4 style={{ fontSize: "1.05rem", fontWeight: "700", color: "var(--text-main)", marginBottom: "0.4rem" }}>
                            {c.titulo}
                          </h4>

                          <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "1rem", lineHeight: "1.4" }}>
                            {c.enunciado}
                          </p>

                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid #F1F5F9", paddingTop: "0.75rem" }}>
                            <span style={{ fontSize: "0.78rem", color: "#64748B" }}>
                              👥 {c.grupo_nombre || "Mi Curso B2"}
                            </span>
                            <button
                              onClick={() => handleIniciarRedaccion(c)}
                              style={{
                                background: "var(--vino-primary)",
                                color: "#FFFFFF",
                                border: "none",
                                padding: "0.45rem 0.9rem",
                                borderRadius: "0.5rem",
                                fontSize: "0.8rem",
                                fontWeight: "700",
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "0.35rem"
                              }}
                            >
                              <span>Redactar</span>
                              <ArrowRight size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Columna Derecha: Rúbrica y Criterios B2 */}
                <section className="dashboard-content">
                  <div style={{ marginBottom: "1.25rem" }}>
                    <h3 style={{ color: "var(--navy-accent)", fontSize: "1.15rem", fontWeight: "700" }}>
                      Criterios de Evaluación MCER B2
                    </h3>
                    <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                      Aspectos que el sistema evaluará en tu redacción
                    </p>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                    <div style={{ padding: "0.9rem 1rem", background: "#F8FAFC", borderRadius: "0.65rem", border: "1px solid #E2E8F0" }}>
                      <h4 style={{ fontSize: "0.88rem", fontWeight: "700", color: "var(--vino-primary)", marginBottom: "0.25rem" }}>
                        1. Precisión Gramatical
                      </h4>
                      <p style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                        Uso correcto de tiempos verbales complejos (conditionals, passive voice, modal verbs) y concordancia sintáctica.
                      </p>
                    </div>

                    <div style={{ padding: "0.9rem 1rem", background: "#F8FAFC", borderRadius: "0.65rem", border: "1px solid #E2E8F0" }}>
                      <h4 style={{ fontSize: "0.88rem", fontWeight: "700", color: "var(--vino-primary)", marginBottom: "0.25rem" }}>
                        2. Riqueza y Variedad Léxica
                      </h4>
                      <p style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                        Vocabulario académico apropiado para nivel B2, sin repetición excesiva de términos básicos.
                      </p>
                    </div>

                    <div style={{ padding: "0.9rem 1rem", background: "#F8FAFC", borderRadius: "0.65rem", border: "1px solid #E2E8F0" }}>
                      <h4 style={{ fontSize: "0.88rem", fontWeight: "700", color: "var(--vino-primary)", marginBottom: "0.25rem" }}>
                        3. Cohesión y Coherencia
                      </h4>
                      <p style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                        Organización clara en párrafos con conectores lógicos (Furthermore, However, Consequently, In conclusion).
                      </p>
                    </div>

                    <div style={{ padding: "0.9rem 1rem", background: "#F8FAFC", borderRadius: "0.65rem", border: "1px solid #E2E8F0" }}>
                      <h4 style={{ fontSize: "0.88rem", fontWeight: "700", color: "var(--vino-primary)", marginBottom: "0.25rem" }}>
                        4. Cumplimiento de la Tarea
                      </h4>
                      <p style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                        Desarrollo completo de los argumentos solicitados dentro del límite de palabras especificado.
                      </p>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* ===================== TAB 2: MIS CONSIGNAS ===================== */}
          {activeTab === "consignas" && (
            <section className="dashboard-content">
              <div style={{ marginBottom: "1.5rem" }}>
                <h3 style={{ color: "var(--navy-accent)", fontSize: "1.25rem", fontWeight: "700" }}>
                  Catálogo de Consignas Asignadas
                </h3>
                <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                  Revisa los enunciados y selecciona la tarea que deseas redactar.
                </p>
              </div>

              {loading ? (
                <p style={{ color: "var(--text-muted)", textAlign: "center", padding: "2rem" }}>Cargando...</p>
              ) : consignas.length === 0 ? (
                <p style={{ color: "var(--text-muted)", textAlign: "center", padding: "2rem" }}>No hay consignas asignadas actualmente.</p>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: "1.25rem" }}>
                  {consignas.map((c) => (
                    <div
                      key={c.id}
                      style={{
                        background: "#FFFFFF",
                        border: "1px solid var(--border-light)",
                        borderLeft: "4px solid var(--vino-primary)",
                        borderRadius: "0.75rem",
                        padding: "1.4rem",
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between"
                      }}
                    >
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.6rem" }}>
                          <span style={{ fontSize: "0.72rem", fontWeight: "700", background: "var(--vino-subtle)", color: "var(--vino-primary)", padding: "0.2rem 0.55rem", borderRadius: "9999px" }}>
                            Nivel {c.nivel_mcer || "B2"}
                          </span>
                          <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                            📏 {c.palabras_minimas}-{c.palabras_maximas} palabras
                          </span>
                        </div>
                        <h4 style={{ fontSize: "1.1rem", fontWeight: "700", color: "var(--text-main)", marginBottom: "0.5rem" }}>
                          {c.titulo}
                        </h4>
                        <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "1.25rem", lineHeight: "1.45" }}>
                          {c.enunciado}
                        </p>
                      </div>

                      <button
                        onClick={() => handleIniciarRedaccion(c)}
                        className="btn-primary"
                        style={{ margin: 0, padding: "0.65rem 1rem", fontSize: "0.85rem" }}
                      >
                        Comenzar a Redactar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ===================== TAB 3: REDACCIÓN DE ENSAYO ===================== */}
          {activeTab === "redaccion" && (
            <div style={{ display: "grid", gridTemplateColumns: "340px 1fr", gap: "1.75rem", alignItems: "start" }}>
              {/* Selector de Consigna / Instrucciones */}
              <section className="dashboard-content">
                <h3 style={{ color: "var(--navy-accent)", fontSize: "1.1rem", fontWeight: "700", marginBottom: "0.75rem" }}>
                  Instrucciones de la Tarea
                </h3>

                {consignaSeleccionada ? (
                  <div>
                    <div style={{ marginBottom: "1rem" }}>
                      <span className="badge" style={{ margin: 0, marginBottom: "0.5rem" }}>Nivel {consignaSeleccionada.nivel_mcer || "B2"}</span>
                      <h4 style={{ fontSize: "1rem", fontWeight: "800", color: "var(--vino-primary)" }}>
                        {consignaSeleccionada.titulo}
                      </h4>
                    </div>

                    <div style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", padding: "1rem", borderRadius: "0.65rem", marginBottom: "1rem" }}>
                      <p style={{ fontSize: "0.85rem", color: "var(--text-main)", lineHeight: "1.5" }}>
                        {consignaSeleccionada.enunciado}
                      </p>
                    </div>

                    <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                      <div><strong>Curso:</strong> {consignaSeleccionada.grupo_nombre || "Paralelo B2"}</div>
                      <div><strong>Límite:</strong> {minPalabras} a {maxPalabras} palabras</div>
                    </div>
                  </div>
                ) : (
                  <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>Seleccione una consigna para redactar.</p>
                )}
              </section>

              {/* Editor de Texto del Ensayo */}
              <section className="dashboard-content">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                  <div>
                    <h3 style={{ color: "var(--vino-primary)", fontSize: "1.2rem", fontWeight: "700" }}>
                      Área de Redacción
                    </h3>
                    <p style={{ color: "var(--text-muted)", fontSize: "0.82rem" }}>
                      Escribe tu ensayo en inglés. Respeta la estructura de introducción, desarrollo y conclusión.
                    </p>
                  </div>

                  {/* Contador de Palabras */}
                  <div
                    style={{
                      background: dentroDelRango ? "#F0FDF4" : "#FFFBEB",
                      border: `1px solid ${dentroDelRango ? "#BBF7D0" : "#FDE68A"}`,
                      color: dentroDelRango ? "#15803D" : "#B45309",
                      padding: "0.4rem 0.8rem",
                      borderRadius: "0.5rem",
                      fontSize: "0.82rem",
                      fontWeight: "700"
                    }}
                  >
                    Palabras: {numPalabras} / {minPalabras}-{maxPalabras}
                  </div>
                </div>

                <textarea
                  className="input-field"
                  rows={14}
                  value={textoEnsayo}
                  onChange={(e) => setTextoEnsayo(e.target.value)}
                  placeholder="Type your essay here in English (Introduction, Body Paragraphs, Conclusion)..."
                  style={{
                    fontFamily: "inherit",
                    fontSize: "0.95rem",
                    lineHeight: "1.6",
                    padding: "1rem",
                    minHeight: "320px",
                    resize: "vertical"
                  }}
                />

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "1.25rem" }}>
                  <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                    {dentroDelRango ? "✅ Longitud adecuada para entrega" : `⚠️ Debe contener entre ${minPalabras} y ${maxPalabras} palabras`}
                  </span>

                  <button
                    disabled={numPalabras === 0}
                    className="btn-primary"
                    style={{
                      margin: 0,
                      padding: "0.7rem 1.4rem",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.45rem"
                    }}
                  >
                    <Send size={16} />
                    <span>Enviar para Evaluación</span>
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* ===================== TAB 4: HISTORIAL ===================== */}
          {activeTab === "historial" && (
            <section className="dashboard-content">
              <div style={{ marginBottom: "1.5rem" }}>
                <h3 style={{ color: "var(--navy-accent)", fontSize: "1.25rem", fontWeight: "700" }}>
                  Historial de Ensayos y Calificaciones
                </h3>
                <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                  Registro de ensayos enviados y retroalimentaciones pedagógicas recibidas.
                </p>
              </div>

              <div style={{ textAlign: "center", padding: "3rem 1rem", color: "var(--text-muted)" }}>
                <History size={40} color="#94A3B8" style={{ margin: "0 auto 0.75rem auto" }} />
                <p style={{ fontWeight: "600", fontSize: "1rem" }}>Aún no tienes ensayos enviados.</p>
                <p style={{ fontSize: "0.85rem", marginTop: "0.25rem" }}>
                  Selecciona una consigna activa y redacta tu primer ensayo para recibir evaluación formativa.
                </p>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
