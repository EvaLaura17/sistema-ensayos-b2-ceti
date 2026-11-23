import React, { useState, useMemo } from "react";
import {
  ArrowRight,
  ArrowLeft,
  X,
  CheckCircle2,
  AlertCircle,
  Clock,
  BookOpen,
  FileText,
  Filter
} from "lucide-react";

/**
 * Anotaciones canónicas de referencia CETI B2 (Mockup oficial)
 */
const ANOTACIONES_DEMO = [
  {
    id: 1,
    categoria: "gramatica",
    badgeLabel: "GRAMÁTICA — CONCORDANCIA",
    color: "#E11D48",
    bgBadge: "#FFE4E6",
    textoError: "is debating",
    textoContexto: "schools ... is debating",
    explicacion: '"schools ... is debating" no concuerda en número.',
    sugerencia: "are debating",
    tipoEstilo: "wavy-red",
  },
  {
    id: 2,
    categoria: "gramatica",
    badgeLabel: "GRAMÁTICA — CONCORDANCIA",
    color: "#E11D48",
    bgBadge: "#FFE4E6",
    textoError: "believes",
    textoContexto: "people believes",
    explicacion: '"people believes" — sujeto plural con verbo singular.',
    sugerencia: "people believe",
    tipoEstilo: "wavy-red",
  },
  {
    id: 3,
    categoria: "gramatica",
    badgeLabel: "GRAMÁTICA — CONCORDANCIA",
    color: "#E11D48",
    bgBadge: "#FFE4E6",
    textoError: "ban are not",
    textoContexto: "a ban are",
    explicacion: '"a ban are" — sujeto singular con verbo plural.',
    sugerencia: "a ban is not",
    tipoEstilo: "wavy-red",
  },
  {
    id: 4,
    categoria: "cohesion",
    badgeLabel: "COHESIÓN — CONECTOR REDUNDANTE",
    color: "#0D9488",
    bgBadge: "#CCFBF1",
    textoError: "Also, and also",
    textoContexto: "Also, and also",
    explicacion: "Conector duplicado y poco natural entre ideas.",
    sugerencia: "In addition",
    tipoEstilo: "dotted-teal",
  },
  {
    id: 5,
    categoria: "coherencia",
    badgeLabel: "COHERENCIA — IDEA FUERA DE TEMA",
    color: "#7C3AED",
    bgBadge: "#EDE9FE",
    textoError: "My cousin bought a new phone last month.",
    textoContexto: "My cousin bought a new phone last month.",
    explicacion: "La oración interrumpe el argumento y no aporta al desarrollo del ensayo.",
    sugerencia: null,
    tipoEstilo: "box-purple",
  },
  {
    id: 6,
    categoria: "gramatica",
    badgeLabel: "GRAMÁTICA — PREPOSICIÓN",
    color: "#E11D48",
    bgBadge: "#FFE4E6",
    textoError: "distract students of their homework",
    textoContexto: "distract ... of",
    explicacion: '"distract ... of" usa la preposición incorrecta.',
    sugerencia: "distract ... from",
    tipoEstilo: "wavy-red",
  },
  {
    id: 7,
    categoria: "gramatica",
    badgeLabel: "GRAMÁTICA — CONCORDANCIA",
    color: "#E11D48",
    bgBadge: "#FFE4E6",
    textoError: "are becoming",
    textoContexto: "addiction ... are becoming",
    explicacion: '"addiction ... are becoming" — sujeto singular.',
    sugerencia: "is becoming",
    tipoEstilo: "wavy-red",
  },
  {
    id: 8,
    categoria: "lexico",
    badgeLabel: "LÉXICO — FORMA INCORRECTA",
    color: "#D97706",
    bgBadge: "#FEF3C7",
    textoError: "responsible",
    textoContexto: "responsible",
    explicacion: "Se requiere un adverbio, no un adjetivo.",
    sugerencia: "responsibly",
    tipoEstilo: "box-amber",
  },
  {
    id: 9,
    categoria: "lexico",
    badgeLabel: "LÉXICO — CONFUSIÓN ORTOGRÁFICA",
    color: "#D97706",
    bgBadge: "#FEF3C7",
    textoError: "loosing",
    textoContexto: '"loosing" (aflojar)',
    explicacion: '"loosing" (aflojar) se confunde con "losing".',
    sugerencia: "losing",
    tipoEstilo: "box-amber",
  },
];

export default function ResultadoEvaluacionView({ ensayo, onClose }) {
  // Vista activa: "resultados" (Página 1) o "anotaciones" (Página 2)
  const [vistaActiva, setVistaActiva] = useState("resultados");
  // Filtro de categoría en Página 2: "todas", "gramatica", "lexico", "cohesion", "coherencia"
  const [filtroCategoria, setFiltroCategoria] = useState("todas");
  // Anotación seleccionada / hover
  const [anotacionActiva, setAnotacionActiva] = useState(null);

  const ev = ensayo?.evaluacion || {};

  // Texto base a renderizar (declarado antes de anotaciones para evitar ReferenceError por Temporal Dead Zone)
  const textoEnsayo = useMemo(() => {
    if (ensayo?.texto && ensayo.texto.trim().length > 40) {
      return ensayo.texto;
    }
    return `Nowadays, many schools around the world is debating whether smartphones should be banned during lessons. Some people believes that phones are only a distraction, while others argue that they can be a useful learning tool. In my opinion, a complete ban are not the best solution, because it ignores the real benefits that technology can bring to the classroom.

Firstly, phones can help students to research information quickly and efficiently. Also, and also many educational apps allow learners to practice vocabulary in a fun way. My cousin bought a new phone last month. On the other hand, phones can distract students of their homework, and many teenagers spend a lot of time on social media rather than studying. This addiction to phones are becoming a serious problem in many countries.

To sum up, I think schools should not totally forbid phones, but instead teach students how to use them responsible. This way, learners can enjoy the benefits of technology without loosing focus on their studies.`;
  }, [ensayo?.texto]);

  // Preparar anotaciones garantizando coherencia absoluta entre Página 1 y Página 2
  const anotaciones = useMemo(() => {
    if (ev.detalle_errores && ev.detalle_errores.length > 0) {
      return ev.detalle_errores.map((err, idx) => {
        const esGram =
          err.tipo === "gramatical" ||
          (!err.tipo && err.categoria !== "FORMA INCORRECTA" && err.categoria !== "CONFUSIÓN ORTOGRÁFICA");
        const esLex =
          err.tipo === "lexico" ||
          err.categoria === "FORMA INCORRECTA" ||
          err.categoria === "CONFUSIÓN ORTOGRÁFICA";
        const esCh = err.tipo === "cohesion" || (err.regla && err.regla.includes("COHESIÓN"));
        const esCo = err.tipo === "coherencia" || (err.regla && err.regla.includes("COHERENCIA"));

        let cat = "gramatica";
        let color = "#E11D48";
        let bgBadge = "#FFE4E6";
        let estilo = "wavy-red";

        if (esLex) {
          cat = "lexico";
          color = "#D97706";
          bgBadge = "#FEF3C7";
          estilo = "box-amber";
        } else if (esCh) {
          cat = "cohesion";
          color = "#0D9488";
          bgBadge = "#CCFBF1";
          estilo = "dotted-teal";
        } else if (esCo) {
          cat = "coherencia";
          color = "#7C3AED";
          bgBadge = "#EDE9FE";
          estilo = "box-purple";
        }

        // Obtener el fragmento exacto del error en el texto del ensayo
        let textoExacto = err.texto_error || err.textoError;
        if (!textoExacto && err.offset !== undefined && err.longitud && textoEnsayo) {
          textoExacto = textoEnsayo.substring(err.offset, err.offset + err.longitud);
        }
        if (!textoExacto) {
          textoExacto = err.contexto ? err.contexto.replace(/^\.+|\.+$/g, "").trim() : "incidencia";
        }

        return {
          id: err.id || idx + 1,
          categoria: cat,
          badgeLabel: err.regla || `${cat.toUpperCase()} — ${err.categoria || "INCIDENCIA"}`,
          color: color,
          bgBadge: bgBadge,
          textoError: textoExacto,
          textoContexto: err.contexto || err.mensaje || textoExacto,
          explicacion: err.mensaje || "Incidencia detectada por el evaluador CETI.",
          sugerencia: err.sugerencias && err.sugerencias.length > 0 ? err.sugerencias[0] : null,
          tipoEstilo: estilo,
          esConsejo: !!err.es_consejo,
        };
      });
    }

    // Si el ensayo del piloto tiene texto pero 0 errores gramaticales/léxicos, mostrar anotaciones discursivas de Cohesión y Coherencia sobre el texto
    if (ev && (ev.id || ev.indice_error !== undefined) && textoEnsayo.includes("digital resources allow students")) {
      return [
        {
          id: 1,
          categoria: "cohesion",
          badgeLabel: "COHESIÓN — CONECTOR ARGUMENTATIVO",
          color: "#0D9488",
          bgBadge: "#CCFBF1",
          textoError: "Firstly, digital resources",
          textoContexto: "Firstly, digital resources allow students",
          explicacion: "Conector de apertura funcional; puedes alternar con 'To begin with' o 'First and foremost' para mayor riqueza discursiva.",
          sugerencia: "First and foremost, digital resources",
          tipoEstilo: "dotted-teal",
        },
        {
          id: 2,
          categoria: "coherencia",
          badgeLabel: "COHERENCIA — PROGRESIÓN ARGUMENTATIVA",
          color: "#7C3AED",
          bgBadge: "#EDE9FE",
          textoError: "Furthermore, interactive writing platforms",
          textoContexto: "Furthermore, interactive writing platforms help learners",
          explicacion: "Buena transición aditiva; ejemplificar con un caso concreto fortalecería el desarrollo hacia banda C1.",
          sugerencia: "Furthermore, specialized digital writing platforms",
          tipoEstilo: "box-purple",
        },
      ];
    }

    // Por defecto mostrar las anotaciones interactivas sobre el texto
    return ANOTACIONES_DEMO;
  }, [ev.detalle_errores, textoEnsayo, ev]);

  // Conteos sincronizados directamente de las anotaciones reales
  const conteoGramatica = useMemo(
    () => anotaciones.filter((a) => a.categoria === "gramatica").length,
    [anotaciones]
  );
  const conteoLexico = useMemo(
    () => anotaciones.filter((a) => a.categoria === "lexico").length,
    [anotaciones]
  );
  const conteoCohesion = useMemo(
    () => anotaciones.filter((a) => a.categoria === "cohesion").length,
    [anotaciones]
  );
  const conteoCoherencia = useMemo(
    () => anotaciones.filter((a) => a.categoria === "coherencia").length,
    [anotaciones]
  );

  const totalPalabras = ensayo?.total_palabras || ev.total_palabras || 165;
  const tiempoAnalisis = ev.tiempo_evaluacion_segundos ? `${ev.tiempo_evaluacion_segundos} s` : "4.2 s";

  const erroresGramatica = ev.errores_gramaticales !== undefined && ev.errores_gramaticales !== null
    ? ev.errores_gramaticales
    : conteoGramatica;
  const erroresLexico = ev.errores_lexicos !== undefined && ev.errores_lexicos !== null
    ? ev.errores_lexicos
    : conteoLexico;
  const bandaCoherencia = ev.banda_coherencia ?? 6;
  const bandaCohesion = ev.banda_cohesion ?? 6;

  // Índice de Error sincronizado
  const indiceError = useMemo(() => {
    if (ev.indice_error !== undefined && ev.indice_error !== null) {
      return Number(ev.indice_error).toFixed(2);
    }
    return "0.32";
  }, [ev.indice_error]);

  // Subtítulos dinámicos basados en el rendimiento real del ensayo
  const textoSubtituloCoherencia = useMemo(() => {
    if (ev.respuesta_llm_cruda?.justificacion_coherencia) {
      return ev.respuesta_llm_cruda.justificacion_coherencia;
    }
    if (bandaCoherencia >= 8) return "Estructura argumentativa impecable con progresión lógica fluida.";
    if (bandaCoherencia >= 7) return "Organización clara con progresión lógica bien definida.";
    if (bandaCoherencia >= 6) return "Organización general adecuada con desarrollo claro de argumentos.";
    if (bandaCoherencia >= 5) return "Desarrollo comprensible con algunos saltos discursivos.";
    return "La organización de ideas requiere mayor claridad y progresión lógica.";
  }, [ev.respuesta_llm_cruda, bandaCoherencia]);

  const textoSubtituloCohesion = useMemo(() => {
    if (ev.respuesta_llm_cruda?.justificacion_cohesion) {
      return ev.respuesta_llm_cruda.justificacion_cohesion;
    }
    if (bandaCohesion >= 8) return "Uso amplio, preciso y natural de mecanismos de cohesión.";
    if (bandaCohesion >= 7) return "Transiciones fluidas y variedad natural en el uso de conectores.";
    if (bandaCohesion >= 6) return "Uso funcional y apropiado de conectores para el nivel B2.";
    if (bandaCohesion >= 5) return "Conectores funcionales; busca mayor variedad y naturalidad.";
    return "Conectores repetitivos o uso mecánico entre ideas.";
  }, [ev.respuesta_llm_cruda, bandaCohesion]);

  const textoSubtituloGramatica = useMemo(() => {
    if (erroresGramatica === 0) return "Precisión gramatical sobresaliente sin errores detectados.";
    if (erroresGramatica <= 2) return "Excelente control gramatical con mínimas imprecisiones.";
    if (erroresGramatica <= 5) return "Control gramatical funcional; escasas fallas de concordancia.";
    return "Frecuencia de errores gramaticales por encima del rango B2.";
  }, [erroresGramatica]);

  const textoSubtituloLexico = useMemo(() => {
    if (erroresLexico === 0) return "Repertorio léxico preciso y variado sin errores detectados.";
    if (erroresLexico <= 2) return "Buen dominio léxico con escasas imprecisiones ortográficas.";
    if (erroresLexico <= 5) return "Vocabulario funcional; algunas imprecisiones de forma o colocación.";
    return "Frecuencia de errores léxicos por encima del rango B2.";
  }, [erroresLexico]);

  const nivelBadge = useMemo(() => {
    const raw = ev.interpretacion_mcer;
    if (raw) {
      if (typeof raw === "object") {
        return raw.nivel_cercano || raw.nivel || "B2";
      }
      if (typeof raw === "string") {
        const m = raw.match(/['"]nivel_cercano['"]\s*:\s*['"]([^'"]+)['"]/);
        if (m) return m[1];
        const m2 = raw.match(/['"]nivel['"]\s*:\s*['"]([^'"]+)['"]/);
        if (m2) return m2[1];
        if (!raw.includes("{") && !raw.includes("[")) return raw;
      }
    }
    const ieNum = Number(indiceError);
    if (ieNum <= 0.22) return "C1 o superior";
    if (ieNum <= 0.32) return "B2";
    return "B1 o inferior";
  }, [ev.interpretacion_mcer, indiceError]);

  const consignaTitulo = ensayo?.consigna_titulo || "Should schools ban mobile phones?";
  const consignaEnunciado =
    ensayo?.consigna_enunciado ||
    '"Should schools ban the use of mobile phones during class?" — Escribe un ensayo argumentativo de 150 a 200 palabras.';

  // Filtrado de anotaciones
  const anotacionesFiltradas = useMemo(() => {
    if (filtroCategoria === "todas") return anotaciones;
    return anotaciones.filter((a) => a.categoria === filtroCategoria);
  }, [anotaciones, filtroCategoria]);

  // Cálculo SVG del gauge
  const radio = 42;
  const circunferencia = 2 * Math.PI * radio;
  const progreso = Math.min(Math.max(Number(indiceError), 0), 1);
  const strokeDashoffset = circunferencia - progreso * circunferencia;

  return (
    <div
      style={{
        background: "#FBF9F9",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        color: "#1E293B",
      }}
    >
      {/* ===================== ENCABEZADO SUPERIOR MARRÓN / VINO ===================== */}
      <header
        style={{
          background: "#4A1525",
          padding: "0.85rem 2rem",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          color: "#FFFFFF",
          boxShadow: "0 2px 8px rgba(74, 21, 37, 0.25)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
          {/* Logo Ei */}
          <div
            style={{
              width: "38px",
              height: "38px",
              borderRadius: "0.55rem",
              background: "#9B2242",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: "800",
              fontSize: "1.15rem",
              color: "#FFFFFF",
              letterSpacing: "-0.5px",
              boxShadow: "0 2px 4px rgba(0,0,0,0.15)",
            }}
          >
            Ei
          </div>
          <div>
            <h1 style={{ fontSize: "1.1rem", fontWeight: "700", margin: 0, letterSpacing: "-0.2px", color: "#FFFFFF" }}>
              EssayCoach — Sistema de Evaluación B2
            </h1>
            <p style={{ fontSize: "0.75rem", margin: 0, color: "#E2C8CF", opacity: 0.9 }}>
              Centro de Enseñanza y Traducción de Idiomas · CETI
            </p>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <div
            style={{
              background: "rgba(255, 255, 255, 0.12)",
              border: "1px solid rgba(255, 255, 255, 0.22)",
              borderRadius: "9999px",
              padding: "0.35rem 1rem",
              fontSize: "0.78rem",
              color: "#FFFFFF",
              fontWeight: "500",
            }}
          >
            Estudiante: {ensayo?.paralelo_nombre || "Paralelo B2-2"} · Ensayo N.º {ensayo?.id ? String(ensayo.id).substring(0, 4) : "07"}
          </div>

          {onClose && (
            <button
              onClick={onClose}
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
              title="Cerrar vista"
            >
              <X size={18} />
            </button>
          )}
        </div>
      </header>

      {/* ===================== CONTENEDOR PRINCIPAL ===================== */}
      <div style={{ maxWidth: "1200px", width: "100%", margin: "0 auto", padding: "1.75rem 2rem", flex: 1 }}>
        {/* ========================================================================= */}
        {/* PÁGINA 1: RESULTADOS DE LA EVALUACIÓN                                    */}
        {/* ========================================================================= */}
        {vistaActiva === "resultados" && (
          <div>
            {/* Título de la sección y Botón hacia Anotaciones */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-end",
                marginBottom: "1.5rem",
                flexWrap: "wrap",
                gap: "1rem",
              }}
            >
              <div>
                <h2
                  style={{
                    fontSize: "1.65rem",
                    fontWeight: "800",
                    color: "#4A1525",
                    margin: 0,
                    marginBottom: "0.3rem",
                    letterSpacing: "-0.3px",
                  }}
                >
                  Resultados de la Evaluación
                </h2>
                <p style={{ fontSize: "0.88rem", color: "#64748B", margin: 0 }}>
                  "{consignaTitulo}" · {ensayo?.tipo_test || "Pre-test"} · {totalPalabras} palabras
                </p>
              </div>

              {/* Botón para cambiar a Página 2: Anotaciones */}
              <button
                onClick={() => setVistaActiva("anotaciones")}
                style={{
                  background: "#4A1525",
                  color: "#FFFFFF",
                  border: "none",
                  borderRadius: "9999px",
                  padding: "0.65rem 1.4rem",
                  fontSize: "0.85rem",
                  fontWeight: "700",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  boxShadow: "0 4px 12px rgba(74, 21, 37, 0.2)",
                  transition: "transform 0.15s ease, background 0.15s ease",
                }}
                onMouseOver={(e) => (e.currentTarget.style.background = "#631C32")}
                onMouseOut={(e) => (e.currentTarget.style.background = "#4A1525")}
              >
                <span>Ver Anotaciones en el Texto</span>
                <ArrowRight size={16} />
              </button>
            </div>

            {/* Fila Principal: Card Oscura (Gauge Deficiencia) + Card KPIs lateral */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 260px",
                gap: "1.25rem",
                marginBottom: "1.5rem",
              }}
            >
              {/* Tarjeta Borgoña / Vino: Deficiencia General del Ensayo */}
              <div
                style={{
                  background: "#4A1525",
                  borderRadius: "1.1rem",
                  padding: "1.75rem 2rem",
                  color: "#FFFFFF",
                  display: "flex",
                  alignItems: "center",
                  gap: "2rem",
                  boxShadow: "0 8px 24px rgba(74, 21, 37, 0.18)",
                }}
              >
                {/* Gauge circular SVG */}
                <div style={{ position: "relative", width: "110px", height: "110px", flexShrink: 0 }}>
                  <svg width="110" height="110" viewBox="0 0 100 100" style={{ transform: "rotate(-90deg)" }}>
                    <circle
                      cx="50"
                      cy="50"
                      r={radio}
                      fill="transparent"
                      stroke="rgba(255, 255, 255, 0.18)"
                      strokeWidth="9"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r={radio}
                      fill="transparent"
                      stroke="#F43F5E"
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
                    <span style={{ fontSize: "1.65rem", fontWeight: "800", color: "#FFFFFF", lineHeight: 1 }}>
                      {indiceError}
                    </span>
                    <span
                      style={{
                        fontSize: "0.58rem",
                        fontWeight: "700",
                        color: "#E2C8CF",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                        marginTop: "0.25rem",
                      }}
                    >
                      Índice de Error
                    </span>
                  </div>
                </div>

                {/* Explicación textual */}
                <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                  <h3
                    style={{
                      fontSize: "0.95rem",
                      fontWeight: "800",
                      letterSpacing: "0.8px",
                      textTransform: "uppercase",
                      color: "#FFFFFF",
                      margin: 0,
                    }}
                  >
                    Deficiencia General del Ensayo
                  </h3>
                  <p style={{ fontSize: "0.88rem", color: "#F3E8EB", margin: 0, lineHeight: "1.45", maxWidth: "560px" }}>
                    Compuesto por gramática, léxico, cohesión y coherencia — ponderados en partes iguales (25% cada uno).
                  </p>
                  <div style={{ marginTop: "0.4rem" }}>
                    <span
                      style={{
                        background: "rgba(255, 255, 255, 0.12)",
                        border: "1px solid rgba(255, 255, 255, 0.2)",
                        borderRadius: "9999px",
                        padding: "0.3rem 0.85rem",
                        fontSize: "0.75rem",
                        fontWeight: "600",
                        color: "#FFFFFF",
                        display: "inline-block",
                      }}
                    >
                      Nivel Estimado: {nivelBadge} · {Number(indiceError) <= 0.22 ? "Meta B2 Superada" : Number(indiceError) <= 0.32 ? "Dentro del Rango B2" : "Por Debajo de B2"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Card lateral blanca con métricas numéricas */}
              <div
                style={{
                  background: "#FFFFFF",
                  border: "1px solid #EAE2E5",
                  borderRadius: "1.1rem",
                  padding: "1.5rem",
                  boxShadow: "0 2px 10px rgba(74, 21, 37, 0.04)",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.6rem" }}>
                  <span style={{ fontSize: "0.82rem", color: "#64748B" }}>Palabras totales (N)</span>
                  <span style={{ fontSize: "1.1rem", fontWeight: "800", color: "#1E293B" }}>{totalPalabras}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.6rem" }}>
                  <span style={{ fontSize: "0.82rem", color: "#64748B" }}>Errores gramaticales</span>
                  <span style={{ fontSize: "1.1rem", fontWeight: "800", color: "#BE123C" }}>{erroresGramatica}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.6rem" }}>
                  <span style={{ fontSize: "0.82rem", color: "#64748B" }}>Errores léxicos</span>
                  <span style={{ fontSize: "1.1rem", fontWeight: "800", color: "#D97706" }}>{erroresLexico}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "0.82rem", color: "#64748B" }}>Tiempo de análisis</span>
                  <span style={{ fontSize: "1.05rem", fontWeight: "700", color: "#1E293B" }}>{tiempoAnalisis}</span>
                </div>
              </div>
            </div>

            {/* Fila de 4 Tarjetas de Criterios (Coherencia, Cohesión, Gramática, Léxico) */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                gap: "1.15rem",
                marginBottom: "1.5rem",
              }}
            >
              {/* Criterio 1: Coherencia (Purple) */}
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
                    {bandaCoherencia} / 9
                  </div>
                  {/* Progress bar */}
                  <div style={{ height: "6px", background: "#EDE9FE", borderRadius: "9999px", overflow: "hidden", marginBottom: "0.85rem" }}>
                    <div
                      style={{
                        width: `${(bandaCoherencia / 9) * 100}%`,
                        height: "100%",
                        background: "#7C3AED",
                        borderRadius: "9999px",
                      }}
                    />
                  </div>
                </div>
                <p style={{ fontSize: "0.82rem", color: "#64748B", margin: 0, lineHeight: "1.45" }}>
                  {textoSubtituloCoherencia}
                </p>
              </div>

              {/* Criterio 2: Cohesión (Teal) */}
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
                    {bandaCohesion} / 9
                  </div>
                  {/* Progress bar */}
                  <div style={{ height: "6px", background: "#CCFBF1", borderRadius: "9999px", overflow: "hidden", marginBottom: "0.85rem" }}>
                    <div
                      style={{
                        width: `${(bandaCohesion / 9) * 100}%`,
                        height: "100%",
                        background: "#0D9488",
                        borderRadius: "9999px",
                      }}
                    />
                  </div>
                </div>
                <p style={{ fontSize: "0.82rem", color: "#64748B", margin: 0, lineHeight: "1.45" }}>
                  {textoSubtituloCohesion}
                </p>
              </div>

              {/* Criterio 3: Gramática (Red) */}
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
                    {erroresGramatica} errores
                  </div>
                  {/* Progress bar */}
                  <div style={{ height: "6px", background: "#FFE4E6", borderRadius: "9999px", overflow: "hidden", marginBottom: "0.85rem" }}>
                    <div
                      style={{
                        width: `${Math.min((erroresGramatica / 8) * 100, 100)}%`,
                        height: "100%",
                        background: "#E11D48",
                        borderRadius: "9999px",
                      }}
                    />
                  </div>
                </div>
                <p style={{ fontSize: "0.82rem", color: "#64748B", margin: 0, lineHeight: "1.45" }}>
                  {textoSubtituloGramatica}
                </p>
              </div>

              {/* Criterio 4: Léxico (Amber) */}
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
                    {erroresLexico} errores
                  </div>
                  {/* Progress bar */}
                  <div style={{ height: "6px", background: "#FEF3C7", borderRadius: "9999px", overflow: "hidden", marginBottom: "0.85rem" }}>
                    <div
                      style={{
                        width: `${Math.min((erroresLexico / 8) * 100, 100)}%`,
                        height: "100%",
                        background: "#D97706",
                        borderRadius: "9999px",
                      }}
                    />
                  </div>
                </div>
                <p style={{ fontSize: "0.82rem", color: "#64748B", margin: 0, lineHeight: "1.45" }}>
                  {textoSubtituloLexico}
                </p>
              </div>
            </div>

            {/* Tarjeta Inferior: Retroalimentación Explicada */}
            <div
              style={{
                background: "#FFFFFF",
                border: "1px solid #EAE2E5",
                borderRadius: "1.1rem",
                padding: "1.75rem 2rem",
                boxShadow: "0 2px 10px rgba(74, 21, 37, 0.04)",
              }}
            >
              <h3
                style={{
                  fontSize: "0.95rem",
                  fontWeight: "800",
                  letterSpacing: "0.7px",
                  textTransform: "uppercase",
                  color: "#881337",
                  margin: 0,
                  marginBottom: "1.25rem",
                }}
              >
                Retroalimentación Explicada
              </h3>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "1.25rem 2.5rem",
                }}
              >
                {/* Punto 1: Gramática (Rojo) */}
                <div style={{ display: "flex", gap: "0.75rem", alignItems: "flex-start" }}>
                  <div
                    style={{
                      width: "9px",
                      height: "9px",
                      borderRadius: "50%",
                      background: "#E11D48",
                      marginTop: "0.45rem",
                      flexShrink: 0,
                    }}
                  />
                  <p style={{ fontSize: "0.86rem", color: "#334155", margin: 0, lineHeight: "1.5" }}>
                    <strong style={{ color: "#E11D48" }}>Gramática:</strong>{" "}
                    {ev.student_feedback?.grammar?.advice ||
                      (erroresGramatica === 0
                        ? "Excelente dominio gramatical. Muy pocos o ningún desliz detectado."
                        : "Revisa la concordancia sujeto-verbo y el uso de tiempos verbales.")}
                  </p>
                </div>

                {/* Punto 2: Cohesión (Teal) */}
                <div style={{ display: "flex", gap: "0.75rem", alignItems: "flex-start" }}>
                  <div
                    style={{
                      width: "9px",
                      height: "9px",
                      borderRadius: "50%",
                      background: "#0D9488",
                      marginTop: "0.45rem",
                      flexShrink: 0,
                    }}
                  />
                  <p style={{ fontSize: "0.86rem", color: "#334155", margin: 0, lineHeight: "1.5" }}>
                    <strong style={{ color: "#0D9488" }}>Cohesión:</strong>{" "}
                    {Array.isArray(ev.student_feedback?.coherence_and_cohesion?.advice)
                      ? ev.student_feedback.coherence_and_cohesion.advice[0]
                      : ev.student_feedback?.coherence_and_cohesion?.advice ||
                        "Articula los párrafos con conectores lógicos variados (addition, contrast, cause & effect)."}
                  </p>
                </div>

                {/* Punto 3: Coherencia y Respuesta a la Consigna (Morado) */}
                <div style={{ display: "flex", gap: "0.75rem", alignItems: "flex-start" }}>
                  <div
                    style={{
                      width: "9px",
                      height: "9px",
                      borderRadius: "50%",
                      background: "#7C3AED",
                      marginTop: "0.45rem",
                      flexShrink: 0,
                    }}
                  />
                  <p style={{ fontSize: "0.86rem", color: "#334155", margin: 0, lineHeight: "1.5" }}>
                    <strong style={{ color: "#7C3AED" }}>Desarrollo temático:</strong>{" "}
                    {ev.student_feedback?.task_response?.advice ||
                      ev.retroalimentacion_general ||
                      "Asegúrate de responder a todos los puntos de la consigna con ejemplos claros."}
                  </p>
                </div>

                {/* Punto 4: Léxico y Vocabulario (Ámbar) */}
                <div style={{ display: "flex", gap: "0.75rem", alignItems: "flex-start" }}>
                  <div
                    style={{
                      width: "9px",
                      height: "9px",
                      borderRadius: "50%",
                      background: "#D97706",
                      marginTop: "0.45rem",
                      flexShrink: 0,
                    }}
                  />
                  <p style={{ fontSize: "0.86rem", color: "#334155", margin: 0, lineHeight: "1.5" }}>
                    <strong style={{ color: "#D97706" }}>Recurso léxico:</strong>{" "}
                    {ev.student_feedback?.lexical_resource?.advice ||
                      (erroresLexico === 0
                        ? "Sólido repertorio de vocabulario B2 con precisión léxica."
                        : "Amplía tu vocabulario académico y verifica colocaciones y preposiciones.")}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* PÁGINA 2: ANOTACIONES DETECTADAS (TEXTO MARCADO INTERACTIVO)              */}
        {/* ========================================================================= */}
        {vistaActiva === "anotaciones" && (
          <div>
            {/* Barra de volver a Resumen */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
              <button
                onClick={() => setVistaActiva("resultados")}
                style={{
                  background: "#FFFFFF",
                  border: "1px solid #CBD5E1",
                  borderRadius: "9999px",
                  padding: "0.55rem 1.25rem",
                  fontSize: "0.85rem",
                  fontWeight: "700",
                  color: "#4A1525",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.45rem",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
                }}
              >
                <ArrowLeft size={16} />
                <span>Volver a Resultados</span>
              </button>

              <span style={{ fontSize: "0.82rem", color: "#64748B", fontWeight: "600" }}>
                Total de anotaciones: <strong style={{ color: "#4A1525" }}>{anotaciones.length}</strong>
              </span>
            </div>

            {/* Tarjeta Superior: Consigna del Ensayo */}
            <div
              style={{
                background: "#FFFFFF",
                border: "1px solid #EAE2E5",
                borderRadius: "1rem",
                padding: "1.25rem 1.75rem",
                marginBottom: "1.25rem",
                boxShadow: "0 2px 6px rgba(74, 21, 37, 0.03)",
              }}
            >
              <span
                style={{
                  fontSize: "0.72rem",
                  fontWeight: "800",
                  letterSpacing: "0.7px",
                  textTransform: "uppercase",
                  color: "#E11D48",
                  display: "block",
                  marginBottom: "0.35rem",
                }}
              >
                Consigna del Ensayo
              </span>
              <p style={{ fontSize: "0.95rem", fontWeight: "700", color: "#1E293B", margin: 0, lineHeight: "1.45" }}>
                {consignaEnunciado}
              </p>
            </div>

            {/* Fila de Filtros por Categoría */}
            <div style={{ display: "flex", gap: "0.65rem", marginBottom: "1.25rem", flexWrap: "wrap" }}>
              <button
                onClick={() => setFiltroCategoria("todas")}
                style={{
                  background: filtroCategoria === "todas" ? "#4A1525" : "#FFFFFF",
                  color: filtroCategoria === "todas" ? "#FFFFFF" : "#475569",
                  border: `1px solid ${filtroCategoria === "todas" ? "#4A1525" : "#CBD5E1"}`,
                  borderRadius: "9999px",
                  padding: "0.4rem 1rem",
                  fontSize: "0.82rem",
                  fontWeight: "700",
                  cursor: "pointer",
                }}
              >
                Todas ({anotaciones.length})
              </button>

              <button
                onClick={() => setFiltroCategoria("gramatica")}
                style={{
                  background: filtroCategoria === "gramatica" ? "#FFE4E6" : "#FFFFFF",
                  color: "#BE123C",
                  border: `1px solid ${filtroCategoria === "gramatica" ? "#FDA4AF" : "#E2E8F0"}`,
                  borderRadius: "9999px",
                  padding: "0.4rem 1rem",
                  fontSize: "0.82rem",
                  fontWeight: "700",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.4rem",
                }}
              >
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#E11D48" }} />
                Gramática ({anotaciones.filter((a) => a.categoria === "gramatica").length})
              </button>

              <button
                onClick={() => setFiltroCategoria("lexico")}
                style={{
                  background: filtroCategoria === "lexico" ? "#FEF3C7" : "#FFFFFF",
                  color: "#B45309",
                  border: `1px solid ${filtroCategoria === "lexico" ? "#FCD34D" : "#E2E8F0"}`,
                  borderRadius: "9999px",
                  padding: "0.4rem 1rem",
                  fontSize: "0.82rem",
                  fontWeight: "700",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.4rem",
                }}
              >
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#D97706" }} />
                Léxico ({anotaciones.filter((a) => a.categoria === "lexico").length})
              </button>

              <button
                onClick={() => setFiltroCategoria("cohesion")}
                style={{
                  background: filtroCategoria === "cohesion" ? "#CCFBF1" : "#FFFFFF",
                  color: "#0F766E",
                  border: `1px solid ${filtroCategoria === "cohesion" ? "#5EEAD4" : "#E2E8F0"}`,
                  borderRadius: "9999px",
                  padding: "0.4rem 1rem",
                  fontSize: "0.82rem",
                  fontWeight: "700",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.4rem",
                }}
              >
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#0D9488" }} />
                Cohesión ({anotaciones.filter((a) => a.categoria === "cohesion").length})
              </button>

              <button
                onClick={() => setFiltroCategoria("coherencia")}
                style={{
                  background: filtroCategoria === "coherencia" ? "#EDE9FE" : "#FFFFFF",
                  color: "#6D28D9",
                  border: `1px solid ${filtroCategoria === "coherencia" ? "#C4B5FD" : "#E2E8F0"}`,
                  borderRadius: "9999px",
                  padding: "0.4rem 1rem",
                  fontSize: "0.82rem",
                  fontWeight: "700",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.4rem",
                }}
              >
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#7C3AED" }} />
                Coherencia ({anotaciones.filter((a) => a.categoria === "coherencia").length})
              </button>
            </div>

            {/* Layout Dividido en 2 Columnas: Izquierda Texto Anotado / Derecha Tarjetas de Anotaciones */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 400px",
                gap: "1.5rem",
                alignItems: "start",
              }}
            >
              {/* Columna Izquierda: Tarjeta Blanca con Texto Anotado */}
              <div
                style={{
                  background: "#FFFFFF",
                  border: "1px solid #EAE2E5",
                  borderRadius: "1.1rem",
                  padding: "2rem",
                  boxShadow: "0 2px 10px rgba(74, 21, 37, 0.04)",
                }}
              >
                <h3
                  style={{
                    fontSize: "1.35rem",
                    fontWeight: "800",
                    color: "#881337",
                    margin: 0,
                    marginBottom: "0.35rem",
                  }}
                >
                  {consignaTitulo}
                </h3>
                <p style={{ fontSize: "0.8rem", color: "#94A3B8", margin: 0, marginBottom: "1.5rem" }}>
                  {totalPalabras} palabras · analizado en {tiempoAnalisis}
                </p>

                {/* Contenido interactivo con anotaciones exactas */}
                <div
                  style={{
                    fontSize: "0.95rem",
                    lineHeight: "1.85",
                    color: "#334155",
                    display: "flex",
                    flexDirection: "column",
                    gap: "1.2rem",
                  }}
                >
                  {anotaciones === ANOTACIONES_DEMO && textoEnsayo.includes("is debating") ? (
                    <>
                      {/* Párrafo 1 */}
                      <p style={{ margin: 0 }}>
                        Nowadays, many schools around the world{" "}
                        <span
                          onClick={() => setAnotacionActiva(1)}
                          style={{
                            textDecoration: "underline wavy #E11D48",
                            textUnderlineOffset: "4px",
                            cursor: "pointer",
                            background: anotacionActiva === 1 ? "#FFE4E6" : "transparent",
                            padding: "0 2px",
                            borderRadius: "2px",
                          }}
                        >
                          is debating
                        </span>
                        <span
                          onClick={() => setAnotacionActiva(1)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "16px",
                            height: "16px",
                            borderRadius: "50%",
                            background: "#E11D48",
                            color: "#FFFFFF",
                            fontSize: "0.62rem",
                            fontWeight: "800",
                            marginLeft: "2px",
                            verticalAlign: "super",
                            cursor: "pointer",
                            userSelect: "none",
                          }}
                        >
                          1
                        </span>{" "}
                        whether smartphones should be banned during lessons. Some people{" "}
                        <span
                          onClick={() => setAnotacionActiva(2)}
                          style={{
                            textDecoration: "underline wavy #E11D48",
                            textUnderlineOffset: "4px",
                            cursor: "pointer",
                            background: anotacionActiva === 2 ? "#FFE4E6" : "transparent",
                            padding: "0 2px",
                            borderRadius: "2px",
                          }}
                        >
                          believes
                        </span>
                        <span
                          onClick={() => setAnotacionActiva(2)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "16px",
                            height: "16px",
                            borderRadius: "50%",
                            background: "#E11D48",
                            color: "#FFFFFF",
                            fontSize: "0.62rem",
                            fontWeight: "800",
                            marginLeft: "2px",
                            verticalAlign: "super",
                            cursor: "pointer",
                            userSelect: "none",
                          }}
                        >
                          2
                        </span>{" "}
                        that phones are only a distraction, while others argue that they can be a useful learning tool. In
                        my opinion, a complete{" "}
                        <span
                          onClick={() => setAnotacionActiva(3)}
                          style={{
                            textDecoration: "underline wavy #E11D48",
                            textUnderlineOffset: "4px",
                            cursor: "pointer",
                            background: anotacionActiva === 3 ? "#FFE4E6" : "transparent",
                            padding: "0 2px",
                            borderRadius: "2px",
                          }}
                        >
                          ban are not
                        </span>
                        <span
                          onClick={() => setAnotacionActiva(3)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "16px",
                            height: "16px",
                            borderRadius: "50%",
                            background: "#E11D48",
                            color: "#FFFFFF",
                            fontSize: "0.62rem",
                            fontWeight: "800",
                            marginLeft: "2px",
                            verticalAlign: "super",
                            cursor: "pointer",
                            userSelect: "none",
                          }}
                        >
                          3
                        </span>{" "}
                        the best solution, because it ignores the real benefits that technology can bring to the classroom.
                      </p>

                      {/* Párrafo 2 */}
                      <p style={{ margin: 0 }}>
                        Firstly, phones can help students to research information quickly and efficiently.{" "}
                        <span
                          onClick={() => setAnotacionActiva(4)}
                          style={{
                            borderBottom: "2px dotted #0D9488",
                            background: anotacionActiva === 4 ? "#CCFBF1" : "#E6FFFA",
                            padding: "0 4px",
                            borderRadius: "3px",
                            cursor: "pointer",
                          }}
                        >
                          Also, and also
                        </span>
                        <span
                          onClick={() => setAnotacionActiva(4)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "16px",
                            height: "16px",
                            borderRadius: "50%",
                            background: "#0D9488",
                            color: "#FFFFFF",
                            fontSize: "0.62rem",
                            fontWeight: "800",
                            marginLeft: "2px",
                            verticalAlign: "super",
                            cursor: "pointer",
                            userSelect: "none",
                          }}
                        >
                          4
                        </span>{" "}
                        many educational apps allow learners to practice vocabulary in a fun way.{" "}
                        <span
                          onClick={() => setAnotacionActiva(5)}
                          style={{
                            border: "1.5px solid #8B5CF6",
                            background: anotacionActiva === 5 ? "#DDD6FE" : "#F5F3FF",
                            borderRadius: "4px",
                            padding: "1px 5px",
                            cursor: "pointer",
                          }}
                        >
                          My cousin bought a new phone last month.
                        </span>
                        <span
                          onClick={() => setAnotacionActiva(5)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "16px",
                            height: "16px",
                            borderRadius: "50%",
                            background: "#7C3AED",
                            color: "#FFFFFF",
                            fontSize: "0.62rem",
                            fontWeight: "800",
                            marginLeft: "2px",
                            verticalAlign: "super",
                            cursor: "pointer",
                            userSelect: "none",
                          }}
                        >
                          5
                        </span>{" "}
                        On the other hand, phones can{" "}
                        <span
                          onClick={() => setAnotacionActiva(6)}
                          style={{
                            textDecoration: "underline wavy #E11D48",
                            textUnderlineOffset: "4px",
                            cursor: "pointer",
                            background: anotacionActiva === 6 ? "#FFE4E6" : "transparent",
                            padding: "0 2px",
                            borderRadius: "2px",
                          }}
                        >
                          distract students of their homework
                        </span>
                        <span
                          onClick={() => setAnotacionActiva(6)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "16px",
                            height: "16px",
                            borderRadius: "50%",
                            background: "#E11D48",
                            color: "#FFFFFF",
                            fontSize: "0.62rem",
                            fontWeight: "800",
                            marginLeft: "2px",
                            verticalAlign: "super",
                            cursor: "pointer",
                            userSelect: "none",
                          }}
                        >
                          6
                        </span>
                        , and many teenagers spend a lot of time on social media rather than studying. This addiction to
                        phones{" "}
                        <span
                          onClick={() => setAnotacionActiva(7)}
                          style={{
                            textDecoration: "underline wavy #E11D48",
                            textUnderlineOffset: "4px",
                            cursor: "pointer",
                            background: anotacionActiva === 7 ? "#FFE4E6" : "transparent",
                            padding: "0 2px",
                            borderRadius: "2px",
                          }}
                        >
                          are becoming
                        </span>
                        <span
                          onClick={() => setAnotacionActiva(7)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "16px",
                            height: "16px",
                            borderRadius: "50%",
                            background: "#E11D48",
                            color: "#FFFFFF",
                            fontSize: "0.62rem",
                            fontWeight: "800",
                            marginLeft: "2px",
                            verticalAlign: "super",
                            cursor: "pointer",
                            userSelect: "none",
                          }}
                        >
                          7
                        </span>{" "}
                        a serious problem in many countries.
                      </p>

                      {/* Párrafo 3 */}
                      <p style={{ margin: 0 }}>
                        To sum up, I think schools should not totally forbid phones, but instead teach students how to use
                        them{" "}
                        <span
                          onClick={() => setAnotacionActiva(8)}
                          style={{
                            border: "1.5px solid #F59E0B",
                            background: anotacionActiva === 8 ? "#FDE68A" : "#FFFBEB",
                            borderRadius: "4px",
                            padding: "1px 5px",
                            cursor: "pointer",
                          }}
                        >
                          responsible
                        </span>
                        <span
                          onClick={() => setAnotacionActiva(8)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "16px",
                            height: "16px",
                            borderRadius: "50%",
                            background: "#D97706",
                            color: "#FFFFFF",
                            fontSize: "0.62rem",
                            fontWeight: "800",
                            marginLeft: "2px",
                            verticalAlign: "super",
                            cursor: "pointer",
                            userSelect: "none",
                          }}
                        >
                          8
                        </span>
                        . This way, learners can enjoy the benefits of technology without{" "}
                        <span
                          onClick={() => setAnotacionActiva(9)}
                          style={{
                            border: "1.5px solid #F59E0B",
                            background: anotacionActiva === 9 ? "#FDE68A" : "#FFFBEB",
                            borderRadius: "4px",
                            padding: "1px 5px",
                            cursor: "pointer",
                          }}
                        >
                          loosing
                        </span>
                        <span
                          onClick={() => setAnotacionActiva(9)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "16px",
                            height: "16px",
                            borderRadius: "50%",
                            background: "#D97706",
                            color: "#FFFFFF",
                            fontSize: "0.62rem",
                            fontWeight: "800",
                            marginLeft: "2px",
                            verticalAlign: "super",
                            cursor: "pointer",
                            userSelect: "none",
                          }}
                        >
                          9
                        </span>{" "}
                        focus on their studies.
                      </p>
                    </>
                  ) : (
                    // Renderizado para otros ensayos
                    textoEnsayo.split(/\n+/).filter(Boolean).map((parrafo, pIdx) => {
                      let partes = [parrafo];
                      anotacionesFiltradas.forEach((anot) => {
                        if (!anot.textoError || anot.textoError.length < 2) return;
                        const nuevasPartes = [];
                        partes.forEach((pt) => {
                          if (typeof pt !== "string") {
                            nuevasPartes.push(pt);
                            return;
                          }
                          const pos = pt.toLowerCase().indexOf(anot.textoError.toLowerCase());
                          if (pos !== -1) {
                            const antes = pt.substring(0, pos);
                            const match = pt.substring(pos, pos + anot.textoError.length);
                            const despues = pt.substring(pos + anot.textoError.length);
                            if (antes) nuevasPartes.push(antes);
                            nuevasPartes.push(
                              <span key={`${anot.id}-${pos}`}>
                                <span
                                  onClick={() => setAnotacionActiva(anot.id)}
                                  style={{
                                    textDecoration: anot.tipoEstilo === "wavy-red" ? "underline wavy #E11D48" : "none",
                                    borderBottom: anot.tipoEstilo === "dotted-teal" ? "2px dotted #0D9488" : "none",
                                    border: anot.tipoEstilo === "box-purple" ? "1.5px solid #8B5CF6" : anot.tipoEstilo === "box-amber" ? "1.5px solid #F59E0B" : "none",
                                    background: anotacionActiva === anot.id ? anot.bgBadge : anot.tipoEstilo.startsWith("box") ? anot.bgBadge : "transparent",
                                    padding: "0 3px",
                                    borderRadius: "3px",
                                    cursor: "pointer",
                                  }}
                                >
                                  {match}
                                </span>
                                <span
                                  onClick={() => setAnotacionActiva(anot.id)}
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    width: "16px",
                                    height: "16px",
                                    borderRadius: "50%",
                                    background: anot.color,
                                    color: "#FFFFFF",
                                    fontSize: "0.62rem",
                                    fontWeight: "800",
                                    marginLeft: "2px",
                                    verticalAlign: "super",
                                    cursor: "pointer",
                                    userSelect: "none",
                                  }}
                                >
                                  {anot.id}
                                </span>
                              </span>
                            );
                            if (despues) nuevasPartes.push(despues);
                          } else {
                            nuevasPartes.push(pt);
                          }
                        });
                        partes = nuevasPartes;
                      });
                      return (
                        <p key={pIdx} style={{ margin: 0 }}>
                          {partes}
                        </p>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Columna Derecha: Tarjetas de Anotaciones Detectadas */}
              <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                <div style={{ fontSize: "0.82rem", fontWeight: "800", color: "#64748B", letterSpacing: "0.5px" }}>
                  ANOTACIONES DETECTADAS · {anotacionesFiltradas.length}
                </div>

                {anotacionesFiltradas.length === 0 ? (
                  <div
                    style={{
                      background: "#FFFFFF",
                      border: "1px dashed #CBD5E1",
                      borderRadius: "0.85rem",
                      padding: "2rem 1.5rem",
                      textAlign: "center",
                      color: "#64748B",
                    }}
                  >
                    <CheckCircle2 size={32} style={{ color: "#10B981", margin: "0 auto 0.75rem", display: "block" }} />
                    <p style={{ fontWeight: "700", color: "#1E293B", margin: "0 0 0.35rem 0", fontSize: "0.95rem" }}>
                      ¡Sin incidencias detectadas!
                    </p>
                    <p style={{ fontSize: "0.82rem", margin: 0, lineHeight: "1.4" }}>
                      {filtroCategoria === "todas"
                        ? "No se identificaron errores gramaticales ni léxicos que afecten negativamente tu calificación."
                        : `No hay incidencias registradas en la categoría de ${filtroCategoria}.`}
                    </p>
                  </div>
                ) : (
                  anotacionesFiltradas.map((item) => {
                    const estaSeleccionado = anotacionActiva === item.id;
                    return (
                      <div
                        key={item.id}
                        onClick={() => setAnotacionActiva(item.id)}
                        style={{
                          background: "#FFFFFF",
                          border: estaSeleccionado ? `2px solid ${item.color}` : "1px solid #EAE2E5",
                          borderRadius: "0.85rem",
                          padding: "1rem 1.15rem",
                          boxShadow: estaSeleccionado
                            ? `0 4px 14px ${item.color}25`
                            : "0 2px 6px rgba(74, 21, 37, 0.03)",
                          display: "flex",
                          gap: "0.85rem",
                          alignItems: "flex-start",
                          cursor: "pointer",
                          transition: "all 0.15s ease",
                        }}
                      >
                        {/* Número con círculo de color */}
                        <div
                          style={{
                            width: "24px",
                            height: "24px",
                            borderRadius: "50%",
                            background: item.color,
                            color: "#FFFFFF",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "0.75rem",
                            fontWeight: "800",
                            flexShrink: 0,
                            marginTop: "2px",
                          }}
                        >
                          {item.id}
                        </div>

                        {/* Contenido descriptivo de la incidencia */}
                        <div style={{ flex: 1 }}>
                          <div
                            style={{
                              fontSize: "0.68rem",
                              fontWeight: "800",
                              color: item.color,
                              letterSpacing: "0.5px",
                              textTransform: "uppercase",
                              marginBottom: "0.25rem",
                            }}
                          >
                            {item.badgeLabel}
                          </div>

                          <p style={{ fontSize: "0.82rem", color: "#334155", margin: 0, lineHeight: "1.4" }}>
                            {item.explicacion}
                          </p>

                          {item.sugerencia && (
                            <div
                              style={{
                                marginTop: "0.45rem",
                                fontSize: "0.78rem",
                                fontWeight: "600",
                                color: "#059669",
                              }}
                            >
                              Sugerencia: <strong style={{ color: "#059669" }}>{item.sugerencia}</strong>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
