import { useState, useEffect, useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import { LanguageContext } from "../context/LanguageContext";
import Sidebar from "../components/Sidebar";
import LanguageToggle from "../components/LanguageToggle";
import api from "../services/api";
import ResultadoEvaluacionView from "../components/ResultadoEvaluacionView";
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
  Menu,
  Eye,
  AlertTriangle,
  UploadCloud,
  FileUp,
  RefreshCw
} from "lucide-react";

export default function EstudiantePage() {
  const { user, actualizarTokens } = useContext(AuthContext);
  const { t } = useContext(LanguageContext);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // State: Datos de la BD
  const [consignas, setConsignas] = useState([]);
  const [grupos, setGrupos] = useState([]);
  const [misEnsayos, setMisEnsayos] = useState([]);
  const [loading, setLoading] = useState(true);

  // State para redactor
  const [consignaSeleccionada, setConsignaSeleccionada] = useState(null);
  const [textoEnsayo, setTextoEnsayo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState("");
  const [envioExitoso, setEnvioExitoso] = useState(null);

  // State para guardado automático silencioso (cada 30s) y telemetría
  const [guardandoBorrador, setGuardandoBorrador] = useState(false);
  const [ultimoGuardado, setUltimoGuardado] = useState(null);
  const [tiempoRedaccion, setTiempoRedaccion] = useState(0);
  const [intentosPegado, setIntentosPegado] = useState(0);

  // Soporte de carga rápida de PDF para pruebas
  const [archivoPDF, setArchivoPDF] = useState(null);
  const [extrayendoPDF, setExtrayendoPDF] = useState(false);
  const metodoEntrega = archivoPDF ? "PDF" : "TEXTO";

  // State: Modal ver detalle de ensayo en historial y selector de versión por prompt
  const [ensayoDetalleModal, setEnsayoDetalleModal] = useState(null);
  const [versionSeleccionadaPorPrompt, setVersionSeleccionadaPorPrompt] = useState({});

  // State: Modal Cambiar Contraseña
  const [mostrarCambiarPassword, setMostrarCambiarPassword] = useState(Boolean(user?.debe_cambiar_password));
  const cambioPasswordObligatorio = Boolean(user?.debe_cambiar_password);
  const [pwdActual, setPwdActual] = useState("");
  const [pwdNueva, setPwdNueva] = useState("");
  const [pwdConfirmar, setPwdConfirmar] = useState("");
  const [pwdCambiando, setPwdCambiando] = useState(false);
  const [pwdMsg, setPwdMsg] = useState("");
  const [pwdError, setPwdError] = useState("");

  // State: Consentimiento Informado (orden: login -> cambio obligatorio password -> consentimiento -> editor)
  const [consentimientoCargado, setConsentimientoCargado] = useState(false);
  const [consentimientoVigente, setConsentimientoVigente] = useState(false);
  const [consentimientoData, setConsentimientoData] = useState(null);
  const [mostrarModalConsentimiento, setMostrarModalConsentimiento] = useState(false);
  const [checkLecturaConsentimiento, setCheckLecturaConsentimiento] = useState(false);
  const [procesandoConsentimiento, setProcesandoConsentimiento] = useState(false);
  const [errorConsentimiento, setErrorConsentimiento] = useState("");

  useEffect(() => {
    if (user?.debe_cambiar_password) {
      setMostrarCambiarPassword(true);
    }
  }, [user?.debe_cambiar_password]);

  useEffect(() => {
    cargarDatosEstudiante();
  }, []);

  // Polling automático cuando hay ensayos en cola o procesándose
  useEffect(() => {
    const hayEnProceso = misEnsayos.some(
      (e) => e.estado === "EN_COLA" || e.estado === "PROCESANDO"
    );
    if (!hayEnProceso) return;

    const interval = setInterval(async () => {
      try {
        const res = await api.get("ensayos/mis-entregas/").catch(() => api.get("ensayos/"));
        if (res.data) {
          setMisEnsayos(res.data);
          // Si el modal está abierto, sincronizarlo en tiempo real
          setEnsayoDetalleModal((current) => {
            if (!current) return null;
            const updated = res.data.find((e) => e.id === current.id);
            return updated || current;
          });
        }
      } catch (err) {
        console.error("Error al sincronizar estado de ensayos:", err);
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [misEnsayos]);

  async function cargarDatosEstudiante() {
    setLoading(true);
    try {
      const [resConsignas, resGrupos, resEnsayos, resConsent] = await Promise.all([
        api.get("consignas/").catch(() => ({ data: [] })),
        api.get("grupos/").catch(() => ({ data: [] })),
        api.get("ensayos/mis-entregas/").catch(() => api.get("ensayos/").catch(() => ({ data: [] }))),
        api.get("ensayos/consentimiento/").catch(() => ({ data: null })),
      ]);
      const listaConsignas = resConsignas.data || [];
      setConsignas(listaConsignas);
      setGrupos(resGrupos.data || []);
      setMisEnsayos(resEnsayos.data || []);

      if (resConsent.data) {
        setConsentimientoData(resConsent.data);
        const esVigente = Boolean(resConsent.data.consentimiento_vigente);
        setConsentimientoVigente(esVigente);
        setCheckLecturaConsentimiento(esVigente);
      }
      setConsentimientoCargado(true);

      if (listaConsignas.length > 0) {
        setConsignaSeleccionada(listaConsignas[0]);
      }
    } catch (err) {
      console.error("Error al cargar datos del estudiante:", err);
      setConsentimientoCargado(true);
    } finally {
      setLoading(false);
    }
  }

  async function handleAceptarConsentimiento() {
    setErrorConsentimiento("");
    setProcesandoConsentimiento(true);
    try {
      const res = await api.post("ensayos/consentimiento/", {
        accion: "aceptar",
        aceptado: true,
      });
      setConsentimientoData(res.data);
      setConsentimientoVigente(true);
      setMostrarModalConsentimiento(false);
      setErrorEnvio("");
    } catch (err) {
      setErrorConsentimiento(
        err.response?.data?.detail || "No se pudo registrar el consentimiento informado."
      );
    } finally {
      setProcesandoConsentimiento(false);
    }
  }

  async function handleRetirarConsentimiento() {
    setErrorConsentimiento("");
    setProcesandoConsentimiento(true);
    try {
      const res = await api.post("ensayos/consentimiento/", {
        accion: "retirar",
        aceptado: false,
      });
      setConsentimientoData(res.data);
      setConsentimientoVigente(false);
      setCheckLecturaConsentimiento(false);
      setMostrarModalConsentimiento(true);
    } catch (err) {
      setErrorConsentimiento(
        err.response?.data?.detail || "No se pudo retirar el consentimiento informado."
      );
    } finally {
      setProcesandoConsentimiento(false);
    }
  }

  function contarPalabras(texto) {
    if (!texto || !texto.trim()) return 0;
    return texto.trim().split(/\s+/).length;
  }

  const numPalabras = contarPalabras(textoEnsayo);
  const minPalabras = consignaSeleccionada?.palabras_minimas || 150;
  const maxPalabras = consignaSeleccionada?.palabras_maximas || 200;
  const esMenorQueMinimo = numPalabras < minPalabras;
  const esMayorQueMaximo = numPalabras > maxPalabras;
  const dentroDelRango = !esMenorQueMinimo && !esMayorQueMaximo;

  function handleIniciarRedaccion(consigna) {
    setConsignaSeleccionada(consigna);
    setErrorEnvio("");
    setActiveTab("redaccion");
  }

  // Recuperar borrador existente al seleccionar o cambiar consigna
  useEffect(() => {
    if (!consignaSeleccionada?.id) return;
    async function recuperarBorrador() {
      try {
        const res = await api.get(`ensayos/obtener-borrador/?consigna_id=${consignaSeleccionada.id}`);
        if (res.data?.existe && res.data?.texto) {
          setTextoEnsayo(res.data.texto);
          if (res.data.tiempo_redaccion_segundos) {
            setTiempoRedaccion(res.data.tiempo_redaccion_segundos);
          }
          if (res.data.intentos_pegado) {
            setIntentosPegado(res.data.intentos_pegado);
          }
          if (res.data.ultimo_guardado_borrador) {
            setUltimoGuardado(new Date(res.data.ultimo_guardado_borrador).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
          }
        }
      } catch (err) {
        console.warn("No se pudo consultar borrador:", err);
      }
    }
    recuperarBorrador();
  }, [consignaSeleccionada]);

  // Cronómetro de tiempo de redacción en pantalla
  useEffect(() => {
    if (activeTab !== "redaccion") return;
    const timer = setInterval(() => {
      setTiempoRedaccion((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [activeTab]);

  // Auto-guardado silencioso cada 30 segundos en segundo plano (NUNCA pasa a EN_COLA)
  useEffect(() => {
    if (
      activeTab !== "redaccion" ||
      !consignaSeleccionada?.id ||
      cambioPasswordObligatorio ||
      !consentimientoVigente
    ) {
      return;
    }

    const intervalId = setInterval(async () => {
      if (textoEnsayo && textoEnsayo.trim().length > 0) {
        try {
          setGuardandoBorrador(true);
          const res = await api.post("ensayos/guardar-borrador/", {
            consigna_id: consignaSeleccionada.id,
            texto: textoEnsayo,
            tipo_test: "PRACTICA",
            tiempo_redaccion_segundos: tiempoRedaccion,
            intentos_pegado: intentosPegado,
          });
          if (res.data?.ultimo_guardado_borrador) {
            setUltimoGuardado(new Date(res.data.ultimo_guardado_borrador).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit', second: '2-digit'
            }));
          }
        } catch (err) {
          console.warn("Autoguardado silencioso de borrador en segundo plano:", err);
        } finally {
          setGuardandoBorrador(false);
        }
      }
    }, 30000);

    return () => clearInterval(intervalId);
  }, [activeTab, consignaSeleccionada, textoEnsayo, tiempoRedaccion, intentosPegado]);

  function handlePasteBlock(e) {
    const tipo = consignaSeleccionada?.tipo_test || "PRACTICA";
    if (tipo === "PRE_TEST" || tipo === "POST_TEST") {
      e.preventDefault();
      setIntentosPegado((prev) => prev + 1);
      setErrorEnvio("El pegado de texto externo no está permitido para esta prueba formal (Pre/Post Test). Por favor escribe tus ideas directamente en inglés.");
    }
  }

  async function handleArchivoPDFChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setErrorEnvio("El archivo seleccionado debe ser un documento PDF (.pdf)");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setErrorEnvio("El archivo PDF supera el tamaño máximo permitido de 10 MB.");
      return;
    }

    setArchivoPDF(file);
    setErrorEnvio("");
    setExtrayendoPDF(true);

    try {
      const formData = new FormData();
      formData.append("archivo_pdf", file);
      if (consignaSeleccionada?.id) {
        formData.append("consigna_id", consignaSeleccionada.id);
      }

      const res = await api.post("ensayos/extraer-pdf/", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const data = res.data;
      if (data.texto_extraido) {
        setTextoEnsayo(data.texto_extraido);
      }
    } catch (err) {
      console.error("Error al extraer texto del PDF:", err);
      const msg =
        err.response?.data?.archivo_pdf ||
        err.response?.data?.texto ||
        err.response?.data?.detail ||
        "No se pudo extraer texto del documento PDF.";
      setErrorEnvio(Array.isArray(msg) ? msg[0] : String(msg));
    } finally {
      setExtrayendoPDF(false);
    }
  }

  async function handleEnviarEnsayo(e) {
    if (e) e.preventDefault();
    if (cambioPasswordObligatorio) {
      setMostrarCambiarPassword(true);
      return;
    }
    if (!consentimientoVigente) {
      setMostrarModalConsentimiento(true);
      setErrorEnvio("Se requiere aceptar el Consentimiento Informado vigente antes de enviar ensayos.");
      return;
    }
    if (!consignaSeleccionada) {
      setErrorEnvio(t("select_consigna_msg"));
      return;
    }

    if (numPalabras < minPalabras) {
      setErrorEnvio(
        t("words_missing_for_min")
          .replace("{count}", String(minPalabras - numPalabras))
          .replace("{min}", String(minPalabras))
      );
      return;
    }

    setEnviando(true);
    setErrorEnvio("");
    try {
      let res;
      if (archivoPDF) {
        const formData = new FormData();
        formData.append("consigna", consignaSeleccionada.id);
        formData.append("archivo_pdf", archivoPDF);
        formData.append("texto", textoEnsayo.trim());
        formData.append("fuente", "PDF");
        formData.append("tipo_test", "PRACTICA");
        formData.append("tiempo_redaccion_segundos", tiempoRedaccion);
        formData.append("intentos_pegado", intentosPegado);

        res = await api.post("ensayos/", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      } else {
        const payload = {
          consigna: consignaSeleccionada.id,
          texto: textoEnsayo.trim(),
          fuente: "TEXTO_DIRECTO",
          tipo_test: "PRACTICA",
          tiempo_redaccion_segundos: tiempoRedaccion,
          intentos_pegado: intentosPegado,
        };
        res = await api.post("ensayos/", payload);
      }

      const nuevoEnsayo = res.data;

      // Actualizar listado local de entregas y mostrar confirmación visual
      setMisEnsayos((prev) => [nuevoEnsayo, ...prev]);
      setEnvioExitoso(nuevoEnsayo);
      setTextoEnsayo("");
      setArchivoPDF(null);
      setTiempoRedaccion(0);
      setIntentosPegado(0);
      setUltimoGuardado(null);
    } catch (err) {
      console.error("Error al enviar ensayo:", err);
      const msg =
        err.response?.data?.consentimiento ||
        err.response?.data?.detail ||
        err.response?.data?.tipo_test ||
        err.response?.data?.fuente ||
        (Array.isArray(err.response?.data?.texto) ? err.response?.data?.texto[0] : null) ||
        t("essay_submission_failed");
      setErrorEnvio(Array.isArray(msg) ? msg[0] : String(msg));
    } finally {
      setEnviando(false);
    }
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
      if (res.data?.access && actualizarTokens) {
        actualizarTokens(res.data.access, res.data.refresh);
      }
      setPwdMsg(res.data.detail || "¡Contraseña actualizada exitosamente!");
      setTimeout(() => {
        setMostrarCambiarPassword(false);
        setPwdActual("");
        setPwdNueva("");
        setPwdConfirmar("");
        setPwdMsg("");
      }, 1500);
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
                setErrorConsentimiento("");
                setMostrarModalConsentimiento(true);
              }}
              style={{
                background: consentimientoVigente ? "#F0FDF4" : "#FEF2F2",
                border: `1.5px solid ${consentimientoVigente ? "#BBF7D0" : "#FECACA"}`,
                color: consentimientoVigente ? "#15803D" : "#DC2626",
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
              title="Ver o gestionar Consentimiento Informado"
            >
              <ShieldCheck size={15} />
              <span>{consentimientoVigente ? "Consentimiento Vigente" : "Consentimiento Pendiente"}</span>
            </button>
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
        {(mostrarCambiarPassword || cambioPasswordObligatorio) && (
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
                      {cambioPasswordObligatorio ? "Cambio Obligatorio de Contraseña" : t("pwd_modal_title")}
                    </h3>
                    <p style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                      {cambioPasswordObligatorio
                        ? "Por seguridad, debes elegir una contraseña nueva personal antes de redactar o enviar ensayos."
                        : t("pwd_modal_desc")}
                    </p>
                  </div>
                </div>
                {!cambioPasswordObligatorio && (
                  <button
                    onClick={() => setMostrarCambiarPassword(false)}
                    style={{ background: "none", border: "none", color: "#94A3B8", cursor: "pointer", padding: "0.2rem" }}
                  >
                    <X size={20} />
                  </button>
                )}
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
                    style={{ margin: 0, padding: "0.65rem 1rem", fontSize: "0.85rem", width: cambioPasswordObligatorio ? "100%" : "auto" }}
                    disabled={pwdCambiando}
                  >
                    {pwdCambiando ? t("pwd_btn_saving") : t("pwd_btn_save")}
                  </button>
                  {!cambioPasswordObligatorio && (
                    <button
                      type="button"
                      onClick={() => setMostrarCambiarPassword(false)}
                      style={{ background: "#F1F5F9", border: "1px solid #CBD5E1", borderRadius: "0.6rem", padding: "0.65rem 1rem", fontSize: "0.85rem", cursor: "pointer", fontWeight: "600" }}
                    >
                      {t("pwd_btn_cancel")}
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Flotante: Consentimiento Informado (aparece después del cambio obligatorio de contraseña y NO puede cerrarse sin aceptar) */}
        {!cambioPasswordObligatorio && consentimientoCargado && (!consentimientoVigente || mostrarModalConsentimiento) && (
          <div style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            background: "rgba(15, 23, 42, 0.72)",
            backdropFilter: "blur(5px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9998,
            padding: "1rem"
          }}>
            <div style={{
              background: "#FFFFFF",
              borderRadius: "1rem",
              width: "100%",
              maxWidth: "680px",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: "2rem",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.3)",
              position: "relative"
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                  <div style={{ width: "44px", height: "44px", borderRadius: "0.75rem", background: "var(--vino-subtle)", color: "var(--vino-primary)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <ShieldCheck size={24} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: "1.15rem", fontWeight: "800", color: "var(--text-main)", lineHeight: "1.3" }}>
                      {consentimientoData?.documento?.titulo || "Consentimiento Informado — Estudio Piloto CETI B2"}
                    </h3>
                    <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "600" }}>
                      Versión: {consentimientoData?.documento?.version_documento || "v1.0-2026"}
                      {consentimientoData?.fecha_firma && (
                        <> • Firmado: {new Date(consentimientoData.fecha_firma).toLocaleString()}</>
                      )}
                    </span>
                  </div>
                </div>
                {consentimientoVigente && (
                  <button
                    onClick={() => setMostrarModalConsentimiento(false)}
                    style={{ background: "none", border: "none", color: "#94A3B8", cursor: "pointer", padding: "0.2rem" }}
                    title="Cerrar"
                  >
                    <X size={20} />
                  </button>
                )}
              </div>

              <p style={{ fontSize: "0.86rem", color: "#334155", marginBottom: "1rem", lineHeight: "1.55" }}>
                {consentimientoData?.documento?.introduccion}
              </p>

              <div style={{
                background: "#F8FAFC",
                border: "1px solid #E2E8F0",
                borderRadius: "0.75rem",
                padding: "1.15rem",
                marginBottom: "1.15rem",
                display: "flex",
                flexDirection: "column",
                gap: "0.9rem"
              }}>
                {(consentimientoData?.documento?.secciones || []).map((sec, idx) => (
                  <div key={idx}>
                    <h4 style={{ fontSize: "0.88rem", fontWeight: "800", color: "var(--navy-accent)", marginBottom: "0.25rem" }}>
                      {sec.titulo}
                    </h4>
                    <p style={{ fontSize: "0.83rem", color: "#475569", lineHeight: "1.55", margin: 0 }}>
                      {sec.contenido}
                    </p>
                  </div>
                ))}
              </div>

              {errorConsentimiento && (
                <div className="alert-error" style={{ marginBottom: "1rem", fontSize: "0.82rem" }}>
                  {errorConsentimiento}
                </div>
              )}

              {!consentimientoVigente ? (
                <div>
                  <label style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "0.65rem",
                    background: "#FFFBEB",
                    border: "1px solid #FDE68A",
                    borderRadius: "0.65rem",
                    padding: "0.85rem 1rem",
                    marginBottom: "1.15rem",
                    cursor: "pointer",
                    fontSize: "0.84rem",
                    color: "#92400E",
                    fontWeight: "600",
                    lineHeight: "1.45"
                  }}>
                    <input
                      type="checkbox"
                      checked={checkLecturaConsentimiento}
                      onChange={(e) => setCheckLecturaConsentimiento(e.target.checked)}
                      style={{ marginTop: "0.2rem", width: "16px", height: "16px", cursor: "pointer" }}
                    />
                    <span>
                      {consentimientoData?.documento?.declaracion_aceptacion ||
                        "He leído y comprendido la información anterior y acepto voluntariamente participar y utilizar el sistema bajo las condiciones descritas."}
                    </span>
                  </label>

                  <button
                    type="button"
                    onClick={handleAceptarConsentimiento}
                    disabled={!checkLecturaConsentimiento || procesandoConsentimiento}
                    className="btn-primary"
                    style={{
                      width: "100%",
                      margin: 0,
                      padding: "0.75rem 1.25rem",
                      fontSize: "0.9rem",
                      fontWeight: "700",
                      opacity: (!checkLecturaConsentimiento || procesandoConsentimiento) ? 0.6 : 1,
                      cursor: (!checkLecturaConsentimiento || procesandoConsentimiento) ? "not-allowed" : "pointer"
                    }}
                  >
                    {procesandoConsentimiento
                      ? "Registrando aceptación..."
                      : "Acepto el Consentimiento Informado y deseo continuar"}
                  </button>
                </div>
              ) : (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={handleRetirarConsentimiento}
                    disabled={procesandoConsentimiento}
                    style={{
                      background: "#FEF2F2",
                      border: "1px solid #FECACA",
                      color: "#DC2626",
                      padding: "0.6rem 1rem",
                      borderRadius: "0.6rem",
                      fontSize: "0.82rem",
                      fontWeight: "700",
                      cursor: "pointer"
                    }}
                  >
                    {procesandoConsentimiento ? "Procesando..." : "Retirar mi consentimiento"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMostrarModalConsentimiento(false)}
                    className="btn-primary"
                    style={{ margin: 0, padding: "0.6rem 1.25rem", fontSize: "0.84rem" }}
                  >
                    Cerrar
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Modal Flotante: Confirmación de Envío Exitoso */}
        {envioExitoso && (
          <div style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            background: "rgba(15, 23, 42, 0.65)",
            backdropFilter: "blur(5px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: "1rem"
          }}>
            <div style={{
              background: "#FFFFFF",
              borderRadius: "1.1rem",
              width: "100%",
              maxWidth: "520px",
              padding: "2.25rem",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
              textAlign: "center"
            }}>
              <div style={{
                width: "64px",
                height: "64px",
                borderRadius: "50%",
                background: "#DCFCE7",
                color: "#16A34A",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 1.25rem auto"
              }}>
                <CheckCircle2 size={36} />
              </div>

              <h3 style={{ fontSize: "1.35rem", fontWeight: "800", color: "var(--text-main)", marginBottom: "0.5rem" }}>
                {t("essay_submitted_success")}
              </h3>

              <p style={{ fontSize: "0.9rem", color: "var(--text-muted)", marginBottom: "1.5rem", lineHeight: "1.5" }}>
                {t("essay_submitted_success_desc")}
              </p>

              <div style={{
                background: "#F8FAFC",
                border: "1px solid #E2E8F0",
                borderRadius: "0.75rem",
                padding: "1.1rem",
                textAlign: "left",
                marginBottom: "1.75rem",
                display: "flex",
                flexDirection: "column",
                gap: "0.45rem",
                fontSize: "0.85rem"
              }}>
                <div>
                  <strong style={{ color: "var(--text-main)" }}>{t("submitted_topic_label")}</strong>{" "}
                  <span>{envioExitoso.consigna_titulo || consignaSeleccionada?.titulo}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
                  <div>
                    <strong style={{ color: "var(--text-main)" }}>{t("submitted_words_count")}</strong>{" "}
                    <span style={{ fontWeight: "700", color: "var(--vino-primary)" }}>{envioExitoso.total_palabras} {t("words_label")}</span>
                  </div>
                  <div>
                    <strong style={{ color: "var(--text-main)" }}>{t("submitted_type_label")}</strong>{" "}
                    <span
                      className="badge"
                      style={{
                        margin: 0,
                        padding: "0.2rem 0.6rem",
                        fontSize: "0.75rem",
                        background: (envioExitoso.fuente === "PDF" || metodoEntrega === "PDF") ? "#EFF6FF" : "var(--vino-subtle)",
                        color: (envioExitoso.fuente === "PDF" || metodoEntrega === "PDF") ? "#1D4ED8" : "var(--vino-primary)",
                        border: `1px solid ${(envioExitoso.fuente === "PDF" || metodoEntrega === "PDF") ? "#BFDBFE" : "#FBCFE8"}`
                      }}
                    >
                      {(envioExitoso.fuente === "PDF" || metodoEntrega === "PDF") ? `📄 ${t("pdf_badge")}` : `✍️ ${t("direct_text_badge")}`}
                    </span>
                  </div>
                </div>
                <div>
                  <strong style={{ color: "var(--text-main)" }}>{t("table_test_type")}:</strong>{" "}
                  <span style={{ color: "#475569", fontWeight: "600" }}>{t("test_practice_badge")}</span>
                </div>
              </div>

              <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center" }}>
                <button
                  onClick={() => {
                    setEnvioExitoso(null);
                    setActiveTab("historial");
                  }}
                  className="btn-primary"
                  style={{
                    margin: 0,
                    padding: "0.75rem 1.4rem",
                    fontSize: "0.88rem",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.45rem"
                  }}
                >
                  <History size={16} />
                  <span>{t("btn_view_in_history")}</span>
                </button>

                <button
                  onClick={() => setEnvioExitoso(null)}
                  style={{
                    background: "#F1F5F9",
                    border: "1px solid #CBD5E1",
                    color: "var(--text-main)",
                    borderRadius: "0.65rem",
                    padding: "0.75rem 1.25rem",
                    fontSize: "0.88rem",
                    cursor: "pointer",
                    fontWeight: "600"
                  }}
                >
                  {t("btn_write_another")}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Vista Completa: Evaluación v3 CETI (Página 1: Resultados + Página 2: Anotaciones) */}
        {ensayoDetalleModal && (
          <div
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              background: "#FBF9F9",
              zIndex: 9999,
              overflowY: "auto",
            }}
          >
            <ResultadoEvaluacionView
              ensayo={ensayoDetalleModal}
              onClose={() => setEnsayoDetalleModal(null)}
            />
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
                    <span className="kpi-value">{misEnsayos.length}</span>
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
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                  <h3 style={{ color: "var(--navy-accent)", fontSize: "1.1rem", fontWeight: "700" }}>
                    {t("task_instructions_title")}
                  </h3>
                  {consignas.length > 1 && (
                    <select
                      value={consignaSeleccionada?.id || ""}
                      onChange={(e) => {
                        const encontrada = consignas.find((c) => c.id === e.target.value);
                        if (encontrada) setConsignaSeleccionada(encontrada);
                      }}
                      style={{
                        fontSize: "0.75rem",
                        padding: "0.25rem 0.5rem",
                        borderRadius: "0.4rem",
                        border: "1px solid #CBD5E1",
                        background: "#FFFFFF",
                        color: "var(--text-main)",
                        maxWidth: "130px"
                      }}
                    >
                      {consignas.map((c) => (
                        <option key={c.id} value={c.id}>{c.titulo}</option>
                      ))}
                    </select>
                  )}
                </div>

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

                    <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", display: "flex", flexDirection: "column", gap: "0.45rem", background: "#FFFFFF", border: "1px solid #F1F5F9", borderRadius: "0.5rem", padding: "0.85rem" }}>
                      <div><strong>{t("course_label")}</strong> {consignaSeleccionada.grupo_nombre || t("my_b2_course")}</div>
                      <div><strong>{t("limit_label")}</strong> {minPalabras} {t("words_to")} {maxPalabras} {t("words_range")}</div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.35rem", marginTop: "0.25rem" }}>
                        <strong>{t("submitted_type_label")}</strong>
                        <span style={{ fontSize: "0.75rem", fontWeight: "700", color: "var(--vino-primary)", background: "var(--vino-subtle)", padding: "0.15rem 0.45rem", borderRadius: "0.35rem" }}>
                          {metodoEntrega === "PDF" ? "📄 Documento PDF" : `✍️ ${t("direct_text_badge")}`}
                        </span>
                      </div>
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

                  {/* Contador de Palabras en Tiempo Real */}
                  <div
                    style={{
                      background: esMenorQueMinimo ? "#FEF2F2" : esMayorQueMaximo ? "#FFFBEB" : "#F0FDF4",
                      border: `1px solid ${esMenorQueMinimo ? "#FECACA" : esMayorQueMaximo ? "#FDE68A" : "#BBF7D0"}`,
                      color: esMenorQueMinimo ? "#DC2626" : esMayorQueMaximo ? "#B45309" : "#15803D",
                      padding: "0.45rem 0.9rem",
                      borderRadius: "0.6rem",
                      fontSize: "0.85rem",
                      fontWeight: "700",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.4rem",
                      transition: "all 0.2s ease"
                    }}
                  >
                    {esMenorQueMinimo && <AlertCircle size={15} />}
                    {esMayorQueMaximo && <AlertTriangle size={15} />}
                    {dentroDelRango && <CheckCircle2 size={15} />}
                    <span>{t("words_counter_label")} {numPalabras} / {minPalabras}-{maxPalabras}</span>
                  </div>
                </div>

                {errorEnvio && (
                  <div className="alert-error" style={{ marginBottom: "1rem", fontSize: "0.85rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <AlertCircle size={16} />
                    <span>{errorEnvio}</span>
                  </div>
                )}

                {/* Advertencia visual si supera el máximo pero permite envío */}
                {esMayorQueMaximo && (
                  <div style={{
                    background: "#FFFBEB",
                    border: "1px solid #FDE68A",
                    color: "#92400E",
                    padding: "0.75rem 1rem",
                    borderRadius: "0.6rem",
                    fontSize: "0.82rem",
                    marginBottom: "1rem",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem"
                  }}>
                    <AlertTriangle size={16} color="#D97706" />
                    <span>
                      {t("words_over_max_warning")
                        .replace("{num}", String(numPalabras))
                        .replace("{max}", String(maxPalabras))}
                    </span>
                  </div>
                )}

                {/* Herramienta de Carga Rápida de PDF */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.85rem", flexWrap: "wrap", gap: "0.5rem" }}>
                  <label
                    htmlFor="input-rapido-pdf"
                    style={{
                      background: "#F0FDF4",
                      border: "1.5px dashed #16A34A",
                      color: "#15803D",
                      padding: "0.5rem 1rem",
                      borderRadius: "0.6rem",
                      fontSize: "0.82rem",
                      fontWeight: "700",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.45rem",
                      transition: "all 0.15s ease"
                    }}
                  >
                    <UploadCloud size={16} />
                    <span>
                      {extrayendoPDF
                        ? "Extrayendo texto del PDF digital..."
                        : archivoPDF
                          ? `📄 ${archivoPDF.name} (Cargado en el editor)`
                          : "📄 Cargar ensayo desde archivo PDF"}
                    </span>
                  </label>
                  <input
                    id="input-rapido-pdf"
                    type="file"
                    accept="application/pdf,.pdf"
                    style={{ display: "none" }}
                    onChange={handleArchivoPDFChange}
                  />
                  {archivoPDF && (
                    <button
                      type="button"
                      onClick={() => {
                        setArchivoPDF(null);
                        setTextoEnsayo("");
                      }}
                      style={{
                        background: "none",
                        border: "none",
                        color: "#DC2626",
                        fontSize: "0.78rem",
                        cursor: "pointer",
                        fontWeight: "600"
                      }}
                    >
                      ✕ Quitar PDF
                    </button>
                  )}
                </div>

                <textarea
                  className="input-field"
                  rows={14}
                  value={textoEnsayo}
                  onChange={(e) => {
                    setTextoEnsayo(e.target.value);
                    if (errorEnvio) setErrorEnvio("");
                  }}
                  onPaste={handlePasteBlock}
                  placeholder="Type your essay here in English (Introduction, Body Paragraphs, Conclusion)..."
                  style={{
                    fontFamily: "inherit",
                    fontSize: "0.95rem",
                    lineHeight: "1.65",
                    padding: "1.1rem",
                    minHeight: "340px",
                    resize: "vertical"
                  }}
                />

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "1.25rem", flexWrap: "wrap", gap: "0.75rem" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                    <span style={{ fontSize: "0.82rem", color: esMenorQueMinimo ? "#DC2626" : esMayorQueMaximo ? "#B45309" : "#16A34A", fontWeight: "600" }}>
                      {esMenorQueMinimo && (
                        t("words_missing_for_min")
                          .replace("{count}", String(minPalabras - numPalabras))
                          .replace("{min}", String(minPalabras))
                      )}
                      {dentroDelRango && (
                        t("words_optimal_msg").replace("{num}", String(numPalabras))
                      )}
                      {esMayorQueMaximo && (
                        `⚠️ ${numPalabras} palabras (${numPalabras - maxPalabras} por encima del límite sugerido)`
                      )}
                    </span>
                    <span style={{ fontSize: "0.76rem", color: "#64748B" }}>
                      {guardandoBorrador ? (
                        <span>🔄 Guardando borrador en segundo plano...</span>
                      ) : ultimoGuardado ? (
                        <span>💾 Borrador guardado automáticamente ({ultimoGuardado})</span>
                      ) : (
                        <span>🕒 Autoguardado silencioso activo cada 30 s</span>
                      )}
                    </span>
                  </div>

                  {/* ÚNICO BOTÓN VISIBLE EN LA INTERFAZ: ENVIAR ENSAYO */}
                  <button
                    onClick={handleEnviarEnsayo}
                    disabled={esMenorQueMinimo || enviando || !consentimientoVigente || cambioPasswordObligatorio}
                    className="btn-primary"
                    style={{
                      margin: 0,
                      padding: "0.75rem 1.75rem",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.55rem",
                      fontSize: "0.95rem",
                      fontWeight: "700",
                      opacity: (esMenorQueMinimo || enviando) ? 0.6 : 1,
                      cursor: (esMenorQueMinimo || enviando) ? "not-allowed" : "pointer"
                    }}
                  >
                    <Send size={17} />
                    <span>{enviando ? t("submitting_essay") : "Enviar Ensayo"}</span>
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* ===================== TAB 4: HISTORIAL ===================== */}
          {activeTab === "historial" && (
            <section className="dashboard-content">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
                <div>
                  <h3 style={{ color: "var(--navy-accent)", fontSize: "1.25rem", fontWeight: "700" }}>
                    {t("history_title")}
                  </h3>
                  <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                    {t("history_desc")}
                  </p>
                </div>
                <button
                  onClick={cargarDatosEstudiante}
                  className="chip-btn"
                  style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
                >
                  <History size={14} />
                  <span>{misEnsayos.length} {t("history_total_essays")}</span>
                </button>
              </div>

              {loading ? (
                <p style={{ color: "var(--text-muted)", textAlign: "center", padding: "2rem" }}>{t("loading_consignas")}</p>
              ) : misEnsayos.length === 0 ? (
                <div style={{ textAlign: "center", padding: "3.5rem 1rem", color: "var(--text-muted)" }}>
                  <History size={44} color="#94A3B8" style={{ margin: "0 auto 0.75rem auto" }} />
                  <p style={{ fontWeight: "600", fontSize: "1.05rem" }}>{t("no_history_title")}</p>
                  <p style={{ fontSize: "0.85rem", marginTop: "0.35rem", maxWidth: "460px", margin: "0.35rem auto 1.5rem auto" }}>
                    {t("no_history_desc")}
                  </p>
                  <button
                    onClick={() => setActiveTab("redaccion")}
                    className="btn-primary"
                    style={{ margin: "0 auto", padding: "0.65rem 1.25rem", fontSize: "0.85rem" }}
                  >
                    {t("btn_start_writing")}
                  </button>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "1.75rem" }}>
                  {(() => {
                    // Agrupar ensayos por Prompt (consigna) manteniendo el orden de aparición más reciente
                    const mapaPrompts = new Map();
                    for (const ens of misEnsayos) {
                      const key = String(ens.consigna || ens.consigna_titulo || "sin-consigna");
                      if (!mapaPrompts.has(key)) {
                        mapaPrompts.set(key, {
                          key,
                          titulo: ens.consigna_titulo || "Tema de Ensayo",
                          paralelo_nombre: ens.paralelo_nombre || "",
                          ensayos: [],
                        });
                      }
                      mapaPrompts.get(key).ensayos.push(ens);
                    }

                    const gruposPrompts = Array.from(mapaPrompts.values()).map((grupo) => {
                      // Ordenar cronológicamente (antiguo -> reciente) para numerar Versión 1, Versión 2, ..., Versión N
                      const cronologico = [...grupo.ensayos].sort(
                        (a, b) => new Date(a.fecha_entrega) - new Date(b.fecha_entrega)
                      );
                      const conVersion = cronologico.map((item, idx) => ({
                        ...item,
                        numeroVersion: idx + 1,
                        esUltimaVersion: idx === cronologico.length - 1,
                      }));
                      // Mostrar las pestañas desde la más reciente (Versión N) hacia la Versión 1
                      const versionesDesc = [...conVersion].reverse();
                      return {
                        ...grupo,
                        versiones: versionesDesc,
                      };
                    });

                    return gruposPrompts.map((grupo) => {
                      const seleccionadaId =
                        versionSeleccionadaPorPrompt[grupo.key] || grupo.versiones[0]?.id;
                      const ensayoActivo =
                        grupo.versiones.find((v) => v.id === seleccionadaId) || grupo.versiones[0];
                      const ev = ensayoActivo?.evaluacion;

                      return (
                        <div
                          key={grupo.key}
                          style={{
                            background: "#FFFFFF",
                            border: "1.5px solid var(--border-light)",
                            borderLeft: "5px solid var(--vino-primary)",
                            borderRadius: "0.95rem",
                            padding: "1.4rem 1.5rem",
                            boxShadow: "0 4px 14px rgba(15, 23, 42, 0.04)",
                          }}
                        >
                          {/* Cabecera del Prompt */}
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "flex-start",
                              flexWrap: "wrap",
                              gap: "0.75rem",
                              marginBottom: "1rem",
                              paddingBottom: "0.9rem",
                              borderBottom: "1px solid #F1F5F9",
                            }}
                          >
                            <div>
                              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.35rem" }}>
                                <span
                                  style={{
                                    background: "var(--vino-subtle)",
                                    color: "var(--vino-primary)",
                                    fontWeight: "800",
                                    fontSize: "0.73rem",
                                    padding: "0.2rem 0.65rem",
                                    borderRadius: "999px",
                                    textTransform: "uppercase",
                                    letterSpacing: "0.03em",
                                  }}
                                >
                                  Prompt / Topic
                                </span>
                                {grupo.paralelo_nombre && (
                                  <span style={{ fontSize: "0.8rem", color: "#64748B", fontWeight: "700" }}>
                                    👥 {grupo.paralelo_nombre}
                                  </span>
                                )}
                              </div>
                              <h4 style={{ fontSize: "1.18rem", fontWeight: "800", color: "var(--text-main)", margin: 0 }}>
                                {grupo.titulo}
                              </h4>
                            </div>

                            <div style={{ display: "flex", alignItems: "center", gap: "0.55rem" }}>
                              <span
                                style={{
                                  background: "#F8FAFC",
                                  border: "1px solid #CBD5E1",
                                  color: "#334155",
                                  fontWeight: "800",
                                  fontSize: "0.8rem",
                                  padding: "0.35rem 0.75rem",
                                  borderRadius: "0.55rem",
                                }}
                              >
                                <Layers size={14} style={{ display: "inline", marginRight: "0.35rem", verticalAlign: "-2px" }} />
                                {grupo.versiones.length} {grupo.versiones.length === 1 ? "Versión / Intento" : "Versiones / Intentos"}
                              </span>
                            </div>
                          </div>

                          {/* Selector de Versiones (Pills) */}
                          <div style={{ marginBottom: "1.1rem" }}>
                            <div style={{ fontSize: "0.76rem", fontWeight: "800", color: "#64748B", textTransform: "uppercase", marginBottom: "0.45rem", letterSpacing: "0.04em" }}>
                              Selecciona una versión (intento) para ver su nota individual:
                            </div>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                              {grupo.versiones.map((ver) => {
                                const activa = ver.id === ensayoActivo.id;
                                const ieTexto = ver.evaluacion ? `IE: ${ver.evaluacion.indice_error}` : "⏳ En cola";
                                return (
                                  <button
                                    key={ver.id}
                                    type="button"
                                    onClick={() =>
                                      setVersionSeleccionadaPorPrompt((prev) => ({
                                        ...prev,
                                        [grupo.key]: ver.id,
                                      }))
                                    }
                                    style={{
                                      background: activa ? "var(--vino-primary)" : "#F8FAFC",
                                      color: activa ? "#FFFFFF" : "#334155",
                                      border: activa ? "1.5px solid var(--vino-primary)" : "1.5px solid #CBD5E1",
                                      borderRadius: "0.6rem",
                                      padding: "0.45rem 0.85rem",
                                      fontSize: "0.82rem",
                                      fontWeight: "800",
                                      cursor: "pointer",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "0.45rem",
                                      boxShadow: activa ? "0 3px 10px rgba(123, 24, 50, 0.22)" : "none",
                                      transition: "all 0.15s ease",
                                    }}
                                  >
                                    <span>
                                      Versión {ver.numeroVersion}
                                      {ver.esUltimaVersion && grupo.versiones.length > 1 ? " (Última)" : ""}
                                    </span>
                                    <span
                                      style={{
                                        background: activa ? "rgba(255,255,255,0.22)" : ver.evaluacion ? "#DCFCE7" : "#FEF3C7",
                                        color: activa ? "#FFFFFF" : ver.evaluacion ? "#166534" : "#92400E",
                                        padding: "0.1rem 0.45rem",
                                        borderRadius: "0.35rem",
                                        fontSize: "0.74rem",
                                        fontWeight: "800",
                                      }}
                                    >
                                      {ieTexto}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Detalle y Nota Individual de la Versión Seleccionada */}
                          {ensayoActivo && (
                            <div
                              style={{
                                background: "#F8FAFC",
                                border: "1px solid #E2E8F0",
                                borderRadius: "0.8rem",
                                padding: "1.15rem 1.25rem",
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  flexWrap: "wrap",
                                  gap: "0.75rem",
                                  marginBottom: ev ? "1rem" : 0,
                                }}
                              >
                                <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
                                  <span
                                    style={{
                                      background: "var(--vino-primary)",
                                      color: "#FFFFFF",
                                      fontWeight: "800",
                                      fontSize: "0.78rem",
                                      padding: "0.25rem 0.65rem",
                                      borderRadius: "0.45rem",
                                    }}
                                  >
                                    Versión {ensayoActivo.numeroVersion} de {grupo.versiones.length}
                                  </span>

                                  <span
                                    className="badge"
                                    style={{
                                      margin: 0,
                                      padding: "0.2rem 0.55rem",
                                      fontSize: "0.73rem",
                                      background: ensayoActivo.fuente === "PDF" ? "#EFF6FF" : "var(--vino-subtle)",
                                      color: ensayoActivo.fuente === "PDF" ? "#1D4ED8" : "var(--vino-primary)",
                                      border: `1px solid ${ensayoActivo.fuente === "PDF" ? "#BFDBFE" : "#FBCFE8"}`,
                                    }}
                                  >
                                    {ensayoActivo.fuente === "PDF" ? `📄 ${t("pdf_badge")}` : `✍️ ${t("direct_text_badge")}`}
                                  </span>

                                  <span style={{ fontSize: "0.8rem", color: "#475569", fontWeight: "700" }}>
                                    📏 {ensayoActivo.total_palabras} {t("words_label")}
                                  </span>

                                  <span style={{ fontSize: "0.78rem", color: "#64748B" }}>
                                    📅 {new Date(ensayoActivo.fecha_entrega).toLocaleDateString()}{" "}
                                    {new Date(ensayoActivo.fecha_entrega).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                  </span>
                                </div>

                                <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                                  {ev ? (
                                    <span
                                      style={{
                                        background: "#F0FDF4",
                                        border: "1px solid #BBF7D0",
                                        color: "#15803D",
                                        padding: "0.35rem 0.75rem",
                                        borderRadius: "0.5rem",
                                        fontSize: "0.8rem",
                                        fontWeight: "800",
                                      }}
                                    >
                                      ✓ {t("history_status_evaluated")} (IE: {ev.indice_error})
                                    </span>
                                  ) : (
                                    <span
                                      style={{
                                        background: "#FEF3C7",
                                        border: "1px solid #FDE68A",
                                        color: "#D97706",
                                        padding: "0.35rem 0.75rem",
                                        borderRadius: "0.5rem",
                                        fontSize: "0.8rem",
                                        fontWeight: "800",
                                      }}
                                    >
                                      ⏳ {t("history_status_delivered")}
                                    </span>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => setEnsayoDetalleModal(ensayoActivo)}
                                    style={{
                                      background: "var(--vino-primary)",
                                      border: "none",
                                      color: "#FFFFFF",
                                      padding: "0.5rem 0.95rem",
                                      borderRadius: "0.55rem",
                                      fontSize: "0.82rem",
                                      fontWeight: "700",
                                      cursor: "pointer",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "0.35rem",
                                    }}
                                  >
                                    <Eye size={15} />
                                    <span>{t("history_view_detail")}</span>
                                  </button>
                                </div>
                              </div>

                              {/* Tarjetas de Calificación Individual de esta Versión */}
                              {ev && (
                                <div
                                  style={{
                                    display: "grid",
                                    gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))",
                                    gap: "0.65rem",
                                  }}
                                >
                                  <div style={{ background: "#FFFFFF", border: "1px solid #E2E8F0", borderRadius: "0.6rem", padding: "0.65rem 0.8rem" }}>
                                    <div style={{ fontSize: "0.7rem", fontWeight: "800", color: "#64748B", textTransform: "uppercase" }}>
                                      Índice de Error (IE)
                                    </div>
                                    <div style={{ fontSize: "1.1rem", fontWeight: "800", color: "var(--vino-primary)", marginTop: "0.15rem" }}>
                                      {ev.indice_error}
                                    </div>
                                  </div>

                                  <div style={{ background: "#FFFFFF", border: "1px solid #E2E8F0", borderRadius: "0.6rem", padding: "0.65rem 0.8rem" }}>
                                    <div style={{ fontSize: "0.7rem", fontWeight: "800", color: "#64748B", textTransform: "uppercase" }}>
                                      Nivel MCER
                                    </div>
                                    <div style={{ fontSize: "1.02rem", fontWeight: "800", color: "#15803D", marginTop: "0.15rem" }}>
                                      {ev.interpretacion_mcer || "B2"}
                                    </div>
                                  </div>

                                  <div style={{ background: "#FFFFFF", border: "1px solid #E2E8F0", borderRadius: "0.6rem", padding: "0.65rem 0.8rem" }}>
                                    <div style={{ fontSize: "0.7rem", fontWeight: "800", color: "#64748B", textTransform: "uppercase" }}>
                                      Coherencia
                                    </div>
                                    <div style={{ fontSize: "1.05rem", fontWeight: "800", color: "#1E293B", marginTop: "0.15rem" }}>
                                      {ev.banda_coherencia ?? "—"} <span style={{ fontSize: "0.78rem", color: "#64748B" }}>/ 9</span>
                                    </div>
                                  </div>

                                  <div style={{ background: "#FFFFFF", border: "1px solid #E2E8F0", borderRadius: "0.6rem", padding: "0.65rem 0.8rem" }}>
                                    <div style={{ fontSize: "0.7rem", fontWeight: "800", color: "#64748B", textTransform: "uppercase" }}>
                                      Cohesión
                                    </div>
                                    <div style={{ fontSize: "1.05rem", fontWeight: "800", color: "#1E293B", marginTop: "0.15rem" }}>
                                      {ev.banda_cohesion ?? "—"} <span style={{ fontSize: "0.78rem", color: "#64748B" }}>/ 9</span>
                                    </div>
                                  </div>

                                  <div style={{ background: "#FFFFFF", border: "1px solid #E2E8F0", borderRadius: "0.6rem", padding: "0.65rem 0.8rem" }}>
                                    <div style={{ fontSize: "0.7rem", fontWeight: "800", color: "#64748B", textTransform: "uppercase" }}>
                                      Err. Gramaticales
                                    </div>
                                    <div style={{ fontSize: "1.05rem", fontWeight: "800", color: "#B91C1C", marginTop: "0.15rem" }}>
                                      {ev.errores_gramaticales ?? 0}
                                    </div>
                                  </div>

                                  <div style={{ background: "#FFFFFF", border: "1px solid #E2E8F0", borderRadius: "0.6rem", padding: "0.65rem 0.8rem" }}>
                                    <div style={{ fontSize: "0.7rem", fontWeight: "800", color: "#64748B", textTransform: "uppercase" }}>
                                      Err. Léxicos
                                    </div>
                                    <div style={{ fontSize: "1.05rem", fontWeight: "800", color: "#B45309", marginTop: "0.15rem" }}>
                                      {ev.errores_lexicos ?? 0}
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    });
                  })()}
                </div>
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

