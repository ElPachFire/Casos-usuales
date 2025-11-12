"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

export default function RehabilitarDefuncionPage(): React.JSX.Element {
  const router = useRouter();
  const [documento, setDocumento] = useState("");
  const [loading, setLoading] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // new states for "Consultar"
  const [checking, setChecking] = useState(false);
  const [patientInfo, setPatientInfo] = useState<any | null>(null);
  const [ingresos, setIngresos] = useState<any[] | null>(null);
  const [capbas, setCapbas] = useState<any[] | null>(null);

  const normalizeDoc = (s?: string | null) => (s == null ? "" : String(s).replace(/[.\s,]/g, "").trim());

  const validate = () => {
    const doc = normalizeDoc(documento);
    if (!doc) {
      setMensaje("Ingrese documento (MPCEDU).");
      setTimeout(() => setMensaje(null), 5000);
      setSuccess(false);
      return false;
    }
    if (!/^\d+$/.test(doc)) {
      setMensaje("Documento inválido. Solo números positivos.");
      setTimeout(() => setMensaje(null), 5000);
      setSuccess(false);
      return false;
    }
    setMensaje(null);
    return true;
  };

  const doRehabilitar = async () => {
    if (!validate()) return;
    setShowConfirm(false);
    setLoading(true);
    setMensaje(null);
    setSuccess(false);

    try {
      const url = "/api/rehabilitar-defuncion"; // endpoint de escritura
      const usuario = sessionStorage.getItem("user") ?? "SISTEMAS";
      console.debug("POST ->", url, normalizeDoc(documento), "usuario:", usuario);

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documento: normalizeDoc(documento), usuario }),
      });

      const text = await res.text();
      let data: any = null;
      try { data = JSON.parse(text); } catch { data = { message: text }; }

      if (res.ok && data.success) {
        setMensaje(data.message ?? "Rehabilitación ejecutada.");
        setSuccess(true);
        console.debug("diagnostics:", data.diagnostics);
        // refrescar vista: volver a consultar para verificar cambio
        await new Promise((r) => setTimeout(r, 300)); // pequeño retraso si quieres
        consultarPaciente();
      } else {
        setMensaje(data.message ?? `Error (${res.status})`);
        setSuccess(false);
      }
    } catch (err) {
      console.error("doRehabilitar error:", err);
      setMensaje("Error al ejecutar rehabilitación.");
      setSuccess(false);
    } finally {
      setLoading(false);
      setTimeout(() => setMensaje(null), 6000);
    }
  };

  // new: consultar paciente + estado
  const consultarPaciente = async () => {
    if (!validate()) return;
    setChecking(true);
    setPatientInfo(null);
    setIngresos(null);
    setCapbas(null);
    setMensaje(null);

    const doc = normalizeDoc(documento);

    try {
      const url = "/api/rehabilitar-defuncion/check";
      console.debug("POST ->", url, doc);
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documento: doc }),
      });
      console.debug("response", res.status, res.url);

      // si llega HTML (404) res.json() fallará: manejamos distinto
      const text = await res.text();
      let payload: any = null;
      try { payload = JSON.parse(text); } catch { payload = null; }

      if (!res.ok) {
        console.warn("API error", res.status, payload ?? text);
        setMensaje(payload?.message ?? `Error al consultar (status ${res.status})`);
        setSuccess(false);
        return;
      }

      setPatientInfo(payload?.patient ?? null);
      setIngresos(payload?.ingresos ?? []);
      setCapbas(payload?.capbas ?? []);
      if ((payload?.ingresos?.length ?? 0) === 0 && (payload?.capbas?.length ?? 0) === 0) {
        setMensaje("No se encontraron registros en INGRESOS ni CAPBAS para este documento.");
        setSuccess(false);
      } else {
        setMensaje("Registros obtenidos. Verifica los datos antes de rehabilitar.");
        setSuccess(true);
      }
    } catch (err: any) {
      console.error("consultarPaciente error:", err);
      setMensaje("Error al consultar información del paciente.");
      setSuccess(false);
    } finally {
      setChecking(false);
      setTimeout(() => setMensaje(null), 6000);
    }
  };

  function tipoLabel(tipo?: string | null) {
    if (!tipo) return "—";
    const t = String(tipo).trim().toUpperCase();
    const map: Record<string,string> = {
      "CC": "Cédula de ciudadanía (CC)",
      "TI": "Tarjeta de identidad (TI)",
      "CE": "Cédula de extranjería (CE)",
      "NIT": "NIT",
      "PAS": "Pasaporte (PAS)",
      // agrega más según tu catálogo
    };
    return map[t] ?? t;
  }

  return (
    <main style={{ minHeight: "100vh", padding: 24, background: "linear-gradient(180deg,#f8fafc 0%, #ffffff 60%)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial" }}>
      <section style={{ width: "100%", maxWidth: 880, padding: 28, borderRadius: 14, background: "#fff", boxShadow: "0 12px 30px rgba(2,6,23,0.06)", border: "1px solid rgba(15,23,42,0.04)" }}>
        <header style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 18 }}>
          <div style={{ width: 72, height: 72, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,#06b6d4,#6366f1)", color: "#fff", fontSize: 32 }}>⚕️</div>
          <div style={{ flex: 1 }}>
            <h1 style={{ margin: 0, fontSize: 20, color: "#0f172a" }}>Rehabilitar salida por defunción</h1>
            <p style={{ margin: "6px 0 0", color: "#6b7280", fontSize: 13 }}>Revierte la salida por defunción. Verifica al paciente antes de ejecutar.</p>
          </div>
          <div>
            <button onClick={() => router.push("/inicio")} style={{ padding: "8px 12px", background: "#eef2ff", color: "#2563eb", border: "none", borderRadius: 10, cursor: "pointer" }}>Volver</button>
          </div>
        </header>

        <form onSubmit={(e) => { e.preventDefault(); if (validate()) setShowConfirm(true); }} style={{ display: "grid", gap: 14 }}>
          {mensaje && (
            <div role="status" style={{ padding: 12, borderRadius: 10, background: success ? "#ecfccb" : "#fff1f2", color: success ? "#14532d" : "#9f1239", border: success ? "1px solid #bbf7d0" : "1px solid #fecaca" }}>
              {mensaje}
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 160px", gap: 12 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 13, color: "#374151", fontWeight: 600 }}>Documento (MPCEDU)</span>
              <input value={documento} onChange={(e) => setDocumento(e.target.value)} placeholder="Ej. 6451625" aria-label="Documento" style={{ padding: "12px 14px", borderRadius: 10, border: "1px solid #e6edf3", fontSize: 15, outline: "none" }} />
            </label>

            <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "flex-end" }}>
              <small style={{ color: "#9ca3af", fontSize: 12 }}>Acción segura: revisa antes</small>
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <button type="button" onClick={() => { if (validate()) consultarPaciente(); }} disabled={checking} style={{ padding: "10px 14px", borderRadius: 10, background: checking ? "#93c5fd" : "#06b6d4", color: "#fff", border: "none", fontSize: 15, cursor: checking ? "not-allowed" : "pointer" }}>
              {checking ? "Consultando..." : "Consultar paciente"}
            </button>

            <button type="submit" disabled={loading} style={{ flex: 1, padding: "12px 16px", borderRadius: 10, background: "#0ea5a4", color: "#fff", border: "none", fontSize: 15, fontWeight: 600, cursor: loading ? "not-allowed" : "pointer" }}>
              {loading ? "Procesando..." : "Rehabilitar salida"}
            </button>

            <button type="button" onClick={() => { setDocumento(""); setMensaje(null); setSuccess(false); setPatientInfo(null); setIngresos(null); setCapbas(null); }} style={{ padding: "12px 16px", borderRadius: 10, background: "#f3f4f6", color: "#374151", border: "none", cursor: "pointer" }}>
              Limpiar
            </button>
          </div>

          <p style={{ margin: 0, color: "#9ca3af", fontSize: 13 }}>Nota: Esta acción edita INGRESOS y CAPBAS. Haz backup si es necesario.</p>
        </form>

        {/* panel de resultado de consulta */}
        {(patientInfo || ingresos || capbas) && (
          <section style={{ marginTop: 18, padding: 14, borderRadius: 10, background: "#fafafa", border: "1px solid #e6edf3" }}>
            <h4 style={{ margin: 0, marginBottom: 8 }}>Resultado de consulta</h4>

            {patientInfo ? (
              <div style={{ marginBottom: 8 }}>
                <strong>Paciente:</strong> {patientInfo?.fullName || "—"} <br />
                <strong>Documento:</strong> {patientInfo?.document || "—"} <br />
                <strong>Tipo documento:</strong> {tipoLabel(patientInfo?.tipoDocumento)} <br />
                <strong>Estado:</strong>{" "}
                <span style={{ color: patientInfo?.isFallecido ? "#b91c1c" : "#065f46", fontWeight: 700 }}>
                  {patientInfo?.status ?? "Desconocido"}
                </span>
              </div>
            ) : (
              <div style={{ marginBottom: 8, color: "#6b7280" }}>No hay información de paciente.</div>
            )}
          </section>
        )}
      </section>

      {/* confirm modal */}
      {showConfirm && (
        <div role="dialog" aria-modal="true" style={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(2,6,23,0.5)", zIndex: 60 }}>
          <div style={{ width: "100%", maxWidth: 560, background: "#fff", borderRadius: 12, padding: 20, boxShadow: "0 20px 40px rgba(2,6,23,0.2)" }}>
            <h3 style={{ margin: 0, fontSize: 16, color: "#0f172a" }}>Confirmar rehabilitación</h3>
            <p style={{ marginTop: 8, color: "#374151" }}>Vas a revertir la salida por defunción para el documento <strong>{normalizeDoc(documento)}</strong>. ¿Deseas continuar?</p>

            <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
              <button onClick={() => setShowConfirm(false)} style={{ flex: 1, padding: "10px 12px", background: "#f3f4f6", color: "#374151", border: "none", borderRadius: 10 }}>Cancelar</button>
              <button onClick={doRehabilitar} disabled={loading} style={{ flex: 1, padding: "10px 12px", background: "#059669", color: "#fff", border: "none", borderRadius: 10 }}>{loading ? "Procesando..." : "Confirmar y ejecutar"}</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}