import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../services/api";
import ResultadoEvaluacionView from "../components/ResultadoEvaluacionView";

export default function EvaluacionDetallePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [ensayo, setEnsayo] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function cargarEnsayo() {
      if (!id) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.get(`ensayos/${id}/`);
        setEnsayo(res.data);
      } catch (err) {
        console.warn("No se pudo cargar ensayo por ID, usando datos de demostración:", err);
      } finally {
        setLoading(false);
      }
    }
    cargarEnsayo();
  }, [id]);

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", background: "#FBF9F9" }}>
        <p style={{ color: "#4A1525", fontWeight: "700" }}>Cargando evaluación...</p>
      </div>
    );
  }

  return (
    <ResultadoEvaluacionView
      ensayo={ensayo}
      onClose={() => navigate(-1)}
    />
  );
}
