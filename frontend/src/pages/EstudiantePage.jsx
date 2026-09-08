import { useState, useEffect, useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import { LanguageContext } from "../context/LanguageContext";
import Sidebar from "../components/Sidebar";
import LanguageToggle from "../components/LanguageToggle";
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
  AlertCircle,
  KeyRound,
  Lock,
  CheckCircle2,
  X,
  ShieldCheck,
  Menu
} from "lucide-react";

export default function EstudiantePage() {
  const { user } = useContext(AuthContext);
  const { t } = useContext(LanguageContext);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // State: Datos de la BD
  const [consignas, setConsignas] = useState([]);
  const [grupos, setGrupos] = useState([]);
  const [loading, setLoading] = useState(true);

  // State para redactor
  const [consignaSeleccionada, setConsignaSeleccionada] = useState(null);
  const [textoEnsayo, setTextoEnsayo] = useState("");

  // State: Modal Cambiar Contraseña
  const [mostrarCambiarPassword, setMostrarCambiarPassword] = useState(false);
  const [pwdActual, setPwdActual] = useState("");
  const [pwdNueva, setPwdNueva] = useState("");
  const [pwdConfirmar, setPwdConfirmar] = useState("");
  const [pwdCambiando, setPwdCambiando] = useState(false);
  const [pwdMsg, setPwdMsg] = useState("");
  const [pwdError, setPwdError] = useState("");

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

  async function handleCambiarPassword(e) {
    e.preventDefault();
    setPwdError("");
    setPwdMsg("");

    if (pwdNueva !== pwdConfirmar) {
      setPwdError("Las nuevas contraseñas no coinciden.");
      return;
    }
    if (pwdNueva.length < 6) {
      setPwdError("La nueva contraseña debe tener al menos 6 caracteres.");
      return;
    }

    setPwdCambiando(true);
    try {
      const res = await api.post("auth/cambiar-password/", {
        password_actual: pwdActual.trim(),
        nueva_password: pwdNueva.trim(),
        confirmar_password: pwdConfirmar.trim(),
      });
      setPwdMsg(res.data.detail || "¡Contraseña actualizada exitosamente!");
      setTimeout(() => {
        setMostrarCambiarPassword(false);
        setPwdActual("");
        setPwdNueva("");
        setPwdConfirmar("");
        setPwdMsg("");
      }, 2500);
    } catch (err) {
      setPwdError(err.response?.data?.detail || "Error al actualizar la contraseña.");
    } finally {
      setPwdCambiando(false);
    }
  }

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
                {activeTab === "dashboard" && t("student_tab_dashboard")}
                {activeTab === "consignas" && t("student_tab_consignas")}
                {activeTab === "redaccion" && t("student_tab_redaccion")}
                {activeTab === "historial" && t("student_tab_historial")}
              </h1>
              <p>{t("institution_name")}</p>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.85rem", flexWrap: "wrap" }}>
            <LanguageToggle />
            <button
              onClick={() => {
                setPwdError("");
                setPwdMsg("");
                setMostrarCambiarPassword(true);
              }}
              style={{
                background: "#FFFFFF",
                border: "1.5px solid var(--border-light)",
                color: "var(--navy-accent)",
                padding: "0.45rem 0.85rem",
                borderRadius: "0.55rem",
                fontSize: "0.8rem",
                fontWeight: "700",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "0.4rem",
                transition: "all 0.15s ease"
              }}
              title="Cambiar contraseña temporal o actual"
            >
              <KeyRound size={15} color="var(--vino-primary)" />
              <span>{t("change_password")}</span>
            </button>
            <span className="badge" style={{ margin: 0 }}>{t("student_active")}</span>
          </div>
        </header>

        {/* Modal Flotante: Cambiar Contraseña */}
        {mostrarCambiarPassword && (
          <div style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            background: "rgba(15, 23, 42, 0.6)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: "1rem"
          }}>
            <div style={{
              background: "#FFFFFF",
              borderRadius: "1rem",
              width: "100%",
              maxWidth: "440px",
              padding: "2rem",
              boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.2)",
              position: "relative"
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.25rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                  <div style={{ width: "40px", height: "40px", borderRadius: "0.65rem", background: "var(--vino-subtle)", color: "var(--vino-primary)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <ShieldCheck size={22} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: "1.15rem", fontWeight: "800", color: "var(--text-main)" }}>
                      {t("pwd_modal_title")}
                    </h3>
                    <p style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                      {t("pwd_modal_desc")}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setMostrarCambiarPassword(false)}
                  style={{ background: "none", border: "none", color: "#94A3B8", cursor: "pointer", padding: "0.2rem" }}
                >
                  <X size={20} />
                </button>
              </div>

              {pwdError && <div className="alert-error" style={{ marginBottom: "1rem", fontSize: "0.82rem" }}>{pwdError}</div>}
              {pwdMsg && (
                <div style={{ background: "#F0FDF4", border: "1px solid #BBF7D0", color: "#15803D", padding: "0.75rem", borderRadius: "0.55rem", fontSize: "0.82rem", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                  <CheckCircle2 size={16} />
                  <span>{pwdMsg}</span>
                </div>
              )}

              <form onSubmit={handleCambiarPassword}>
                <div className="form-group" style={{ marginBottom: "0.85rem" }}>
                  <label style={{ fontSize: "0.8rem", fontWeight: "700" }}>{t("pwd_current_label")}</label>
                  <div style={{ position: "relative" }}>
                    <Lock size={16} color="#94A3B8" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }} />
                    <input
                      type="password"
                      className="input-field"
                      style={{ paddingLeft: "2.35rem", fontSize: "0.85rem" }}
                      placeholder={t("pwd_current_placeholder")}
                      value={pwdActual}
                      onChange={(e) => setPwdActual(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: "0.85rem" }}>
                  <label style={{ fontSize: "0.8rem", fontWeight: "700" }}>{t("pwd_new_label")}</label>
                  <div style={{ position: "relative" }}>
                    <Lock size={16} color="#94A3B8" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }} />
                    <input
                      type="password"
                      className="input-field"
                      style={{ paddingLeft: "2.35rem", fontSize: "0.85rem" }}
                      placeholder={t("pwd_new_placeholder")}
                      value={pwdNueva}
                      onChange={(e) => setPwdNueva(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: "1.25rem" }}>
                  <label style={{ fontSize: "0.8rem", fontWeight: "700" }}>{t("pwd_confirm_label")}</label>
                  <div style={{ position: "relative" }}>
                    <Lock size={16} color="#94A3B8" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }} />
                    <input
                      type="password"
                      className="input-field"
                      style={{ paddingLeft: "2.35rem", fontSize: "0.85rem" }}
                      placeholder={t("pwd_confirm_placeholder")}
                      value={pwdConfirmar}
                      onChange={(e) => setPwdConfirmar(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button
                    type="submit"
                    className="btn-primary"
                    style={{ margin: 0, padding: "0.65rem 1rem", fontSize: "0.85rem" }}
                    disabled={pwdCambiando}
                  >
                    {pwdCambiando ? t("pwd_btn_saving") : t("pwd_btn_save")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMostrarCambiarPassword(false)}
                    style={{ background: "#F1F5F9", border: "1px solid #CBD5E1", borderRadius: "0.6rem", padding: "0.65rem 1rem", fontSize: "0.85rem", cursor: "pointer", fontWeight: "600" }}
                  >
                    {t("pwd_btn_cancel")}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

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
                    <span className="kpi-title">{t("kpi_active_consignas")}</span>
                    <span className="kpi-value">{consignas.length}</span>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-icon-wrapper" style={{ background: "#F0FDF4", color: "#16A34A" }}>
                    <CheckCircle size={24} />
                  </div>
                  <div className="kpi-content">
                    <span className="kpi-title">{t("kpi_submitted_essays")}</span>
                    <span className="kpi-value">0</span>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-icon-wrapper" style={{ background: "#FEF3C7", color: "#D97706" }}>
                    <Award size={24} />
                  </div>
                  <div className="kpi-content">
                    <span className="kpi-title">{t("kpi_target_level")}</span>
                    <span className="kpi-value">B2</span>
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
                    {t("student_welcome")}, {user?.nombre || "Estudiante"}!
                  </h2>
                  <p style={{ opacity: 0.9, fontSize: "0.9rem", maxWidth: "600px" }}>
                    {t("student_welcome_desc")}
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
                    <span>{t("btn_view_my_consignas")}</span>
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
                        {t("assigned_topics_title")}
                      </h3>
                      <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                        {t("assigned_topics_desc")}
                      </p>
                    </div>
                    <span className="chip-btn" style={{ fontSize: "0.75rem", padding: "0.25rem 0.6rem" }}>
                      {consignas.length} {t("available_badge")}
                    </span>
                  </div>

                  {loading ? (
                    <p style={{ color: "var(--text-muted)", textAlign: "center", padding: "2rem" }}>{t("loading_consignas")}</p>
                  ) : consignas.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "2.5rem 1rem", color: "var(--text-muted)" }}>
                      <BookOpen size={36} color="#94A3B8" style={{ margin: "0 auto 0.75rem auto" }} />
                      <p style={{ fontWeight: "600", fontSize: "0.95rem" }}>{t("no_consignas_title")}</p>
                      <p style={{ fontSize: "0.82rem", marginTop: "0.25rem" }}>{t("no_consignas_desc")}</p>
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
                              {t("level_badge")} {c.nivel_mcer || "B2"}
                            </span>
                            <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                              📏 {c.palabras_minimas} - {c.palabras_maximas} {t("words_range")}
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
                              👥 {c.grupo_nombre || t("my_b2_course")}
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
                              <span>{t("btn_write")}</span>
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
                      {t("rubric_title")}
                    </h3>
                    <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                      {t("rubric_desc")}
                    </p>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                    <div style={{ padding: "0.9rem 1rem", background: "#F8FAFC", borderRadius: "0.65rem", border: "1px solid #E2E8F0" }}>
                      <h4 style={{ fontSize: "0.88rem", fontWeight: "700", color: "var(--vino-primary)", marginBottom: "0.25rem" }}>
                        {t("criterion_1_title")}
                      </h4>
                      <p style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                        {t("criterion_1_desc")}
                      </p>
                    </div>

                    <div style={{ padding: "0.9rem 1rem", background: "#F8FAFC", borderRadius: "0.65rem", border: "1px solid #E2E8F0" }}>
                      <h4 style={{ fontSize: "0.88rem", fontWeight: "700", color: "var(--vino-primary)", marginBottom: "0.25rem" }}>
                        {t("criterion_2_title")}
                      </h4>
                      <p style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                        {t("criterion_2_desc")}
                      </p>
                    </div>

                    <div style={{ padding: "0.9rem 1rem", background: "#F8FAFC", borderRadius: "0.65rem", border: "1px solid #E2E8F0" }}>
                      <h4 style={{ fontSize: "0.88rem", fontWeight: "700", color: "var(--vino-primary)", marginBottom: "0.25rem" }}>
                        {t("criterion_3_title")}
                      </h4>
                      <p style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                        {t("criterion_3_desc")}
                      </p>
                    </div>

                    <div style={{ padding: "0.9rem 1rem", background: "#F8FAFC", borderRadius: "0.65rem", border: "1px solid #E2E8F0" }}>
                      <h4 style={{ fontSize: "0.88rem", fontWeight: "700", color: "var(--vino-primary)", marginBottom: "0.25rem" }}>
                        {t("criterion_4_title")}
                      </h4>
                      <p style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                        {t("criterion_4_desc")}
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
                  {t("catalogue_consignas_title")}
                </h3>
                <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                  {t("catalogue_consignas_desc")}
                </p>
              </div>

              {loading ? (
                <p style={{ color: "var(--text-muted)", textAlign: "center", padding: "2rem" }}>{t("loading_consignas")}</p>
              ) : consignas.length === 0 ? (
                <p style={{ color: "var(--text-muted)", textAlign: "center", padding: "2rem" }}>{t("no_consignas_title")}</p>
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
                            {t("level_badge")} {c.nivel_mcer || "B2"}
                          </span>
                          <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                            📏 {c.palabras_minimas}-{c.palabras_maximas} {t("words_range")}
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
                        {t("btn_start_writing")}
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
                  {t("task_instructions_title")}
                </h3>

                {consignaSeleccionada ? (
                  <div>
                    <div style={{ marginBottom: "1rem" }}>
                      <span className="badge" style={{ margin: 0, marginBottom: "0.5rem" }}>{t("level_badge")} {consignaSeleccionada.nivel_mcer || "B2"}</span>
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
                      <div><strong>{t("course_label")}</strong> {consignaSeleccionada.grupo_nombre || t("my_b2_course")}</div>
                      <div><strong>{t("limit_label")}</strong> {minPalabras} {t("words_to")} {maxPalabras} {t("words_range")}</div>
                    </div>
                  </div>
                ) : (
                  <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>{t("select_consigna_msg")}</p>
                )}
              </section>

              {/* Editor de Texto del Ensayo */}
              <section className="dashboard-content">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                  <div>
                    <h3 style={{ color: "var(--vino-primary)", fontSize: "1.2rem", fontWeight: "700" }}>
                      {t("writing_area_title")}
                    </h3>
                    <p style={{ color: "var(--text-muted)", fontSize: "0.82rem" }}>
                      {t("writing_area_desc")}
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
                    {t("words_counter_label")} {numPalabras} / {minPalabras}-{maxPalabras}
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
                    {dentroDelRango ? t("valid_length_msg") : `${t("invalid_length_msg")} ${minPalabras} y ${maxPalabras} ${t("words_required")}`}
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
                    <span>{t("btn_submit_eval")}</span>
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
                  {t("history_title")}
                </h3>
                <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                  {t("history_desc")}
                </p>
              </div>

              <div style={{ textAlign: "center", padding: "3rem 1rem", color: "var(--text-muted)" }}>
                <History size={40} color="#94A3B8" style={{ margin: "0 auto 0.75rem auto" }} />
                <p style={{ fontWeight: "600", fontSize: "1rem" }}>{t("no_history_title")}</p>
                <p style={{ fontSize: "0.85rem", marginTop: "0.25rem" }}>
                  {t("no_history_desc")}
                </p>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
