"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

export default function SacarCamaPage() {
  const router = useRouter();

  const [documento, setDocumento] = useState("");
  const [tipoDoc, setTipoDoc] = useState("CC");
  const [cama, setCama] = useState("");
  const [loading, setLoading] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const normalizeDoc = (s?: string | null) => (s == null ? "" : String(s).replace(/[.\s,]/g, "").trim());
  const isDocNegative = (s?: string | null) => {
    const n = normalizeDoc(s);
    return /^-?\d+$/.test(n) && Number(n) < 0;
  };

  const doSacar = async () => {
    setMensaje(null);
    setSuccess(false);

    if (!documento.trim() && !cama.trim()) {
      setMensaje("Se requiere documento o cama para retirar el paciente.");
      return;
    }
    if (documento.trim() && isDocNegative(documento)) {
      setMensaje("El número de documento no puede ser negativo.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/sacar-cama", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documento: documento ? normalizeDoc(documento) : undefined,
          tipoDoc: tipoDoc || undefined,
          cama: cama ? cama.trim() : undefined,
        }),
      });
      const data = await res.json().catch(() => ({ message: "Respuesta inválida del servidor." }));

      if (res.ok && data.success) {
        setMensaje(data.message || "Paciente retirado de la cama correctamente.");
        setSuccess(true);
        setTimeout(() => {
          setDocumento("");
          setCama("");
        }, 900);
      } else {
        setMensaje(data.message || "Error al retirar paciente.");
        setSuccess(false);
      }
    } catch {
      setMensaje("Error de conexión con el servidor.");
      setSuccess(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        padding: 24,
        fontFamily:
          'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial',
        background: "linear-gradient(180deg,#eef2ff 0%, #ffffff 60%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <section
        aria-labelledby="sacar-cama-title"
        style={{
          width: "100%",
          maxWidth: 720,
          background: "#fff",
          borderRadius: 14,
          padding: 28,
          boxShadow: "0 12px 40px rgba(2,6,23,0.08)",
          border: "1px solid rgba(15,23,42,0.04)",
        }}
      >
        <header style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 18 }}>
          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: 12,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "linear-gradient(135deg,#06b6d4,#6366f1)",
              color: "#fff",
              fontSize: 30,
            }}
          >
            🧾
          </div>
          <div style={{ flex: 1 }}>
            <h1 id="sacar-cama-title" style={{ margin: 0, fontSize: 20, color: "#0f172a" }}>
              Sacar paciente de cama
            </h1>
            <p style={{ margin: "6px 0 0", color: "#6b7280", fontSize: 13 }}>
              Libera la cama asociada a un paciente. Envía documento o cama y tipo de documento.
            </p>
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={() => router.push("/inicio")}
              style={{
                padding: "8px 12px",
                background: "#eef2ff",
                color: "#2563eb",
                border: "none",
                borderRadius: 8,
                cursor: "pointer",
                fontSize: 13,
              }}
              type="button"
            >
              Volver al inicio
            </button>
          </div>
        </header>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            doSacar();
          }}
          style={{ display: "grid", gap: 12 }}
        >
          {mensaje && (
            <div
              role="status"
              style={{
                padding: 12,
                borderRadius: 10,
                fontSize: 14,
                background: success ? "#dcfce7" : "#fee2e2",
                color: success ? "#064e3b" : "#7f1d1d",
                border: success ? "1px solid #bbf7d0" : "1px solid #fecaca",
              }}
            >
              {mensaje}
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 160px", gap: 12 }}>
            <label style={{ display: "flex", flexDirection: "column", fontSize: 13, color: "#374151" }}>
              Documento
              <input
                value={documento}
                onChange={(e) => setDocumento(e.target.value)}
                placeholder="25119554"
                style={{
                  marginTop: 8,
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid #e6edf3",
                  fontSize: 14,
                }}
              />
            </label>

            <label style={{ display: "flex", flexDirection: "column", fontSize: 13, color: "#374151" }}>
              Tipo documento
              <select
                value={tipoDoc}
                onChange={(e) => setTipoDoc(e.target.value)}
                style={{
                  marginTop: 8,
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid #e6edf3",
                  fontSize: 14,
                }}
              >
              <option value="AS"> AS </option>
              <option value="CC"> CC </option>
              <option value="CD"> CD </option>
              <option value="CE"> CE</option>
              <option value="DE"> DE </option>
              <option value="MS"> MS</option>
              <option value="NI"> NI </option>
              <option value="NIT"> NIT </option>
              <option value="NU"> NU </option>
              <option value="NV"> NV </option>
              <option value="PA"> PA </option>
              <option value="PE"> PE </option>
              <option value="NV"> PT </option>
              <option value="PA"> RC </option>
              <option value="PE"> SI </option>
              <option value="TI"> TI </option>
              </select>
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 160px", gap: 12 }}>
            <label style={{ display: "flex", flexDirection: "column", fontSize: 13, color: "#374151" }}>
              Cama (MPNUMC)
              <input
                value={cama}
                onChange={(e) => setCama(e.target.value.toUpperCase())}
                placeholder="S0004"
                style={{
                  marginTop: 8,
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid #e6edf3",
                  fontSize: 14,
                }}
              />
            </label>
          </div>

          <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 6 }}>
            <button
              type="submit"
              disabled={loading}
              style={{
                flex: 1,
                padding: "10px 14px",
                background: loading ? "#93c5fd" : "#ef4444",
                color: "#fff",
                border: "none",
                borderRadius: 10,
                cursor: loading ? "not-allowed" : "pointer",
                fontSize: 15,
                fontWeight: 600,
              }}
            >
              {loading ? "Procesando..." : "Retirar paciente de cama"}
            </button>

            <button
              type="button"
              onClick={() => {
                setDocumento("");
                setCama("");
                setMensaje(null);
                setSuccess(false);
              }}
              style={{
                padding: "10px 14px",
                background: "#f3f4f6",
                color: "#374151",
                border: "none",
                borderRadius: 10,
                cursor: "pointer",
                fontSize: 14,
              }}
            >
              Limpiar
            </button>
          </div>

          <p style={{ margin: 0, marginTop: 6, color: "#9ca3af", fontSize: 13 }}>
            Nota: El sistema liberará la cama y registrará el movimiento. Asegúrate de que el tipo de documento sea correcto.
          </p>
        </form>
      </section>
    </main>
  );
}