import { useState, useContext } from "react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { LanguageContext } from "../context/LanguageContext";
import LanguageToggle from "../components/LanguageToggle";
import api from "../services/api";
import { Lock, User, GraduationCap, ArrowLeft, CheckCircle2, KeyRound, Mail, ShieldCheck } from "lucide-react";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useContext(AuthContext);
  const { t } = useContext(LanguageContext);
  const navigate = useNavigate();

  // Estados para Recuperación de Contraseña con Código OTP por Correo
  const [mostrarRecuperar, setMostrarRecuperar] = useState(false);
  const [pasoRecuperar, setPasoRecuperar] = useState(1); // 1: Solicitar código, 2: Ingresar código y nueva contraseña
  const [identificadorRecuperar, setIdentificadorRecuperar] = useState("");
  const [userIdRecuperar, setUserIdRecuperar] = useState("");
  const [emailRecuperar, setEmailRecuperar] = useState("");
  const [emailOculto, setEmailOculto] = useState("");
  const [codigoOtp, setCodigoOtp] = useState("");
  const [nuevaPassword, setNuevaPassword] = useState("");
  const [confirmarPassword, setConfirmarPassword] = useState("");
  const [recuperarMsg, setRecuperarMsg] = useState("");
  const [recuperarError, setRecuperarError] = useState("");
  const [recuperando, setRecuperando] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const rol = await login(username.trim(), password.trim());
      if (rol === "ADMINISTRADOR") {
        navigate("/admin");
      } else if (rol === "DOCENTE") {
        navigate("/docente");
      } else if (rol === "ESTUDIANTE") {
        navigate("/estudiante");
      } else {
        navigate("/");
      }
    } catch (err) {
      if (err.response && err.response.data && err.response.data.detail) {
        setError(err.response.data.detail);
      } else {
        setError(t("login_invalid_credentials"));
      }
    } finally {
      setLoading(false);
    }
  }

  // Paso 1: Solicitar código OTP al correo registrado
  async function handleSolicitarCodigo(e) {
    e.preventDefault();
    setRecuperarError("");
    setRecuperarMsg("");
    setRecuperando(true);

    try {
      const res = await api.post("auth/solicitar-recuperacion/", {
        identificador: identificadorRecuperar.trim()
      });

      setUserIdRecuperar(res.data.user_id || "");
      setEmailRecuperar(res.data.email || identificadorRecuperar.trim());
      setEmailOculto(res.data.email_oculto || res.data.email || "");
      setRecuperarMsg(res.data.detail || "Código de verificación enviado.");
      setPasoRecuperar(2);
    } catch (err) {
      setRecuperarError(err.response?.data?.detail || "Error al procesar la solicitud.");
    } finally {
      setRecuperando(false);
    }
  }

  // Paso 2: Validar el código recibido en el correo y guardar la nueva contraseña
  async function handleVerificarCodigoYGuardar(e) {
    e.preventDefault();
    setRecuperarError("");
    setRecuperarMsg("");

    if (!codigoOtp.trim()) {
      setRecuperarError(t("recover_error_empty_otp"));
      return;
    }

    if (nuevaPassword !== confirmarPassword) {
      setRecuperarError(t("recover_error_mismatch"));
      return;
    }

    if (nuevaPassword.length < 6) {
      setRecuperarError(t("recover_error_min_length"));
      return;
    }

    setRecuperando(true);
    try {
      const res = await api.post("auth/restablecer-password/", {
        user_id: userIdRecuperar,
        email: emailRecuperar,
        codigo: codigoOtp.trim(),
        nueva_password: nuevaPassword.trim()
      });

      setRecuperarMsg(res.data.detail || "Password updated successfully!");
      setTimeout(() => {
        setMostrarRecuperar(false);
        setPasoRecuperar(1);
        setIdentificadorRecuperar("");
        setEmailRecuperar("");
        setCodigoOtp("");
        setNuevaPassword("");
        setConfirmarPassword("");
        setRecuperarMsg("");
      }, 2500);
    } catch (err) {
      setRecuperarError(err.response?.data?.detail || "Error al restablecer la contraseña.");
    } finally {
      setRecuperando(false);
    }
  }

  return (
    <div className="auth-wrapper">
      <div className="auth-card" style={{ position: "relative" }}>
        {/* Selector de Idioma en la esquina superior derecha */}
        <div style={{ position: "absolute", top: "1.25rem", right: "1.25rem", zIndex: 10 }}>
          <LanguageToggle />
        </div>

        {/* ================= MODAL / VISTA RECUPERAR CONTRASEÑA ================= */}
        {mostrarRecuperar ? (
          <div>
            <div className="auth-header" style={{ marginBottom: "1.25rem", paddingTop: "0.5rem" }}>
              <div style={{ width: "48px", height: "48px", background: "var(--vino-subtle)", borderRadius: "0.85rem", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem auto", color: "var(--vino-primary)", boxShadow: "0 4px 12px rgba(123, 24, 50, 0.15)" }}>
                {pasoRecuperar === 1 ? <Mail size={24} /> : <ShieldCheck size={24} />}
              </div>
              <h2 style={{ fontSize: "1.35rem", fontWeight: "800", color: "var(--text-main)" }}>
                {t("recover_title")}
              </h2>
              <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginTop: "0.25rem", lineHeight: "1.4" }}>
                {pasoRecuperar === 1
                  ? t("recover_step1_subtitle")
                  : t("recover_step2_subtitle").replace("{email}", emailOculto)}
              </p>
            </div>

            {recuperarError && <div className="alert-error" style={{ marginBottom: "1rem" }}>{recuperarError}</div>}
            {recuperarMsg && (
              <div style={{ background: "#F0FDF4", border: "1px solid #BBF7D0", color: "#15803D", padding: "0.75rem 1rem", borderRadius: "0.6rem", fontSize: "0.85rem", marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <CheckCircle2 size={16} />
                <span>{recuperarMsg}</span>
              </div>
            )}

            {/* PASO 1: Ingresar identificador/correo y pedir código */}
            {pasoRecuperar === 1 && (
              <form onSubmit={handleSolicitarCodigo} className="auth-form">
                <div className="form-group">
                  <label htmlFor="identificador">{t("recover_identificador_label")}</label>
                  <div style={{ position: "relative" }}>
                    <User size={18} color="#94A3B8" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }} />
                    <input
                      id="identificador"
                      className="input-field"
                      style={{ paddingLeft: "2.5rem" }}
                      value={identificadorRecuperar}
                      onChange={(e) => setIdentificadorRecuperar(e.target.value)}
                      placeholder={t("recover_identificador_placeholder")}
                      required
                      autoFocus
                    />
                  </div>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.35rem", display: "block" }}>
                    {t("recover_identificador_hint")}
                  </span>
                </div>

                <button type="submit" className="btn-primary" disabled={recuperando}>
                  {recuperando ? t("recover_btn_sending") : t("recover_btn_send_code")}
                </button>

                <button
                  type="button"
                  onClick={() => { setMostrarRecuperar(false); setRecuperarError(""); setRecuperarMsg(""); }}
                  style={{ background: "none", border: "none", color: "var(--text-muted)", fontSize: "0.85rem", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.4rem", marginTop: "0.5rem" }}
                >
                  <ArrowLeft size={14} /> {t("recover_back_to_login")}
                </button>
              </form>
            )}

            {/* PASO 2: Ingresar código recibido por correo + nueva contraseña */}
            {pasoRecuperar === 2 && (
              <form onSubmit={handleVerificarCodigoYGuardar} className="auth-form">
                <div className="form-group">
                  <label htmlFor="codigoOtp">{t("recover_otp_label")}</label>
                  <div style={{ position: "relative" }}>
                    <KeyRound size={18} color="#94A3B8" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }} />
                    <input
                      id="codigoOtp"
                      className="input-field"
                      style={{ paddingLeft: "2.5rem", letterSpacing: "3px", fontWeight: "700", fontSize: "1.1rem" }}
                      value={codigoOtp}
                      onChange={(e) => setCodigoOtp(e.target.value)}
                      placeholder="• • • • • •"
                      maxLength={6}
                      required
                      autoFocus
                    />
                  </div>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.25rem", display: "block" }}>
                    {t("recover_otp_hint")}
                  </span>
                </div>

                <div className="form-group">
                  <label htmlFor="nuevaPassword">{t("recover_new_pwd_label")}</label>
                  <div style={{ position: "relative" }}>
                    <Lock size={18} color="#94A3B8" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }} />
                    <input
                      id="nuevaPassword"
                      type="password"
                      className="input-field"
                      style={{ paddingLeft: "2.5rem" }}
                      value={nuevaPassword}
                      onChange={(e) => setNuevaPassword(e.target.value)}
                      placeholder={t("recover_new_pwd_placeholder")}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="confirmarPassword">{t("recover_confirm_pwd_label")}</label>
                  <div style={{ position: "relative" }}>
                    <Lock size={18} color="#94A3B8" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }} />
                    <input
                      id="confirmarPassword"
                      type="password"
                      className="input-field"
                      style={{ paddingLeft: "2.5rem" }}
                      value={confirmarPassword}
                      onChange={(e) => setConfirmarPassword(e.target.value)}
                      placeholder={t("recover_confirm_pwd_placeholder")}
                      required
                    />
                  </div>
                </div>

                <button type="submit" className="btn-primary" disabled={recuperando}>
                  {recuperando ? t("recover_btn_verifying") : t("recover_btn_verify_save")}
                </button>

                <div style={{ display: "flex", justifyContent: "space-between", marginTop: "0.5rem", fontSize: "0.82rem" }}>
                  <button
                    type="button"
                    onClick={handleSolicitarCodigo}
                    disabled={recuperando}
                    style={{ background: "none", border: "none", color: "var(--vino-primary)", fontWeight: "600", cursor: "pointer", padding: 0 }}
                  >
                    {t("recover_btn_resend")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPasoRecuperar(1)}
                    style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "0.3rem", padding: 0 }}
                  >
                    {t("recover_btn_change_id")}
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          /* ================= VISTA LOGIN NORMAL ================= */
          <div>
            <div className="auth-header" style={{ paddingTop: "0.5rem" }}>
              <div style={{ width: "48px", height: "48px", background: "linear-gradient(135deg, var(--vino-primary), var(--vino-light))", borderRadius: "0.85rem", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.25rem auto", boxShadow: "0 6px 16px rgba(123, 24, 50, 0.25)" }}>
                <GraduationCap size={28} color="#FFFFFF" />
              </div>
              <span className="badge">{t("login_brand_badge")}</span>
              <h1 style={{ fontSize: "1.75rem", fontWeight: "900", letterSpacing: "-0.5px" }}>{t("login_brand_title")}</h1>
              <p style={{ fontWeight: "700", color: "var(--vino-primary)", fontSize: "0.92rem", marginBottom: "0.25rem" }}>
                {t("login_brand_system")}
              </p>
              <p style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>{t("login_brand_subtitle")}</p>
            </div>

            {error && <div className="alert-error">{error}</div>}

            <form onSubmit={handleSubmit} className="auth-form">
              <div className="form-group">
                <label htmlFor="username">{t("login_user_label")}</label>
                <div style={{ position: "relative" }}>
                  <User size={18} color="#94A3B8" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }} />
                  <input
                    id="username"
                    className="input-field"
                    style={{ paddingLeft: "2.5rem" }}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={t("login_user_placeholder")}
                    required
                    autoFocus
                  />
                </div>
              </div>

              <div className="form-group">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <label htmlFor="password">{t("login_password_label")}</label>
                  <button
                    type="button"
                    onClick={() => { setMostrarRecuperar(true); setRecuperarError(""); setRecuperarMsg(""); }}
                    style={{ background: "none", border: "none", color: "var(--vino-primary)", fontSize: "0.78rem", fontWeight: "700", cursor: "pointer", padding: 0 }}
                  >
                    {t("login_forgot_password")}
                  </button>
                </div>
                <div style={{ position: "relative" }}>
                  <Lock size={18} color="#94A3B8" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }} />
                  <input
                    id="password"
                    type="password"
                    className="input-field"
                    style={{ paddingLeft: "2.5rem" }}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t("login_password_placeholder")}
                    required
                  />
                </div>
              </div>

              <button type="submit" className="btn-primary" disabled={loading}>
                {loading ? t("login_btn_loading") : t("login_btn_submit")}
              </button>
            </form>
          </div>
        )}

        <div style={{ marginTop: "2rem", paddingTop: "1.25rem", borderTop: "1px solid var(--border-light)", textAlign: "center", fontSize: "0.78rem", color: "var(--text-muted)" }}>
          <p>{t("login_institution_footer")}</p>
        </div>
      </div>
    </div>
  );
}
