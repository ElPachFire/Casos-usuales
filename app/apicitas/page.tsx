"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";

export default function ApiCitasPage() {
  const router = useRouter();
  const [dateFrom, setDateFrom] = useState("20240708");
  const [dateTo, setDateTo] = useState("20240731");
  // reemplazado: ahora guardamos un set/array de estados seleccionados
  const [selectedStates, setSelectedStates] = useState<string[]>(["R","C","I","N"]);
  const [rows, setRows] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function buscar() {
    setMsg(null);
    setLoading(true);
    try {
      const states = selectedStates.join(",");
      const res = await fetch("/api/apicitas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "list", dateFrom, dateTo, states }),
      });
      const j = await res.json();
      if (j.ok) setRows(j.rows || []);
      else setMsg("Error: " + (j.error || "respuesta inválida"));
    } catch (err) {
      setMsg("Error de red: " + String(err));
    } finally {
      setLoading(false);
    }
  }

  function toggleState(code: string) {
    setSelectedStates(prev => {
      if (prev.includes(code)) return prev.filter(s => s !== code);
      return [...prev, code];
    });
  }

  function formatDate(v: any) {
    if (!v && v !== 0) return "";
    if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
    return String(v);
  }

  function renderTable(rs: any[]) {
    if (!rs || rs.length === 0) return <div style={{ color: "#6b7280" }}>Sin resultados</div>;

    const cols = [
      { key: "num_cita", label: "Folio" },
      { key: "tipo_documento", label: "Tipo doc" },
      { key: "cedula", label: "Documento" },
      { key: "nombre", label: "Nombre" },
      { key: "estado_cita", label: "Estado" },
      { key: "especialidad", label: "Especialidad" },
      { key: "fecha_cita", label: "Fecha" },
      { key: "hora_cita", label: "Hora" },
      { key: "especialistas", label: "Especialistas" },
      { key: "procedimientos", label: "Procedimientos" },
    ];

    return (
      <div style={{ overflowX: "auto", marginTop: 12 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", background: "#fff", borderRadius: 8 }}>
          <thead>
            <tr style={{ background: "#f7fafc" }}>
              {cols.map((c) => (
                <th key={c.key} style={{ textAlign: "left", padding: 12, borderBottom: "1px solid #e6eef6", fontSize: 13 }}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {rs.map((r, i) => (
              <tr key={i} style={{ borderBottom: "1px solid #f3f6f9" }}>
                {cols.map((c) => (
                  <td key={c.key} style={{ padding: 10, fontSize: 13, color: "#111827" }}>
                    {c.key === "fecha_cita" ? formatDate(r[c.key]) : String(r[c.key] ?? "")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <main style={{ padding: 24, fontFamily: "Inter, system-ui, Arial", background: "#f6fbff", minHeight: "100vh" }}>
      <section
        style={{
          maxWidth: 980,
          margin: "18px auto",
          background: "#fff",
          borderRadius: 12,
          padding: 22,
          boxShadow: "0 10px 30px rgba(2,6,23,0.06)",
          border: "1px solid rgba(15,23,42,0.04)",
        }}
      >
        <header style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 12 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 12,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "linear-gradient(135deg,#06b6d4,#6366f1)",
              color: "#fff",
              fontSize: 26,
            }}
          >
            📋
          </div>
          <div style={{ flex: 1 }}>
            <h1 style={{ margin: 0, fontSize: 18 }}>API Citas</h1>
            <p style={{ margin: "6px 0 0", color: "#6b7280", fontSize: 13 }}>
              Listado de citas por rango de fechas y estado. Previsualice y descargue resultados.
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
            >
              Volver
            </button>
          </div>
        </header>

        <div style={{ display: "grid", gridTemplateColumns: "160px 160px 1fr", gap: 12, alignItems: "end" }}>
          <label style={{ fontSize: 13, color: "#374151" }}>
            Fecha desde (YYYYMMDD)
            <input
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              style={{ width: "100%", padding: 10, marginTop: 8, borderRadius: 8, border: "1px solid #e6edf3" }}
            />
          </label>

          <label style={{ fontSize: 13, color: "#374151" }}>
            Fecha hasta (YYYYMMDD)
            <input
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              style={{ width: "100%", padding: 10, marginTop: 8, borderRadius: 8, border: "1px solid #e6edf3" }}
            />
          </label>

          <div style={{ fontSize: 13, color: "#374151" }}>
            Estado de las citas
            <div style={{ display: "flex", gap: 12, marginTop: 8, flexWrap: "wrap" }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input type="checkbox" checked={selectedStates.includes("R")} onChange={() => toggleState("R")} />
                <span>Reservada (R)</span>
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input type="checkbox" checked={selectedStates.includes("C")} onChange={() => toggleState("C")} />
                <span>Confirmada (C)</span>
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input type="checkbox" checked={selectedStates.includes("I")} onChange={() => toggleState("I")} />
                <span>Incumplida (I)</span>
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input type="checkbox" checked={selectedStates.includes("N")} onChange={() => toggleState("N")} />
                <span>Cancelada (N)</span>
              </label>
            </div>
          </div>

          <div style={{ gridColumn: "1 / span 3", display: "flex", gap: 10 }}>
            <button
              onClick={buscar}
              disabled={loading}
              style={{
                padding: "10px 14px",
                background: "#06b6d4",
                color: "#fff",
                border: "none",
                borderRadius: 10,
                cursor: loading ? "not-allowed" : "pointer",
                fontWeight: 600,
              }}
            >
              {loading ? "Buscando..." : "Buscar"}
            </button>

            <button
              onClick={() => {
                setRows(null);
                setMsg(null);
                setSelectedStates(["R","C","I","N"]);
              }}
              style={{
                padding: "10px 14px",
                background: "#f3f4f6",
                color: "#374151",
                border: "none",
                borderRadius: 10,
              }}
            >
              Limpiar
            </button>
          </div>
        </div>

        <div style={{ marginTop: 18 }}>
          {msg && <div style={{ color: "crimson", marginBottom: 8 }}>{msg}</div>}
          {rows && renderTable(rows)}
        </div>
      </section>
    </main>
  );
}
