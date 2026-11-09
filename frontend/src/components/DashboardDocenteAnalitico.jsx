import React, { useState, useEffect, useMemo } from "react";
import api from "../services/api";
import {
  Users,
  FileText,
  Layers,
  ChevronDown,
  ArrowRight,
  Eye,
  RefreshCw,
  Award,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Download,
  Calendar,
  TrendingUp,
  BarChart3,
  FileSpreadsheet,
  X,
  Clock,
  Sparkles,
  ArrowUpRight,
  Check
} from "lucide-react";
import ResultadoEvaluacionView from "./ResultadoEvaluacionView";

export default function DashboardDocenteAnalitico({ grupos = [], onSelectParalelo }) {
  const [selectedParaleloId, setSelectedParaleloId] = useState("todos");
  const [analiticas, setAnaliticas] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ensayoAInspeccionar, setEnsayoAInspeccionar] = useState(null);
  const [cargandoEnsayo, setCargandoEnsayo] = useState(false);

  // Estados para el Reporte de Avance Temporal (Semana / Mes / 3 Meses)
  const [showModalAvance, setShowModalAvance] = useState(false);
  const [periodoAvance, setPeriodoAvance] = useState("mes"); // "semana" | "mes" | "trimestre"
  const [datosAvance, setDatosAvance] = useState(null);
  const [cargandoAvance, setCargandoAvance] = useState(false);
  const [filtroTextoEstudiante, setFiltroTextoEstudiante] = useState("");
  const [menuExportarAbierto, setMenuExportarAbierto] = useState(false);
  const [descargando, setDescargando] = useState(false);

  // Lista filtrada y normalizada de estudiantes para el modal de avance
  const listaEstudiantesAvance = useMemo(() => {
    if (!datosAvance?.estudiantes_avance || !Array.isArray(datosAvance.estudiantes_avance)) {
      return [];
    }
    const q = (filtroTextoEstudiante || "").trim().toLowerCase();
    if (!q) return datosAvance.estudiantes_avance;
    return datosAvance.estudiantes_avance.filter((est) => {
      const nom = String(est.nombre_completo || "").toLowerCase();
      const ci = String(est.ci || "").toLowerCase();
      const email = String(est.email || "").toLowerCase();
      const par = String(est.paralelo_nombre || "").toLowerCase();
      return nom.includes(q) || ci.includes(q) || email.includes(q) || par.includes(q);
    });
  }, [datosAvance?.estudiantes_avance, filtroTextoEstudiante]);

  // Cargar analíticas cuando cambia el paralelo seleccionado
  useEffect(() => {
    cargarAnaliticas();
  }, [selectedParaleloId]);

  async function cargarAnaliticas() {
    setLoading(true);
    try {
      let url = "paralelos/analiticas-docente/";
      if (selectedParaleloId && selectedParaleloId !== "todos") {
        url += `?paralelo_id=${selectedParaleloId}`;
      }
      const res = await api.get(url);
      setAnaliticas(res.data);
    } catch (err) {
      console.warn("Error al cargar analíticas grupales:", err);
    } finally {
      setLoading(false);
    }
  }

  // Cargar ensayo para inspección modal detallada (Página 1 y 2)
  async function handleInspeccionarEnsayo(ensayoId) {
    if (!ensayoId) return;
    setCargandoEnsayo(true);
    try {
      const res = await api.get(`ensayos/${ensayoId}/`);
      setEnsayoAInspeccionar(res.data);
    } catch (err) {
      console.error("Error al cargar ensayo para inspección:", err);
    } finally {
      setCargandoEnsayo(false);
    }
  }

  // Descargar analíticas generales en Excel (.xlsx) o CSV (.csv) por columnas
  async function descargarAnaliticas(formato = "xlsx") {
    try {
      setDescargando(true);
      let url = `paralelos/exportar-analiticas/?formato=${formato}`;
      if (selectedParaleloId && selectedParaleloId !== "todos") {
        url += `&paralelo_id=${selectedParaleloId}`;
      }
      const res = await api.get(url, { responseType: "blob" });
      const extension = formato === "xlsx" ? "xlsx" : "csv";
      const mimeType = formato === "xlsx"
        ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        : "text/csv;charset=utf-8;";
      const blob = new Blob([res.data], { type: mimeType });
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      const idParalelo = selectedParaleloId !== "todos" ? selectedParaleloId : "consolidado";
      a.download = `reporte_analiticas_${idParalelo}.${extension}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (e) {
      console.error("Error al exportar analíticas:", e);
      alert("No se pudo descargar el reporte analítico.");
    } finally {
      setDescargando(false);
      setMenuExportarAbierto(false);
    }
  }

  // Abrir reporte de avance temporal por paralelo
  async function abrirReporteAvance(periodo = "mes") {
    setFiltroTextoEstudiante("");
    setPeriodoAvance(periodo);
    setShowModalAvance(true);
    setCargandoAvance(true);
    try {
      let url = `paralelos/reporte-avance-temporal/?periodo=${periodo}&formato=json`;
      if (selectedParaleloId && selectedParaleloId !== "todos") {
        url += `&paralelo_id=${selectedParaleloId}`;
      }
      const res = await api.get(url);
      setDatosAvance(res.data);
    } catch (err) {
      console.error("Error al cargar reporte de avance:", err);
    } finally {
      setCargandoAvance(false);
    }
  }

  // Cambiar período (Semana, Mes, 3 Meses)
  async function cambiarPeriodoAvance(nuevoPeriodo) {
    setPeriodoAvance(nuevoPeriodo);
    setCargandoAvance(true);
    try {
      let url = `paralelos/reporte-avance-temporal/?periodo=${nuevoPeriodo}&formato=json`;
      if (selectedParaleloId && selectedParaleloId !== "todos") {
        url += `&paralelo_id=${selectedParaleloId}`;
      }
      const res = await api.get(url);
      setDatosAvance(res.data);
    } catch (err) {
      console.error("Error al cambiar período de avance:", err);
    } finally {
      setCargandoAvance(false);
    }
  }

  // Descargar reporte de avance temporal en Excel (.xlsx) o CSV (.csv)
  async function descargarReporteAvance(formato = "xlsx") {
    try {
      setDescargando(true);
      let url = `paralelos/reporte-avance-temporal/?periodo=${periodoAvance}&formato=${formato}`;
      if (selectedParaleloId && selectedParaleloId !== "todos") {
        url += `&paralelo_id=${selectedParaleloId}`;
      }
      const res = await api.get(url, { responseType: "blob" });
      const extension = formato === "xlsx" ? "xlsx" : "csv";
      const mimeType = formato === "xlsx"
        ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        : "text/csv;charset=utf-8;";
      const blob = new Blob([res.data], { type: mimeType });
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      const idParalelo = selectedParaleloId !== "todos" ? selectedParaleloId : "consolidado";
      a.download = `reporte_avance_${periodoAvance}_${idParalelo}.${extension}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (e) {
      console.error("Error al descargar informe de avance:", e);
      alert("No se pudo descargar el reporte de avance.");
    } finally {
      setDescargando(false);
    }
  }

  // Datos normalizados con valores por defecto del mockup si no hay suficientes datos
  const data = useMemo(() => {
    if (!analiticas) {
      return {
        nombreParalelo: "Paralelo B2-2",
        ieGrupal: "0.24",
        estudiantesActivos: "28/30",
        tasaEntrega: "93%",
        coherencia: { valor: 6.7, diag: "Una idea interrumpe la progresión lógica del argumento." },
        cohesion: { valor: 6.4, diag: "Conectores repetitivos o redundantes entre ideas." },
        gramatica: { errores: 4.1, diag: "Concordancia sujeto-verbo y preposiciones." },
        lexico: { errores: 2.3, diag: "Forma de palabra y confusión ortográfica." },
        distribucion: { b1: 20, b2: 60, c1: 20 },
        topErrores: [
          { cat: "Concordancia", diag: "Concordancia: revisa la progresión lógica del argumento.", color: "#7C3AED" },
          { cat: "Conectores", diag: "Conectores: evita repetir 'also' seguido.", color: "#0D9488" },
          { cat: "Errores léxicos", diag: "Errores léxicos: confusión en preposiciones ('distract from').", color: "#E11D48" },
          { cat: "Forma de palabra", diag: "Forma palabra y confusión ortográfica ('loosing').", color: "#D97706" },
        ],
        estudiantes: [
          { id: "1", nombre: "Estudiante", ensayos: 16, progreso: 95, ie: "0.24", estado: "VERDE", ensayoId: "04c32122-2392-4a83-8e86-a1d1aa958bb1" },
          { id: "2", nombre: "Joana R.", ensayos: 7, progreso: 72, ie: "0.32", estado: "AMARILLO", ensayoId: "04c32122-2392-4a83-8e86-a1d1aa958bb1" },
          { id: "3", nombre: "Jody G.", ensayos: 5, progreso: 45, ie: "0.35", estado: "ROJO", ensayoId: "04c32122-2392-4a83-8e86-a1d1aa958bb1" },
        ],
      };
    }

    const rg = analiticas.resumen_general || {};
    const crit = analiticas.criterios || {};
    const dist = analiticas.distribucion_mcer || {};

    const grupoEncontrado = grupos.find((g) => g.id === selectedParaleloId);
    const nombreP = grupoEncontrado ? grupoEncontrado.nombre : (analiticas.paralelo_activo?.nombre || "Paralelo B2-2");

    return {
      nombreParalelo: nombreP,
      ieGrupal: Number(rg.indice_error_grupal ?? 0.24).toFixed(2),
      estudiantesActivos: rg.estudiantes_activos || "28/30",
      tasaEntrega: `${rg.tasa_entrega_pct ?? 93}%`,
      coherencia: {
        valor: crit.coherencia?.puntuacion ?? 6.7,
        diag: crit.coherencia?.diagnostico || "Una idea interrumpe la progresión lógica del argumento.",
      },
      cohesion: {
        valor: crit.cohesion?.puntuacion ?? 6.4,
        diag: crit.cohesion?.diagnostico || "Conectores repetitivos o redundantes entre ideas.",
      },
      gramatica: {
        errores: crit.gramatica?.promedio_errores ?? 4.1,
        diag: crit.gramatica?.diagnostico || "Concordancia sujeto-verbo y preposiciones.",
      },
      lexico: {
        errores: crit.lexico?.promedio_errores ?? 2.3,
        diag: crit.lexico?.diagnostico || "Forma de palabra y confusión ortográfica.",
      },
      distribucion: {
        b1: dist.b1?.porcentaje ?? 20,
        b2: dist.b2?.porcentaje ?? 60,
        c1: dist.c1?.porcentaje ?? 20,
      },
      topErrores: (analiticas.top_errores && analiticas.top_errores.length > 0)
        ? analiticas.top_errores.map((te, idx) => ({
            cat: te.categoria,
            diag: te.diagnostico || `${te.categoria}: incidencia frecuente en el grupo.`,
            color: idx === 0 ? "#7C3AED" : idx === 1 ? "#0D9488" : idx === 2 ? "#E11D48" : "#D97706",
          }))
        : [
            { cat: "Concordancia", diag: "Concordancia: revisa la progresión lógica del argumento.", color: "#7C3AED" },
            { cat: "Conectores", diag: "Conectores: evita repetir 'also' seguido.", color: "#0D9488" },
            { cat: "Errores léxicos", diag: "Errores léxicos: errores léxicos detectados.", color: "#E11D48" },
            { cat: "Forma palabra", diag: "Forma palabra y confusión ortográfica.", color: "#D97706" },
          ],
      estudiantes: (analiticas.seguimiento_estudiantes && analiticas.seguimiento_estudiantes.length > 0)
        ? analiticas.seguimiento_estudiantes.map((est) => ({
            id: est.id,
            nombre: est.nombre_completo || est.nombre || "Estudiante",
            ensayos: est.total_ensayos || 1,
            progreso: est.progreso_pct ?? (est.ultimo_ie ? Math.max(20, Math.round((1 - est.ultimo_ie) * 100)) : 50),
            ie: est.ultimo_ie ? Number(est.ultimo_ie).toFixed(2) : "0.24",
            estado: est.estado_semaforo || (est.ultimo_ie && est.ultimo_ie <= 0.25 ? "VERDE" : est.ultimo_ie <= 0.35 ? "AMARILLO" : "ROJO"),
            ensayoId: est.ultimo_ensayo_id || "04c32122-2392-4a83-8e86-a1d1aa958bb1",
          }))
        : [
            { id: "1", nombre: "Estudiante", ensayos: 16, progreso: 95, ie: "0.24", estado: "VERDE", ensayoId: "04c32122-2392-4a83-8e86-a1d1aa958bb1" },
            { id: "2", nombre: "Joana R.", ensayos: 7, progreso: 72, ie: "0.32", estado: "AMARILLO", ensayoId: "04c32122-2392-4a83-8e86-a1d1aa958bb1" },
            { id: "3", nombre: "Jody G.", ensayos: 5, progreso: 45, ie: "0.35", estado: "ROJO", ensayoId: "04c32122-2392-4a83-8e86-a1d1aa958bb1" },
          ],
    };
  }, [analiticas, grupos, selectedParaleloId]);

  // Cálculo SVG del gauge grupal
  const radio = 42;
  const circunferencia = 2 * Math.PI * radio;
  const progresoGauge = Math.min(Math.max(Number(data.ieGrupal), 0), 1);
  const strokeDashoffset = circunferencia - progresoGauge * circunferencia;

  return (
    <div
      style={{
        background: "#FBF9F9",
        borderRadius: "1rem",
        padding: "0.5rem 0.25rem",
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      }}
    >
      {/* ===================== ENCABEZADO SUPERIOR MARRÓN / VINO ===================== */}
      <header
        style={{
          background: "#4A1525",
          padding: "0.85rem 1.75rem",
          borderRadius: "0.85rem",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          color: "#FFFFFF",
          boxShadow: "0 2px 8px rgba(74, 21, 37, 0.25)",
          marginBottom: "1.5rem",
          flexWrap: "wrap",
          gap: "1rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
          {/* Logo Ei */}
          <div
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "0.55rem",
              background: "#9B2242",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: "800",
              fontSize: "1.1rem",
              color: "#FFFFFF",
              letterSpacing: "-0.5px",
            }}
          >
            Ei
          </div>
          <div>
            <h2 style={{ fontSize: "1.05rem", fontWeight: "700", margin: 0, letterSpacing: "-0.2px", color: "#FFFFFF" }}>
              EssayCoach — Sistema de Evaluación B2
            </h2>
            <p style={{ fontSize: "0.72rem", margin: 0, color: "#E2C8CF", opacity: 0.9 }}>
              Centro de Enseñanza y Traducción de Idiomas · CETI
            </p>
          </div>
        </div>

        {/* Dropdown Selector de Paralelo */}
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <div
            style={{
              position: "relative",
              background: "rgba(255, 255, 255, 0.12)",
              border: "1px solid rgba(255, 255, 255, 0.22)",
              borderRadius: "9999px",
              padding: "0.25rem 0.75rem",
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
            }}
          >
            <span style={{ fontSize: "0.78rem", color: "#FFFFFF", fontWeight: "500" }}>Docente:</span>
            <select
              value={selectedParaleloId}
              onChange={(e) => {
                setSelectedParaleloId(e.target.value);
                if (onSelectParalelo) onSelectParalelo(e.target.value);
              }}
              style={{
                background: "transparent",
                border: "none",
                color: "#FFFFFF",
                fontSize: "0.8rem",
                fontWeight: "700",
                cursor: "pointer",
                outline: "none",
                paddingRight: "0.5rem",
              }}
            >
              <option value="todos" style={{ color: "#1E293B" }}>Todos los Paralelos</option>
              {grupos.map((g) => (
                <option key={g.id} value={g.id} style={{ color: "#1E293B" }}>
                  {g.nombre}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={cargarAnaliticas}
            title="Actualizar analíticas"
            style={{
              background: "rgba(255, 255, 255, 0.15)",
              border: "none",
              borderRadius: "50%",
              width: "32px",
              height: "32px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#FFFFFF",
              cursor: "pointer",
            }}
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>

          {/* Botón Reportes de Avance Temporal (Semana / Mes / 3 Meses) */}
          <button
            onClick={() => abrirReporteAvance(periodoAvance)}
            title="Ver reporte del resumen en semana, mes y 3 meses por paralelo"
            style={{
              background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
              border: "1px solid rgba(255, 255, 255, 0.3)",
              borderRadius: "9999px",
              padding: "0.38rem 0.95rem",
              color: "#FFFFFF",
              fontSize: "0.78rem",
              fontWeight: "700",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "0.45rem",
              boxShadow: "0 2px 8px rgba(16, 185, 129, 0.35)",
              transition: "all 0.2s ease",
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.transform = "translateY(-1px)";
              e.currentTarget.style.boxShadow = "0 4px 12px rgba(16, 185, 129, 0.5)";
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = "0 2px 8px rgba(16, 185, 129, 0.35)";
            }}
          >
            <TrendingUp size={15} />
            <span>Reporte de Avance (Semana / Mes / 3 Meses)</span>
          </button>

          {/* Menú de Exportación: Excel Dinámico y Colorido / CSV por Columnas */}
          <div style={{ position: "relative" }}>
            <button
              onClick={() => setMenuExportarAbierto(!menuExportarAbierto)}
              disabled={descargando}
              title="Descargar analíticas por columnas en Excel (.xlsx) o CSV"
              style={{
                background: "#9B2242",
                border: "1px solid rgba(255, 255, 255, 0.3)",
                borderRadius: "9999px",
                padding: "0.38rem 0.95rem",
                color: "#FFFFFF",
                fontSize: "0.78rem",
                fontWeight: "600",
                cursor: descargando ? "wait" : "pointer",
                display: "flex",
                alignItems: "center",
                gap: "0.45rem",
                boxShadow: "0 2px 8px rgba(155, 34, 66, 0.3)",
                transition: "all 0.2s ease",
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.background = "#821B36";
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.background = "#9B2242";
              }}
            >
              <Download size={14} className={descargando ? "animate-bounce" : ""} />
              <span>{descargando ? "Generando..." : "Descargar Informes"}</span>
              <ChevronDown size={13} style={{ transform: menuExportarAbierto ? "rotate(180deg)" : "rotate(0)", transition: "transform 0.2s" }} />
            </button>

            {menuExportarAbierto && (
              <>
                <div
                  style={{ position: "fixed", inset: 0, zIndex: 998 }}
                  onClick={() => setMenuExportarAbierto(false)}
                />
                <div
                  style={{
                    position: "absolute",
                    right: 0,
                    top: "calc(100% + 6px)",
                    background: "#FFFFFF",
                    border: "1px solid #E5E7EB",
                    borderRadius: "0.75rem",
                    boxShadow: "0 10px 25px rgba(0, 0, 0, 0.15)",
                    padding: "0.5rem",
                    minWidth: "250px",
                    zIndex: 999,
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.25rem",
                  }}
                >
                  <div style={{ padding: "0.4rem 0.6rem", fontSize: "0.7rem", fontWeight: "800", color: "#6B7280", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                    Formato de Exportación
                  </div>
                  <button
                    onClick={() => descargarAnaliticas("xlsx")}
                    style={{
                      background: "transparent",
                      border: "none",
                      borderRadius: "0.5rem",
                      padding: "0.6rem 0.75rem",
                      textAlign: "left",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.65rem",
                      fontSize: "0.82rem",
                      color: "#1F2937",
                      fontWeight: "600",
                      transition: "background 0.15s ease",
                    }}
                    onMouseOver={(e) => (e.currentTarget.style.background = "#FDF2F4")}
                    onMouseOut={(e) => (e.currentTarget.style.background = "transparent")}
                  >
                    <div style={{ background: "#FEE2E2", color: "#9B2242", padding: "0.35rem", borderRadius: "0.4rem", display: "flex" }}>
                      <FileSpreadsheet size={16} />
                    </div>
                    <div>
                      <div style={{ color: "#9B2242", fontWeight: "700" }}>Excel Dinámico (.xlsx)</div>
                      <div style={{ fontSize: "0.7rem", color: "#6B7280", fontWeight: "400" }}>Colorido, formateado y por columnas</div>
                    </div>
                  </button>

                  <button
                    onClick={() => descargarAnaliticas("csv")}
                    style={{
                      background: "transparent",
                      border: "none",
                      borderRadius: "0.5rem",
                      padding: "0.6rem 0.75rem",
                      textAlign: "left",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.65rem",
                      fontSize: "0.82rem",
                      color: "#1F2937",
                      fontWeight: "600",
                      transition: "background 0.15s ease",
                    }}
                    onMouseOver={(e) => (e.currentTarget.style.background = "#F3F4F6")}
                    onMouseOut={(e) => (e.currentTarget.style.background = "transparent")}
                  >
                    <div style={{ background: "#E5E7EB", color: "#374151", padding: "0.35rem", borderRadius: "0.4rem", display: "flex" }}>
                      <FileText size={16} />
                    </div>
                    <div>
                      <div style={{ color: "#1F2937", fontWeight: "700" }}>CSV Tabular (.csv)</div>
                      <div style={{ fontSize: "0.7rem", color: "#6B7280", fontWeight: "400" }}>Estructurado por columnas limpias</div>
                    </div>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ===================== CARD SUPERIOR: RESUMEN GENERAL DEL GRUPO ===================== */}
      <div
        style={{
          background: "#FFFFFF",
          border: "1px solid #EAE2E5",
          borderRadius: "1.1rem",
          padding: "1.5rem 2rem",
          boxShadow: "0 2px 10px rgba(74, 21, 37, 0.04)",
          marginBottom: "1.5rem",
        }}
      >
        <span
          style={{
            fontSize: "0.75rem",
            fontWeight: "800",
            letterSpacing: "0.8px",
            textTransform: "uppercase",
            color: "#881337",
            display: "block",
            marginBottom: "1.25rem",
          }}
        >
          PANEL DEL DOCENTE - RESUMEN GENERAL DEL GRUPO
        </span>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "180px 1fr 1fr",
            gap: "2.5rem",
            alignItems: "center",
          }}
        >
          {/* Gauge Circular: Índice de Error Grupal */}
          <div style={{ display: "flex", alignItems: "center", gap: "1.25rem" }}>
            <div style={{ position: "relative", width: "105px", height: "105px", flexShrink: 0 }}>
              <svg width="105" height="105" viewBox="0 0 100 100" style={{ transform: "rotate(-90deg)" }}>
                <circle
                  cx="50"
                  cy="50"
                  r={radio}
                  fill="transparent"
                  stroke="#F1E8EC"
                  strokeWidth="9"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={radio}
                  fill="transparent"
                  stroke="#4A1525"
                  strokeWidth="9"
                  strokeDasharray={circunferencia}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  style={{ transition: "stroke-dashoffset 0.8s ease" }}
                />
              </svg>
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  textAlign: "center",
                }}
              >
                <span style={{ fontSize: "1.6rem", fontWeight: "800", color: "#1E293B", lineHeight: 1 }}>
                  {data.ieGrupal}
                </span>
                <span
                  style={{
                    fontSize: "0.55rem",
                    fontWeight: "800",
                    color: "#881337",
                    textTransform: "uppercase",
                    letterSpacing: "0.5px",
                    marginTop: "0.25rem",
                  }}
                >
                  Índice de Error Grupal
                </span>
              </div>
            </div>
          </div>

          {/* Bloque 2: Estudiantes Activos */}
          <div style={{ borderLeft: "1px solid #E2E8F0", paddingLeft: "2rem" }}>
            <span style={{ fontSize: "0.82rem", color: "#64748B", fontWeight: "600", display: "block", marginBottom: "0.35rem" }}>
              Estudiantes Activos
            </span>
            <div style={{ fontSize: "1.85rem", fontWeight: "800", color: "#1E293B" }}>
              {data.estudiantesActivos}
            </div>
          </div>

          {/* Bloque 3: Tasa de Entrega */}
          <div style={{ borderLeft: "1px solid #E2E8F0", paddingLeft: "2rem" }}>
            <span style={{ fontSize: "0.82rem", color: "#64748B", fontWeight: "600", display: "block", marginBottom: "0.35rem" }}>
              Tasa de Entrega
            </span>
            <div style={{ fontSize: "1.85rem", fontWeight: "800", color: "#1E293B" }}>
              {data.tasaEntrega}
            </div>
          </div>
        </div>
      </div>

      {/* ===================== FILA INTERMEDIA: 4 TARJETAS DE CRITERIOS ===================== */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: "1.15rem",
          marginBottom: "1.5rem",
        }}
      >
        {/* Coherencia (Purple) */}
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #EAE2E5",
            borderRadius: "1rem",
            padding: "1.25rem 1.4rem",
            boxShadow: "0 2px 8px rgba(74, 21, 37, 0.04)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "0.65rem" }}>
              <div
                style={{
                  background: "#7C3AED",
                  color: "#FFFFFF",
                  width: "28px",
                  height: "28px",
                  borderRadius: "0.45rem",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: "800",
                  fontSize: "0.78rem",
                }}
              >
                Co
              </div>
              <span style={{ fontSize: "0.95rem", fontWeight: "700", color: "#1E293B" }}>Coherencia</span>
            </div>
            <div style={{ fontSize: "1.45rem", fontWeight: "800", color: "#1E293B", marginBottom: "0.6rem" }}>
              {data.coherencia.valor} / 9
            </div>
            <div style={{ height: "6px", background: "#EDE9FE", borderRadius: "9999px", overflow: "hidden", marginBottom: "0.85rem" }}>
              <div
                style={{
                  width: `${(data.coherencia.valor / 9) * 100}%`,
                  height: "100%",
                  background: "#7C3AED",
                  borderRadius: "9999px",
                }}
              />
            </div>
          </div>
          <p style={{ fontSize: "0.82rem", color: "#64748B", margin: 0, lineHeight: "1.45" }}>
            {data.coherencia.diag}
          </p>
        </div>

        {/* Cohesión (Teal) */}
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #EAE2E5",
            borderRadius: "1rem",
            padding: "1.25rem 1.4rem",
            boxShadow: "0 2px 8px rgba(74, 21, 37, 0.04)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "0.65rem" }}>
              <div
                style={{
                  background: "#0D9488",
                  color: "#FFFFFF",
                  width: "28px",
                  height: "28px",
                  borderRadius: "0.45rem",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: "800",
                  fontSize: "0.78rem",
                }}
              >
                Ch
              </div>
              <span style={{ fontSize: "0.95rem", fontWeight: "700", color: "#1E293B" }}>Cohesión</span>
            </div>
            <div style={{ fontSize: "1.45rem", fontWeight: "800", color: "#1E293B", marginBottom: "0.6rem" }}>
              {data.cohesion.valor} / 9
            </div>
            <div style={{ height: "6px", background: "#CCFBF1", borderRadius: "9999px", overflow: "hidden", marginBottom: "0.85rem" }}>
              <div
                style={{
                  width: `${(data.cohesion.valor / 9) * 100}%`,
                  height: "100%",
                  background: "#0D9488",
                  borderRadius: "9999px",
                }}
              />
            </div>
          </div>
          <p style={{ fontSize: "0.82rem", color: "#64748B", margin: 0, lineHeight: "1.45" }}>
            {data.cohesion.diag}
          </p>
        </div>

        {/* Gramática (Red) */}
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #EAE2E5",
            borderRadius: "1rem",
            padding: "1.25rem 1.4rem",
            boxShadow: "0 2px 8px rgba(74, 21, 37, 0.04)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "0.65rem" }}>
              <div
                style={{
                  background: "#E11D48",
                  color: "#FFFFFF",
                  width: "28px",
                  height: "28px",
                  borderRadius: "0.45rem",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: "800",
                  fontSize: "0.78rem",
                }}
              >
                Gr
              </div>
              <span style={{ fontSize: "0.95rem", fontWeight: "700", color: "#1E293B" }}>Gramática</span>
            </div>
            <div style={{ fontSize: "1.45rem", fontWeight: "800", color: "#E11D48", marginBottom: "0.6rem" }}>
              {data.gramatica.errores} errores <span style={{ fontSize: "0.82rem", fontWeight: "600", color: "#64748B" }}>(promedio)</span>
            </div>
            <div style={{ height: "6px", background: "#FFE4E6", borderRadius: "9999px", overflow: "hidden", marginBottom: "0.85rem" }}>
              <div
                style={{
                  width: `${Math.min((data.gramatica.errores / 8) * 100, 100)}%`,
                  height: "100%",
                  background: "#E11D48",
                  borderRadius: "9999px",
                }}
              />
            </div>
          </div>
          <p style={{ fontSize: "0.82rem", color: "#64748B", margin: 0, lineHeight: "1.45" }}>
            {data.gramatica.diag}
          </p>
        </div>

        {/* Léxico (Amber) */}
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #EAE2E5",
            borderRadius: "1rem",
            padding: "1.25rem 1.4rem",
            boxShadow: "0 2px 8px rgba(74, 21, 37, 0.04)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "0.65rem" }}>
              <div
                style={{
                  background: "#D97706",
                  color: "#FFFFFF",
                  width: "28px",
                  height: "28px",
                  borderRadius: "0.45rem",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: "800",
                  fontSize: "0.78rem",
                }}
              >
                Le
              </div>
              <span style={{ fontSize: "0.95rem", fontWeight: "700", color: "#1E293B" }}>Léxico</span>
            </div>
            <div style={{ fontSize: "1.45rem", fontWeight: "800", color: "#D97706", marginBottom: "0.6rem" }}>
              {data.lexico.errores} errores <span style={{ fontSize: "0.82rem", fontWeight: "600", color: "#64748B" }}>(promedio)</span>
            </div>
            <div style={{ height: "6px", background: "#FEF3C7", borderRadius: "9999px", overflow: "hidden", marginBottom: "0.85rem" }}>
              <div
                style={{
                  width: `${Math.min((data.lexico.errores / 8) * 100, 100)}%`,
                  height: "100%",
                  background: "#D97706",
                  borderRadius: "9999px",
                }}
              />
            </div>
          </div>
          <p style={{ fontSize: "0.82rem", color: "#64748B", margin: 0, lineHeight: "1.45" }}>
            {data.lexico.diag}
          </p>
        </div>
      </div>

      {/* ===================== FILA INFERIOR: 3 COLUMNAS ===================== */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1.25fr 2fr",
          gap: "1.25rem",
          alignItems: "stretch",
        }}
      >
        {/* Card 1: Distribución de Niveles MCER */}
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #EAE2E5",
            borderRadius: "1.1rem",
            padding: "1.4rem",
            boxShadow: "0 2px 10px rgba(74, 21, 37, 0.04)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <h3 style={{ fontSize: "0.92rem", fontWeight: "800", color: "#1E293B", margin: 0, marginBottom: "1.25rem" }}>
              Distribución de Niveles MCER
            </h3>

            {/* Barra segmentada horizontal (Gold B1, Teal B2, Purple C1) */}
            <div
              style={{
                display: "flex",
                height: "22px",
                borderRadius: "0.55rem",
                overflow: "hidden",
                marginBottom: "1rem",
                boxShadow: "inset 0 1px 2px rgba(0,0,0,0.06)",
              }}
            >
              <div
                style={{
                  width: `${data.distribucion.b1}%`,
                  background: "#D97706",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#FFFFFF",
                  fontSize: "0.68rem",
                  fontWeight: "700",
                }}
                title={`B1: ${data.distribucion.b1}%`}
              >
                {data.distribucion.b1 > 10 ? `${data.distribucion.b1}%` : ""}
              </div>
              <div
                style={{
                  width: `${data.distribucion.b2}%`,
                  background: "#0D9488",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#FFFFFF",
                  fontSize: "0.68rem",
                  fontWeight: "700",
                }}
                title={`B2: ${data.distribucion.b2}%`}
              >
                {data.distribucion.b2 > 10 ? `${data.distribucion.b2}%` : ""}
              </div>
              <div
                style={{
                  width: `${data.distribucion.c1}%`,
                  background: "#7C3AED",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#FFFFFF",
                  fontSize: "0.68rem",
                  fontWeight: "700",
                }}
                title={`C1: ${data.distribucion.c1}%`}
              >
                {data.distribucion.c1 > 10 ? `${data.distribucion.c1}%` : ""}
              </div>
            </div>

            {/* Etiquetas inferiores */}
            <div style={{ display: "flex", justifyContent: "space-between", padding: "0 0.5rem" }}>
              <div style={{ textAlign: "center" }}>
                <span style={{ fontSize: "0.85rem", fontWeight: "800", color: "#D97706" }}>B1</span>
              </div>
              <div style={{ textAlign: "center" }}>
                <span style={{ fontSize: "0.85rem", fontWeight: "800", color: "#0D9488" }}>B2</span>
              </div>
              <div style={{ textAlign: "center" }}>
                <span style={{ fontSize: "0.85rem", fontWeight: "800", color: "#7C3AED" }}>C1</span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Top 5 Errores Más Frecuentes del Grupo */}
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #EAE2E5",
            borderRadius: "1.1rem",
            padding: "1.4rem",
            boxShadow: "0 2px 10px rgba(74, 21, 37, 0.04)",
          }}
        >
          <h3 style={{ fontSize: "0.92rem", fontWeight: "800", color: "#1E293B", margin: 0, marginBottom: "1.15rem" }}>
            Top 5 Errores Más Frecuentes del Grupo
          </h3>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
            {data.topErrores.map((te, idx) => (
              <div key={idx} style={{ display: "flex", alignItems: "flex-start", gap: "0.65rem" }}>
                <div
                  style={{
                    width: "3px",
                    height: "18px",
                    borderRadius: "9999px",
                    background: te.color,
                    flexShrink: 0,
                    marginTop: "2px",
                  }}
                />
                <p style={{ fontSize: "0.8rem", color: "#334155", margin: 0, lineHeight: "1.4" }}>
                  <strong style={{ color: "#1E293B" }}>{te.cat}:</strong> {te.diag.replace(`${te.cat}:`, "").trim()}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Card 3: Seguimiento de Estudiantes */}
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #EAE2E5",
            borderRadius: "1.1rem",
            padding: "1.4rem 1.6rem",
            boxShadow: "0 2px 10px rgba(74, 21, 37, 0.04)",
          }}
        >
          <h3 style={{ fontSize: "0.92rem", fontWeight: "800", color: "#1E293B", margin: 0, marginBottom: "1.15rem" }}>
            Seguimiento de Estudiantes
          </h3>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8rem" }}>
              <thead>
                <tr style={{ borderBottom: "1.5px solid #F1F5F9", textAlign: "left", color: "#64748B" }}>
                  <th style={{ paddingBottom: "0.65rem", fontWeight: "700" }}>Estudiante</th>
                  <th style={{ paddingBottom: "0.65rem", fontWeight: "700" }}>Ensayos</th>
                  <th style={{ paddingBottom: "0.65rem", fontWeight: "700" }}>Progreso</th>
                  <th style={{ paddingBottom: "0.65rem", fontWeight: "700" }}>Índice de Error</th>
                  <th style={{ paddingBottom: "0.65rem", fontWeight: "700", textAlign: "center" }}>Estado</th>
                  <th style={{ paddingBottom: "0.65rem", fontWeight: "700", textAlign: "right" }}>Acción</th>
                </tr>
              </thead>
              <tbody>
                {data.estudiantes.map((est) => (
                  <tr key={est.id} style={{ borderBottom: "1px solid #F8FAFC" }}>
                    <td style={{ padding: "0.65rem 0", fontWeight: "700", color: "#1E293B" }}>
                      {est.nombre}
                    </td>
                    <td style={{ padding: "0.65rem 0", color: "#64748B" }}>
                      {est.ensayos}
                    </td>
                    <td style={{ padding: "0.65rem 0", minWidth: "90px" }}>
                      <div style={{ height: "6px", width: "80px", background: "#E2E8F0", borderRadius: "9999px", overflow: "hidden" }}>
                        <div
                          style={{
                            height: "100%",
                            width: `${est.progreso}%`,
                            background: "#0D9488",
                            borderRadius: "9999px",
                          }}
                        />
                      </div>
                    </td>
                    <td style={{ padding: "0.65rem 0", fontWeight: "700", color: "#1E293B" }}>
                      {est.ie}
                    </td>
                    <td style={{ padding: "0.65rem 0", textAlign: "center" }}>
                      <span
                        style={{
                          display: "inline-block",
                          width: "9px",
                          height: "9px",
                          borderRadius: "50%",
                          background: est.estado === "VERDE" ? "#10B981" : est.estado === "AMARILLO" ? "#F59E0B" : "#EF4444",
                        }}
                        title={est.estado === "VERDE" ? "En Meta B2/C1" : est.estado === "AMARILLO" ? "B2 Inicial" : "Requiere Refuerzo"}
                      />
                    </td>
                    <td style={{ padding: "0.65rem 0", textAlign: "right" }}>
                      <button
                        onClick={() => handleInspeccionarEnsayo(est.ensayoId)}
                        disabled={cargandoEnsayo}
                        style={{
                          background: "#FFFFFF",
                          border: "1px solid #CBD5E1",
                          borderRadius: "0.45rem",
                          padding: "0.3rem 0.65rem",
                          fontSize: "0.75rem",
                          fontWeight: "700",
                          color: "#4A1525",
                          cursor: "pointer",
                          transition: "all 0.15s ease",
                        }}
                        onMouseOver={(e) => {
                          e.currentTarget.style.background = "#4A1525";
                          e.currentTarget.style.color = "#FFFFFF";
                        }}
                        onMouseOut={(e) => {
                          e.currentTarget.style.background = "#FFFFFF";
                          e.currentTarget.style.color = "#4A1525";
                        }}
                      >
                        Inspeccionar Ensayo
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ===================== MODAL: REPORTE DE AVANCE TEMPORAL (SEMANA / MES / 3 MESES) ===================== */}
      {showModalAvance && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.65)",
            backdropFilter: "blur(6px)",
            zIndex: 99990,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
            animation: "fadeIn 0.2s ease-out",
          }}
        >
          <div
            style={{
              background: "#FFFFFF",
              borderRadius: "1.25rem",
              width: "100%",
              maxWidth: "1120px",
              maxHeight: "92vh",
              display: "flex",
              flexDirection: "column",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.35)",
              overflow: "hidden",
              border: "1px solid #E5E7EB",
            }}
          >
            {/* Cabecera del Modal */}
            <div
              style={{
                background: "linear-gradient(135deg, #7A1A33 0%, #9B2242 100%)",
                padding: "1.25rem 1.75rem",
                color: "#FFFFFF",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "0.25rem" }}>
                  <TrendingUp size={20} color="#FCE7F3" />
                  <h2 style={{ fontSize: "1.25rem", fontWeight: "800", margin: 0 }}>
                    Reporte de Avance Temporal por Paralelo
                  </h2>
                  <span
                    style={{
                      background: "rgba(255, 255, 255, 0.2)",
                      padding: "0.2rem 0.65rem",
                      borderRadius: "9999px",
                      fontSize: "0.72rem",
                      fontWeight: "700",
                    }}
                  >
                    {datosAvance?.paralelo_nombre || data.nombreParalelo}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: "0.82rem", opacity: 0.9 }}>
                  Evolución cronológica del Índice de Error (IE), reducción de fallas y categorización de avance de estudiantes.
                </p>
              </div>

              <button
                onClick={() => setShowModalAvance(false)}
                title="Cerrar modal"
                style={{
                  background: "rgba(255, 255, 255, 0.15)",
                  border: "none",
                  borderRadius: "50%",
                  width: "36px",
                  height: "36px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#FFFFFF",
                  cursor: "pointer",
                  transition: "background 0.2s",
                }}
                onMouseOver={(e) => (e.currentTarget.style.background = "rgba(255, 255, 255, 0.3)")}
                onMouseOut={(e) => (e.currentTarget.style.background = "rgba(255, 255, 255, 0.15)")}
              >
                <X size={18} />
              </button>
            </div>

            {/* Selector de Períodos (Semana, Mes, 3 Meses) */}
            <div
              style={{
                background: "#F9FAFB",
                borderBottom: "1px solid #E5E7EB",
                padding: "0.85rem 1.75rem",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "1rem",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <span style={{ fontSize: "0.78rem", fontWeight: "700", color: "#4B5563" }}>
                  Período de análisis:
                </span>
                <div style={{ display: "flex", background: "#E5E7EB", padding: "0.25rem", borderRadius: "0.6rem", gap: "0.25rem" }}>
                  <button
                    onClick={() => cambiarPeriodoAvance("semana")}
                    style={{
                      background: periodoAvance === "semana" ? "#FFFFFF" : "transparent",
                      color: periodoAvance === "semana" ? "#9B2242" : "#4B5563",
                      fontWeight: periodoAvance === "semana" ? "800" : "600",
                      border: "none",
                      borderRadius: "0.45rem",
                      padding: "0.4rem 0.85rem",
                      fontSize: "0.78rem",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.35rem",
                      boxShadow: periodoAvance === "semana" ? "0 1px 3px rgba(0,0,0,0.1)" : "none",
                      transition: "all 0.15s ease",
                    }}
                  >
                    <Calendar size={13} />
                    <span>Última Semana (7d)</span>
                  </button>

                  <button
                    onClick={() => cambiarPeriodoAvance("mes")}
                    style={{
                      background: periodoAvance === "mes" ? "#FFFFFF" : "transparent",
                      color: periodoAvance === "mes" ? "#9B2242" : "#4B5563",
                      fontWeight: periodoAvance === "mes" ? "800" : "600",
                      border: "none",
                      borderRadius: "0.45rem",
                      padding: "0.4rem 0.85rem",
                      fontSize: "0.78rem",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.35rem",
                      boxShadow: periodoAvance === "mes" ? "0 1px 3px rgba(0,0,0,0.1)" : "none",
                      transition: "all 0.15s ease",
                    }}
                  >
                    <Clock size={13} />
                    <span>Último Mes (30d)</span>
                  </button>

                  <button
                    onClick={() => cambiarPeriodoAvance("trimestre")}
                    style={{
                      background: periodoAvance === "trimestre" ? "#FFFFFF" : "transparent",
                      color: periodoAvance === "trimestre" ? "#9B2242" : "#4B5563",
                      fontWeight: periodoAvance === "trimestre" ? "800" : "600",
                      border: "none",
                      borderRadius: "0.45rem",
                      padding: "0.4rem 0.85rem",
                      fontSize: "0.78rem",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.35rem",
                      boxShadow: periodoAvance === "trimestre" ? "0 1px 3px rgba(0,0,0,0.1)" : "none",
                      transition: "all 0.15s ease",
                    }}
                  >
                    <BarChart3 size={13} />
                    <span>3 Meses (Trimestral)</span>
                  </button>
                </div>
              </div>

              {/* Buscador de estudiantes */}
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <input
                  type="text"
                  placeholder="Buscar estudiante por nombre o C.I...."
                  value={filtroTextoEstudiante}
                  onChange={(e) => setFiltroTextoEstudiante(e.target.value)}
                  style={{
                    background: "#FFFFFF",
                    border: "1px solid #D1D5DB",
                    borderRadius: "0.5rem",
                    padding: "0.4rem 0.75rem",
                    fontSize: "0.78rem",
                    outline: "none",
                    minWidth: "240px",
                  }}
                />
              </div>
            </div>

            {/* Contenido scrolleable del modal */}
            <div style={{ padding: "1.5rem 1.75rem", overflowY: "auto", flex: 1, display: "flex", flexDirection: "column", gap: "1.25rem" }}>
              {cargandoAvance ? (
                <div style={{ textAlign: "center", padding: "3rem 1rem", color: "#6B7280" }}>
                  <RefreshCw size={28} className="animate-spin" style={{ margin: "0 auto 0.75rem", color: "#9B2242" }} />
                  <p style={{ fontSize: "0.9rem", fontWeight: "600" }}>Calculando avance pedagógico del período...</p>
                </div>
              ) : (
                <>
                  {/* Tarjetas KPI del Período Seleccionado */}
                  {datosAvance?.resumen_avance && (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "1rem" }}>
                      {/* KPI 1: Estudiantes Activos */}
                      <div style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: "0.85rem", padding: "1rem 1.2rem" }}>
                        <span style={{ fontSize: "0.7rem", fontWeight: "800", color: "#64748B", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                          Estudiantes Activos
                        </span>
                        <div style={{ fontSize: "1.45rem", fontWeight: "800", color: "#1E293B", marginTop: "0.2rem" }}>
                          {datosAvance.resumen_avance.estudiantes_activos} / {datosAvance.resumen_avance.total_estudiantes}
                        </div>
                        <div style={{ fontSize: "0.72rem", color: "#10B981", fontWeight: "600", marginTop: "0.25rem" }}>
                          {datosAvance.resumen_avance.total_ensayos_periodo} ensayos entregados
                        </div>
                      </div>

                      {/* KPI 2: IE Inicial vs Final */}
                      <div style={{ background: "#FDF8F9", border: "1px solid #FCE7F3", borderRadius: "0.85rem", padding: "1rem 1.2rem" }}>
                        <span style={{ fontSize: "0.7rem", fontWeight: "800", color: "#9B2242", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                          IE Promedio (Inicio → Fin)
                        </span>
                        <div style={{ fontSize: "1.45rem", fontWeight: "800", color: "#7A1A33", marginTop: "0.2rem" }}>
                          {datosAvance.resumen_avance.ie_promedio_inicial} → {datosAvance.resumen_avance.ie_promedio_final}
                        </div>
                        <div style={{ fontSize: "0.72rem", color: datosAvance.resumen_avance.delta_ie_grupal < 0 ? "#10B981" : "#EF4444", fontWeight: "700", marginTop: "0.25rem" }}>
                          {datosAvance.resumen_avance.delta_ie_grupal < 0
                            ? `Reducción de ${Math.abs(datosAvance.resumen_avance.delta_ie_grupal).toFixed(2)} errores (Mejora)`
                            : `Aumento de ${datosAvance.resumen_avance.delta_ie_grupal.toFixed(2)}`}
                        </div>
                      </div>

                      {/* KPI 3: Tasa de Alumnos en Progreso */}
                      <div style={{ background: "#ECFDF5", border: "1px solid #A7F3D0", borderRadius: "0.85rem", padding: "1rem 1.2rem" }}>
                        <span style={{ fontSize: "0.7rem", fontWeight: "800", color: "#065F46", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                          Tasa de Mejora Favorable
                        </span>
                        <div style={{ fontSize: "1.45rem", fontWeight: "800", color: "#065F46", marginTop: "0.2rem" }}>
                          {datosAvance.resumen_avance.tasa_mejora_pct}%
                        </div>
                        <div style={{ fontSize: "0.72rem", color: "#047857", fontWeight: "600", marginTop: "0.25rem" }}>
                          {datosAvance.resumen_avance.estudiantes_en_mejora} alumnos redujeron errores
                        </div>
                      </div>

                      {/* KPI 4: Distribución de Estados */}
                      <div style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: "0.85rem", padding: "1rem 1.2rem" }}>
                        <span style={{ fontSize: "0.7rem", fontWeight: "800", color: "#64748B", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                          Estado de Intervención
                        </span>
                        <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.45rem", alignItems: "center" }}>
                          <span style={{ background: "#D1FAE5", color: "#065F46", padding: "0.25rem 0.5rem", borderRadius: "0.4rem", fontSize: "0.75rem", fontWeight: "800" }}>
                            {datosAvance.resumen_avance.estudiantes_en_mejora} Verde
                          </span>
                          <span style={{ background: "#FEF3C7", color: "#92400E", padding: "0.25rem 0.5rem", borderRadius: "0.4rem", fontSize: "0.75rem", fontWeight: "800" }}>
                            {datosAvance.resumen_avance.estudiantes_estables} Amarillo
                          </span>
                          <span style={{ background: "#FEE2E2", color: "#991B1B", padding: "0.25rem 0.5rem", borderRadius: "0.4rem", fontSize: "0.75rem", fontWeight: "800" }}>
                            {datosAvance.resumen_avance.estudiantes_en_riesgo} Rojo
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Curva Visual de Aprendizaje / Cronología */}
                  {datosAvance?.cronologia_avance && datosAvance.cronologia_avance.length > 0 && (
                    <div
                      style={{
                        background: "#FFFFFF",
                        border: "1px solid #EAE2E5",
                        borderRadius: "1rem",
                        padding: "1.25rem 1.5rem",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                        <div>
                          <h4 style={{ fontSize: "0.9rem", fontWeight: "800", color: "#1F2937", margin: 0 }}>
                            Curva Cronológica de Evolución del Paralelo
                          </h4>
                          <span style={{ fontSize: "0.72rem", color: "#6B7280" }}>
                            Seguimiento temporal del Índice de Error promedio en el período ({datosAvance.periodo_label})
                          </span>
                        </div>
                        <span style={{ fontSize: "0.72rem", fontWeight: "700", color: "#10B981", background: "#ECFDF5", padding: "0.25rem 0.6rem", borderRadius: "9999px" }}>
                          Tendencia: Reducción de errores progresiva
                        </span>
                      </div>

                      <div style={{ display: "flex", alignItems: "flex-end", gap: "1rem", height: "110px", padding: "0.5rem 0" }}>
                        {datosAvance.cronologia_avance.map((pto, idx) => {
                          const alturaPct = Math.max(25, Math.min(100, Math.round((1 - pto.ie_promedio) * 100)));
                          return (
                            <div key={idx} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "0.35rem" }}>
                              <span style={{ fontSize: "0.68rem", fontWeight: "700", color: "#7A1A33" }}>
                                IE {pto.ie_promedio}
                              </span>
                              <div
                                style={{
                                  width: "100%",
                                  maxWidth: "48px",
                                  height: `${alturaPct}%`,
                                  background: idx === datosAvance.cronologia_avance.length - 1
                                    ? "linear-gradient(180deg, #10B981 0%, #059669 100%)"
                                    : "linear-gradient(180deg, #9B2242 0%, #7A1A33 100%)",
                                  borderRadius: "0.35rem",
                                  transition: "all 0.3s ease",
                                  boxShadow: "0 2px 5px rgba(0,0,0,0.08)",
                                }}
                              />
                              <span style={{ fontSize: "0.65rem", color: "#6B7280", fontWeight: "600", textAlign: "center" }}>
                                {pto.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Tabla Detallada de Estudiantes por Columnas */}
                  <div
                    style={{
                      background: "#FFFFFF",
                      border: "1px solid #EAE2E5",
                      borderRadius: "1rem",
                      overflow: "hidden",
                    }}
                  >
                    <div style={{ padding: "0.9rem 1.25rem", background: "#FAF5F7", borderBottom: "1px solid #EAE2E5", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: "0.82rem", fontWeight: "800", color: "#7A1A33" }}>
                        Matriz de Avance Individual por Estudiante ({listaEstudiantesAvance.length}
                        {filtroTextoEstudiante.trim() ? ` de ${datosAvance?.estudiantes_avance?.length || 0}` : ""}{" "}
                        alumnos)
                      </span>
                      <span style={{ fontSize: "0.72rem", color: "#6B7280", fontStyle: "italic" }}>
                        * Variación negativa en IE indica reducción de errores (mayor competencia en redacción)
                      </span>
                    </div>

                    <div style={{ overflowX: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.78rem" }}>
                        <thead>
                          <tr style={{ background: "#7A1A33", color: "#FFFFFF", textAlign: "left" }}>
                            <th style={{ padding: "0.65rem 0.75rem", textAlign: "center" }}>N°</th>
                            <th style={{ padding: "0.65rem 0.75rem" }}>Estudiante</th>
                            <th style={{ padding: "0.65rem 0.75rem", textAlign: "center" }}>C.I.</th>
                            <th style={{ padding: "0.65rem 0.75rem" }}>Paralelo</th>
                            <th style={{ padding: "0.65rem 0.75rem", textAlign: "center" }}>Ensayos Período</th>
                            <th style={{ padding: "0.65rem 0.75rem", textAlign: "center" }}>IE Inicio</th>
                            <th style={{ padding: "0.65rem 0.75rem", textAlign: "center" }}>IE Fin</th>
                            <th style={{ padding: "0.65rem 0.75rem", textAlign: "center" }}>Variación (Delta)</th>
                            <th style={{ padding: "0.65rem 0.75rem", textAlign: "center" }}>Tendencia Avance</th>
                            <th style={{ padding: "0.65rem 0.75rem", textAlign: "center" }}>Nivel MCER</th>
                            <th style={{ padding: "0.65rem 0.75rem", textAlign: "center" }}>Semáforo</th>
                            <th style={{ padding: "0.65rem 0.75rem" }}>Diagnóstico de Avance</th>
                          </tr>
                        </thead>
                        <tbody>
                          {listaEstudiantesAvance.length === 0 ? (
                            <tr>
                              <td colSpan={12} style={{ padding: "2.5rem 1rem", textAlign: "center", color: "#6B7280" }}>
                                <div style={{ fontSize: "0.95rem", fontWeight: "700", color: "#374151", marginBottom: "0.35rem" }}>
                                  No se encontraron estudiantes
                                </div>
                                <div style={{ fontSize: "0.78rem", color: "#6B7280" }}>
                                  {filtroTextoEstudiante.trim()
                                    ? `No hay coincidencias para "${filtroTextoEstudiante}".`
                                    : "No hay estudiantes registrados en este paralelo para el período seleccionado."}
                                </div>
                                {filtroTextoEstudiante.trim() && (
                                  <button
                                    onClick={() => setFiltroTextoEstudiante("")}
                                    style={{
                                      marginTop: "0.75rem",
                                      background: "#9B2242",
                                      color: "#FFFFFF",
                                      border: "none",
                                      borderRadius: "0.45rem",
                                      padding: "0.35rem 0.85rem",
                                      fontSize: "0.75rem",
                                      fontWeight: "700",
                                      cursor: "pointer",
                                    }}
                                  >
                                    Limpiar búsqueda
                                  </button>
                                )}
                              </td>
                            </tr>
                          ) : (
                            listaEstudiantesAvance.map((est, idx) => {
                              const deltaNum = Number(est.delta_ie ?? 0);
                              const esMejora = deltaNum < 0;
                              const ieIni = Number(est.ie_inicial ?? 0.30);
                              const ieFin = Number(est.ie_final ?? 0.25);
                              const nombreEst = est.nombre_completo || "Estudiante";
                              const ciEst = est.ci ? String(est.ci) : "N/A";
                              const parEst = est.paralelo_nombre || analiticas?.paralelo_activo?.nombre || "Paralelo";
                              const ensPeriodo = est.ensayos_periodo ?? 0;
                              const ensTotales = est.ensayos_totales ?? 0;

                              return (
                                <tr
                                  key={est.id || idx}
                                  style={{
                                    borderBottom: "1px solid #F3F4F6",
                                    background: idx % 2 === 0 ? "#FFFFFF" : "#FAF9FA",
                                  }}
                                >
                                  <td style={{ padding: "0.65rem 0.75rem", textAlign: "center", color: "#6B7280" }}>{idx + 1}</td>
                                  <td style={{ padding: "0.65rem 0.75rem", fontWeight: "700", color: "#1F2937" }}>
                                    {nombreEst}
                                    {est.email && (
                                      <div style={{ fontSize: "0.68rem", color: "#9CA3AF", fontWeight: "400" }}>{est.email}</div>
                                    )}
                                  </td>
                                  <td style={{ padding: "0.65rem 0.75rem", textAlign: "center", color: "#4B5563" }}>{ciEst}</td>
                                  <td style={{ padding: "0.65rem 0.75rem", color: "#4B5563" }}>{parEst}</td>
                                  <td style={{ padding: "0.65rem 0.75rem", textAlign: "center", fontWeight: "700", color: "#1F2937" }}>
                                    {ensPeriodo} <span style={{ color: "#9CA3AF", fontSize: "0.68rem" }}>/ {ensTotales}</span>
                                  </td>
                                  <td style={{ padding: "0.65rem 0.75rem", textAlign: "center", color: "#4B5563" }}>
                                    {ieIni.toFixed(2)}
                                  </td>
                                  <td style={{ padding: "0.65rem 0.75rem", textAlign: "center", fontWeight: "800", color: "#7A1A33" }}>
                                    {ieFin.toFixed(2)}
                                  </td>
                                  <td style={{ padding: "0.65rem 0.75rem", textAlign: "center" }}>
                                    <span
                                      style={{
                                        background: esMejora ? "#D1FAE5" : deltaNum === 0 ? "#F3F4F6" : "#FEE2E2",
                                        color: esMejora ? "#065F46" : deltaNum === 0 ? "#4B5563" : "#991B1B",
                                        padding: "0.2rem 0.5rem",
                                        borderRadius: "9999px",
                                        fontWeight: "800",
                                        fontSize: "0.72rem",
                                      }}
                                    >
                                      {deltaNum > 0 ? `+${deltaNum.toFixed(2)}` : deltaNum.toFixed(2)}
                                    </span>
                                  </td>
                                  <td style={{ padding: "0.65rem 0.75rem", textAlign: "center" }}>
                                    {est.tendencia === "MEJORA_NOTABLE" ? (
                                      <span style={{ color: "#065F46", fontWeight: "800" }}>🚀 Notable</span>
                                    ) : est.tendencia === "PROGRESO_FAVORABLE" ? (
                                      <span style={{ color: "#0369A1", fontWeight: "800" }}>📈 Favorable</span>
                                    ) : est.tendencia === "ESTABLE" ? (
                                      <span style={{ color: "#92400E", fontWeight: "700" }}>⚖️ Estable</span>
                                    ) : (
                                      <span style={{ color: "#991B1B", fontWeight: "800" }}>⚠️ Requiere Apoyo</span>
                                    )}
                                  </td>
                                  <td style={{ padding: "0.65rem 0.75rem", textAlign: "center" }}>
                                    <span
                                      style={{
                                        background: est.nivel_mcer === "C1" ? "#DCFCE7" : est.nivel_mcer === "B2" ? "#DBEAFE" : "#FEF3C7",
                                        color: est.nivel_mcer === "C1" ? "#166534" : est.nivel_mcer === "B2" ? "#1E40AF" : "#B45309",
                                        padding: "0.15rem 0.45rem",
                                        borderRadius: "0.35rem",
                                        fontWeight: "800",
                                        fontSize: "0.7rem",
                                      }}
                                    >
                                      {est.nivel_mcer || "B2"}
                                    </span>
                                  </td>
                                  <td style={{ padding: "0.65rem 0.75rem", textAlign: "center" }}>
                                    <span
                                      style={{
                                        width: "10px",
                                        height: "10px",
                                        borderRadius: "50%",
                                        display: "inline-block",
                                        background: est.estado_semaforo === "VERDE" ? "#10B981" : est.estado_semaforo === "AMARILLO" ? "#F59E0B" : "#EF4444",
                                      }}
                                      title={`Semáforo ${est.estado_semaforo}`}
                                    />
                                  </td>
                                  <td style={{ padding: "0.65rem 0.75rem", color: "#374151", maxWidth: "260px" }}>
                                    {est.diagnostico_avance || "Progreso pedagógico regular."}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Footer de Acciones y Descarga del Modal */}
            <div
              style={{
                background: "#F9FAFB",
                borderTop: "1px solid #E5E7EB",
                padding: "1rem 1.75rem",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "0.75rem",
              }}
            >
              <div style={{ fontSize: "0.78rem", color: "#6B7280" }}>
                Período actual: <strong style={{ color: "#7A1A33" }}>{datosAvance?.periodo_label || "Mes"}</strong> ({datosAvance?.fecha_inicio} al {datosAvance?.fecha_fin})
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                {/* Descargar Reporte Avance en Excel (.xlsx) */}
                <button
                  onClick={() => descargarReporteAvance("xlsx")}
                  disabled={descargando}
                  style={{
                    background: "#9B2242",
                    border: "none",
                    borderRadius: "0.55rem",
                    padding: "0.5rem 1rem",
                    color: "#FFFFFF",
                    fontSize: "0.8rem",
                    fontWeight: "700",
                    cursor: descargando ? "wait" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.45rem",
                    boxShadow: "0 2px 6px rgba(155, 34, 66, 0.25)",
                    transition: "all 0.15s ease",
                  }}
                  onMouseOver={(e) => (e.currentTarget.style.background = "#821B36")}
                  onMouseOut={(e) => (e.currentTarget.style.background = "#9B2242")}
                >
                  <FileSpreadsheet size={15} />
                  <span>Descargar Excel (.xlsx) Formateado</span>
                </button>

                {/* Descargar Reporte Avance en CSV */}
                <button
                  onClick={() => descargarReporteAvance("csv")}
                  disabled={descargando}
                  style={{
                    background: "#FFFFFF",
                    border: "1px solid #D1D5DB",
                    borderRadius: "0.55rem",
                    padding: "0.5rem 0.9rem",
                    color: "#374151",
                    fontSize: "0.8rem",
                    fontWeight: "700",
                    cursor: descargando ? "wait" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.45rem",
                    transition: "all 0.15s ease",
                  }}
                  onMouseOver={(e) => (e.currentTarget.style.background = "#F3F4F6")}
                  onMouseOut={(e) => (e.currentTarget.style.background = "#FFFFFF")}
                >
                  <Download size={15} />
                  <span>Descargar CSV</span>
                </button>

                {/* Cerrar */}
                <button
                  onClick={() => setShowModalAvance(false)}
                  style={{
                    background: "transparent",
                    border: "1px solid #D1D5DB",
                    borderRadius: "0.55rem",
                    padding: "0.5rem 0.85rem",
                    color: "#6B7280",
                    fontSize: "0.8rem",
                    fontWeight: "600",
                    cursor: "pointer",
                  }}
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== MODAL DE INSPECCIÓN CON RESULTADOEVALUACIONVIEW ===================== */}
      {ensayoAInspeccionar && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            background: "#FBF9F9",
            zIndex: 99999,
            overflowY: "auto",
          }}
        >
          <ResultadoEvaluacionView
            ensayo={ensayoAInspeccionar}
            onClose={() => setEnsayoAInspeccionar(null)}
          />
        </div>
      )}
    </div>
  );
}
