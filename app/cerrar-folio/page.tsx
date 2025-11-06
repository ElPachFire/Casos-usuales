"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

export default function CerrarFolioPage() {
  const router = useRouter();
  const [HISCKEY, setHISCKEY] = useState("");
  const [HISTipDoc, setHISTipDoc] = useState("CC");
  const [HISCSEC, setHISCSEC] = useState<number | "">("");
  const [loading, setLoading] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const reset = () => {
    setHISCKEY("");
    setHISCSEC("");
    setMensaje(null);
    setSuccess(false);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensaje(null);
    setSuccess(false);

    if (!HISCKEY.trim() || HISCSEC === "") {
      setMensaje("Completa HISCKEY y HISCSEC.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/cerrar-folio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          HISCKEY: HISCKEY.trim(),
          HISTipDoc: HISTipDoc,
          HISCSEC: Number(HISCSEC),
        }),
      });

      const data = await res.json().catch(() => ({ message: "Respuesta inválida del servidor." }));

      if (res.ok) {
        setMensaje(data.message || "Folio cerrado correctamente.");
        setSuccess(true);
        setTimeout(() => {
          reset();
          // opcional: navegar a inicio o mantener en la página
          // router.push("/inicio");
        }, 900);
      } else {
        setMensaje(data.message || "Error al cerrar folio.");
        setSuccess(false);
      }
    } catch (err) {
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
        aria-labelledby="cerrar-folio-title"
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
            📦
          </div>
          <div style={{ flex: 1 }}>
            <h1 id="cerrar-folio-title" style={{ margin: 0, fontSize: 20, color: "#0f172a" }}>
              Cerrar folio
            </h1>
            <p style={{ margin: "6px 0 0", color: "#6b7280", fontSize: 13 }}>
              Ingresa los datos del folio que deseas cerrar. Se ejecutará la comprobación y el cierre (HISCCIE = 1).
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

        <form onSubmit={onSubmit} style={{ display: "grid", gap: 12 }}>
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

          <div style={{ display: "grid", gridTemplateColumns: "1fr 120px", gap: 12 }}>
            <label style={{ display: "flex", flexDirection: "column", fontSize: 13, color: "#374151" }}>
              Cédula
              <input
                value={HISCKEY}
                onChange={(e) => setHISCKEY(e.target.value)}
                placeholder="Ej: 66714841"
                style={{
                  marginTop: 8,
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid #e6edf3",
                  fontSize: 14,
                }}
                required
              />
            </label>

            <label style={{ display: "flex", flexDirection: "column", fontSize: 13, color: "#374151" }}>
              Número de folio
              <input
                type="number"
                value={HISCSEC as any}
                onChange={(e) => setHISCSEC(e.target.value === "" ? "" : Number(e.target.value))}
                placeholder="693"
                style={{
                  marginTop: 8,
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid #e6edf3",
                  fontSize: 14,
                }}
                required
              />
            </label>
          </div>

          <label style={{ display: "flex", flexDirection: "column", fontSize: 13, color: "#374151" }}>
            Tipo Documento
            <select
              value={HISTipDoc}
              onChange={(e) => setHISTipDoc(e.target.value)}
              style={{
                marginTop: 8,
                padding: "10px 12px",
                borderRadius: 8,
                border: "1px solid #e6edf3",
                fontSize: 14,
                background: "#fff",
              }}
            >
              <option value="CC">CC</option>
              <option value="TI">TI</option>
              <option value="CE">CE</option>
            </select>
          </label>

          <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 6 }}>
            <button
              type="submit"
              disabled={loading}
              style={{
                flex: 1,
                padding: "10px 14px",
                background: loading ? "#93c5fd" : "#2563eb",
                color: "#fff",
                border: "none",
                borderRadius: 10,
                cursor: loading ? "not-allowed" : "pointer",
                fontSize: 15,
                fontWeight: 600,
              }}
            >
              {loading ? "Cerrando..." : "Cerrar folio"}
            </button>

            <button
              type="button"
              onClick={reset}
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
            Nota: Se realizará primero una verificación del estado HISCCIE antes de ejecutar el UPDATE.
          </p>
        </form>
      </section>
    </main>
  );
}