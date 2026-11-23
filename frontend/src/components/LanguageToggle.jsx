import { useContext } from "react";
import { LanguageContext } from "../context/LanguageContext";
import { Globe } from "lucide-react";

export default function LanguageToggle() {
  const { lang, toggleLanguage, setLang } = useContext(LanguageContext);
  const isEnglish = lang === "en";

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        height: "36px",
        boxSizing: "border-box",
        background: "#F1F5F9",
        borderRadius: "9999px",
        padding: "3px 4px",
        border: "1.5px solid #CBD5E1",
        boxShadow: "inset 0 1px 2px rgba(0, 0, 0, 0.06)",
        userSelect: "none"
      }}
      title={isEnglish ? "Switch language to Spanish" : "Cambiar idioma a Inglés"}
    >
      {/* Botón Español */}
      <button
        type="button"
        onClick={() => setLang("es")}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "4px",
          padding: "4px 10px",
          borderRadius: "9999px",
          border: "none",
          cursor: "pointer",
          fontSize: "0.78rem",
          fontWeight: !isEnglish ? "800" : "600",
          background: !isEnglish ? "#FFFFFF" : "transparent",
          color: !isEnglish ? "var(--vino-primary)" : "#64748B",
          boxShadow: !isEnglish ? "0 2px 4px rgba(123, 24, 50, 0.15)" : "none",
          transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)"
        }}
      >
        <span style={{ fontSize: "0.95rem", lineHeight: 1 }}>🇪🇸</span>
        <span>ES</span>
      </button>

      {/* Switch Checkbox Interactivo */}
      <label
        style={{
          position: "relative",
          display: "inline-block",
          width: "28px",
          height: "16px",
          margin: "0 2px",
          cursor: "pointer"
        }}
      >
        <input
          type="checkbox"
          checked={isEnglish}
          onChange={toggleLanguage}
          style={{ opacity: 0, width: 0, height: 0, position: "absolute" }}
          aria-label="Toggle language between Spanish and English"
        />
        <span
          style={{
            position: "absolute",
            cursor: "pointer",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: isEnglish ? "var(--vino-primary)" : "#CBD5E1",
            borderRadius: "16px",
            transition: "background-color 0.25s ease"
          }}
        >
          <span
            style={{
              position: "absolute",
              content: "''",
              height: "12px",
              width: "12px",
              left: isEnglish ? "14px" : "2px",
              bottom: "2px",
              backgroundColor: "#FFFFFF",
              borderRadius: "50%",
              boxShadow: "0 1px 3px rgba(0,0,0,0.25)",
              transition: "left 0.25s ease"
            }}
          />
        </span>
      </label>

      {/* Botón English */}
      <button
        type="button"
        onClick={() => setLang("en")}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "4px",
          padding: "4px 10px",
          borderRadius: "9999px",
          border: "none",
          cursor: "pointer",
          fontSize: "0.78rem",
          fontWeight: isEnglish ? "800" : "600",
          background: isEnglish ? "#FFFFFF" : "transparent",
          color: isEnglish ? "var(--vino-primary)" : "#64748B",
          boxShadow: isEnglish ? "0 2px 4px rgba(123, 24, 50, 0.15)" : "none",
          transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)"
        }}
      >
        <span style={{ fontSize: "0.95rem", lineHeight: 1 }}>🇬🇧</span>
        <span>EN</span>
      </button>
    </div>
  );
}
