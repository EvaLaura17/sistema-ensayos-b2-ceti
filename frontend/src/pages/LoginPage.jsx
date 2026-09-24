import { useState, useContext } from "react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import api from "../services/api";
import { Lock, User, GraduationCap, ArrowLeft, CheckCircle2, KeyRound, Mail, ShieldCheck } from "lucide-react";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();

  // Estados para Recuperación de Contraseña con Código OTP por Correo
  const [mostrarRecuperar, setMostrarRecuperar] = useState(false);
  const [pasoRecuperar, setPasoRecuperar] = useState(1); // 1: Solicitar código, 2: Ingresar código y nueva contraseña
  const [identificadorRecuperar, setIdentificadorRecuperar] = useState("");
  const [userIdRecuperar, setUserIdRecuperar] = useState("");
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
        setError("Credenciales incorrectas. Verifique su usuario/C.I. y contraseña.");
      }
    } finally {
      setLoading(false);
    }
  }

  // Paso 1: Solicitar que se envíe el código de 6 dígitos al correo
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
      setEmailOculto(res.data.email_oculto || "");
      setRecuperarMsg(res.data.detail || "Código de verificación enviado.");
      setPasoRecuperar(2);
    } catch (err) {
      setRecuperarError(err.response?.data?.detail || "Error al procesar la solicitud.");
    } finally {
      setRecuperando(false);
    }
  }

  // Paso 2: Validar el código que llegó al correo y guardar la nueva contraseña
  async function handleVerificarCodigoYGuardar(e) {
    e.preventDefault();
    setRecuperarError("");
    setRecuperarMsg("");

    if (!codigoOtp.trim()) {
      setRecuperarError("Por favor, ingresa el código de 6 dígitos enviado a tu correo.");
      return;
    }

    if (nuevaPassword !== confirmarPassword) {
      setRecuperarError("Las contraseñas no coinciden.");
      return;
    }

    if (nuevaPassword.length < 6) {
      setRecuperarError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    setRecuperando(true);
    try {
      const res = await api.post("auth/restablecer-password/", {
        user_id: userIdRecuperar,
        codigo: codigoOtp.trim(),
        nueva_password: nuevaPassword.trim()
      });

      setRecuperarMsg(res.data.detail || "¡Contraseña actualizada exitosamente!");
      setTimeout(() => {
        setMostrarRecuperar(false);
        setPasoRecuperar(1);
        setIdentificadorRecuperar("");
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
      <div className="auth-card">
        {/* ================= MODAL / VISTA RECUPERAR CONTRASEÑA ================= */}
        {mostrarRecuperar ? (
          <div>
            <div className="auth-header" style={{ marginBottom: "1.25rem" }}>
              <div style={{ width: "48px", height: "48px", background: "var(--vino-subtle)", borderRadius: "0.85rem", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem auto", color: "var(--vino-primary)", boxShadow: "0 4px 12px rgba(123, 24, 50, 0.15)" }}>
                {pasoRecuperar === 1 ? <Mail size={24} /> : <ShieldCheck size={24} />}
              </div>
              <h2 style={{ fontSize: "1.35rem", fontWeight: "800", color: "var(--text-main)" }}>
                Recuperación Segura de Contraseña
              </h2>
              <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginTop: "0.25rem" }}>
                {pasoRecuperar === 1
                  ? "Te enviaremos un código de seguridad a tu correo institucional"
                  : `Ingresa el código temporal recibido en tu correo (${emailOculto})`}
              </p>
            </div>

            {recuperarError && <div className="alert-error" style={{ marginBottom: "1rem" }}>{recuperarError}</div>}
            {recuperarMsg && (
              <div style={{ background: "#F0FDF4", border: "1px solid #BBF7D0", color: "#15803D", padding: "0.75rem 1rem", borderRadius: "0.6rem", fontSize: "0.85rem", marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <CheckCircle2 size={16} />
                <span>{recuperarMsg}</span>
              </div>
            )}

            {/* PASO 1: Ingresar identificador y pedir código */}
            {pasoRecuperar === 1 && (
              <form onSubmit={handleSolicitarCodigo} className="auth-form">
                <div className="form-group">
                  <label htmlFor="identificador">C.I., Usuario o Correo Institucional</label>
                  <div style={{ position: "relative" }}>
                    <User size={18} color="#94A3B8" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }} />
                    <input
                      id="identificador"
                      className="input-field"
                      style={{ paddingLeft: "2.5rem" }}
                      value={identificadorRecuperar}
                      onChange={(e) => setIdentificadorRecuperar(e.target.value)}
                      placeholder="Ej. 12345678 o eva102"
                      required
                      autoFocus
                    />
                  </div>
                </div>

                <button type="submit" className="btn-primary" disabled={recuperando}>
                  {recuperando ? "Enviando código..." : "Enviar Código a mi Correo"}
                </button>

                <button
                  type="button"
                  onClick={() => { setMostrarRecuperar(false); setRecuperarError(""); setRecuperarMsg(""); }}
                  style={{ background: "none", border: "none", color: "var(--text-muted)", fontSize: "0.85rem", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.4rem", marginTop: "0.5rem" }}
                >
                  <ArrowLeft size={14} /> Volver al Inicio de Sesión
                </button>
              </form>
            )}

            {/* PASO 2: Ingresar código recibido por correo + nueva contraseña */}
            {pasoRecuperar === 2 && (
              <form onSubmit={handleVerificarCodigoYGuardar} className="auth-form">
                <div className="form-group">
                  <label htmlFor="codigoOtp">Código de Seguridad (6 dígitos)</label>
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
                    Revisa tu bandeja de entrada o spam.
                  </span>
                </div>

                <div className="form-group">
                  <label htmlFor="nuevaPassword">Nueva Contraseña</label>
                  <div style={{ position: "relative" }}>
                    <Lock size={18} color="#94A3B8" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }} />
                    <input
                      id="nuevaPassword"
                      type="password"
                      className="input-field"
                      style={{ paddingLeft: "2.5rem" }}
                      value={nuevaPassword}
                      onChange={(e) => setNuevaPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="confirmarPassword">Confirmar Nueva Contraseña</label>
                  <div style={{ position: "relative" }}>
                    <Lock size={18} color="#94A3B8" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }} />
                    <input
                      id="confirmarPassword"
                      type="password"
                      className="input-field"
                      style={{ paddingLeft: "2.5rem" }}
                      value={confirmarPassword}
                      onChange={(e) => setConfirmarPassword(e.target.value)}
                      placeholder="Repita la nueva contraseña"
                      required
                    />
                  </div>
                </div>

                <button type="submit" className="btn-primary" disabled={recuperando}>
                  {recuperando ? "Verificando..." : "Verificar Código y Guardar Contraseña"}
                </button>

                <div style={{ display: "flex", justifyContent: "space-between", marginTop: "0.5rem", fontSize: "0.82rem" }}>
                  <button
                    type="button"
                    onClick={handleSolicitarCodigo}
                    disabled={recuperando}
                    style={{ background: "none", border: "none", color: "var(--vino-primary)", fontWeight: "600", cursor: "pointer", padding: 0 }}
                  >
                    🔄 Reenviar código
                  </button>
                  <button
                    type="button"
                    onClick={() => setPasoRecuperar(1)}
                    style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "0.3rem", padding: 0 }}
                  >
                    <ArrowLeft size={13} /> Cambiar C.I. o correo
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          /* ================= VISTA LOGIN NORMAL ================= */
          <div>
            <div className="auth-header">
              <div style={{ width: "48px", height: "48px", background: "linear-gradient(135deg, var(--vino-primary), var(--vino-light))", borderRadius: "0.85rem", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.25rem auto", boxShadow: "0 6px 16px rgba(123, 24, 50, 0.25)" }}>
                <GraduationCap size={28} color="#FFFFFF" />
              </div>
              <span className="badge">CETI</span>
              <h1>Sistema de Ensayos</h1>
              <p>Autenticación institucional para Docentes y Estudiantes</p>
            </div>

            {error && <div className="alert-error">{error}</div>}

            <form onSubmit={handleSubmit} className="auth-form">
              <div className="form-group">
                <label htmlFor="username">Usuario, C.I. o Correo Institucional</label>
                <div style={{ position: "relative" }}>
                  <User size={18} color="#94A3B8" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }} />
                  <input
                    id="username"
                    className="input-field"
                    style={{ paddingLeft: "2.5rem" }}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="ej. usuario o C.I."
                    required
                    autoFocus
                  />
                </div>
              </div>

              <div className="form-group">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <label htmlFor="password">Contraseña</label>
                  <button
                    type="button"
                    onClick={() => { setMostrarRecuperar(true); setRecuperarError(""); setRecuperarMsg(""); }}
                    style={{ background: "none", border: "none", color: "var(--vino-primary)", fontSize: "0.78rem", fontWeight: "600", cursor: "pointer", padding: 0 }}
                  >
                    ¿Olvidaste tu contraseña?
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
                    placeholder="••••••••"
                    required
                  />
                </div>
              </div>

              <button type="submit" className="btn-primary" disabled={loading}>
                {loading ? "Verificando credenciales..." : "Ingresar a la Plataforma"}
              </button>
            </form>
          </div>
        )}

        <div style={{ marginTop: "2rem", paddingTop: "1.25rem", borderTop: "1px solid var(--border-light)", textAlign: "center", fontSize: "0.78rem", color: "var(--text-muted)" }}>
          <p>Centro de Enseñanza y Traducción de Idiomas • CETI</p>
        </div>
      </div>
    </div>
  );
}
