"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";

export default function DesconfirmarCitaPage() {
  const router = useRouter();
  const [citNum, setCitNum] = useState("");
  const [hisckey, setHisckey] = useState("");
  const [histipdoc, setHistipdoc] = useState("");
  const [hiscsec, setHiscsec] = useState("");
  const [citpro, setCitpro] = useState("");
  const [preview, setPreview] = useState<any>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const reset = () => {
    setCitNum("");
    setHisckey("");
    setHistipdoc("");
    setHiscsec("");
    setCitpro("");
    setPreview(null);
    setMensaje(null);
    setSuccess(false);
  };

  const clearMessage = (delay = 3000) => {
    if (delay > 0) setTimeout(() => setMensaje(null), delay);
    else setMensaje(null);
  };

  async function doAction(action: "preview" | "apply") {
    setMensaje(null);
    setSuccess(false);

    if (!citNum.trim()) {
      setMensaje("CITNUM es obligatorio.");
      clearMessage(4000);
      return;
    }

    if (action === "apply") {
      const ok = confirm(`¿Confirmas aplicar los cambios para la cita ${citNum}? Esta acción es irreversible.`);
      if (!ok) return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/desconfirmar-cita", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, citNum, hisckey, histipdoc, hiscsec, citpro }),
      });
      const j = await res.json().catch(() => ({ ok: false, error: "Respuesta inválida del servidor" }));

      if (!j.ok) {
        setMensaje("Error: " + (j.error || JSON.stringify(j)));
        clearMessage(5000);
      } else {
        if (action === "preview") {
          setPreview(j.preview ?? null);
          setMensaje("Preview cargado. Revisa los registros antes de aplicar.");
          clearMessage(5000);
        } else {
          setPreview(null);
          setMensaje("Cambios aplicados correctamente.");
          setSuccess(true);
          clearMessage(4000);
        }
      }
    } catch (err) {
      setMensaje("Error de conexión: " + String(err));
      clearMessage(6000);
    } finally {
      setLoading(false);
    }
  }

  const inputStyle: React.CSSProperties = {
    marginTop: 8,
    padding: "10px 12px",
    borderRadius: 8,
    border: "1px solid #e6edf3",
    fontSize: 14,
    width: "100%",
  };

  function renderTable(arg1: any, arg2?: any, arg3?: any) {
    // Usos soportados:
    // 1) renderTable(title: string, rows: any[], columnsSpec?: {key,label}[])
    // 2) renderTable(rows: any[], columnsSpec?: {key,label}[])  <-- título se autodetermina
    let title: string;
    let rows: any[] = [];
    let columnsSpec: { key: string; label: string }[] | undefined;

    if (typeof arg1 === "string") {
      title = arg1;
      rows = Array.isArray(arg2) ? arg2 : [];
      columnsSpec = Array.isArray(arg3) ? arg3 : undefined;
    } else {
      rows = Array.isArray(arg1) ? arg1 : [];
      columnsSpec = Array.isArray(arg2) ? arg2 : undefined;
      title = "Tabla";
      if (rows && rows.length > 0) {
        const firstKey = Object.keys(rows[0])[0] || "";
        title = firstKey.toUpperCase().startsWith("CIT") ? "Citas" :
                firstKey.toUpperCase().startsWith("HIS") ? "Historia clínica" :
                firstKey.toUpperCase().startsWith("MP") ? "Paciente" :
                "Resultados";
      }
    }

    if (!rows || rows.length === 0) return null;

    function prettify(key: string) {
      return key
        .replace(/_/g, " ")
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .toLowerCase()
        .split(" ")
        .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
        .join(" ");
    }

    function formatCell(v: any) {
      if (v === null || v === undefined) return "";
      if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) return v.slice(0, 19).replace("T", " ");
      return String(v);
    }

    // label helper que reconoce variantes (p. ej. "Hcprc Cod", "HcprcCod", "HCPRCCOD")
    function labelForKey(rawKey: string) {
      const normalized = rawKey.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();

      // reglas por patrón (cubre variantes con/ sin espacios)
      if (/HISCKEY|HISCKEY|HISCK/.test(normalized)) return "Documento";
      if (/HISTIPDOC|TIPDOC|TIPDOCO?/.test(normalized)) return "Tipo de documento";
      if (/HISCSEC|CSEC/.test(normalized)) return "Folio";
      if (/HCPRCCOD|PRCCOD|PRC.*COD/.test(normalized)) return "Código procedimiento";
      if (/CNS|CONS|CONSEC|PRCCNS/.test(normalized)) return "Consecutivo";
      if (/TPO|TIPO|TPOP/.test(normalized)) return "Tipo procedimiento";
      if (/PRCEST|PRCEST|EST|ESTADO/.test(normalized)) return "Estado procedimiento";
      if (/HCFCHR|HRORD|HCFCHR|HR.*ORD/.test(normalized)) return "Hora orden";
      if (/HCFHRAP|HRAP|HR.*AP/.test(normalized)) return "Hora aprobación";
      if (/RESULT|HCRESULT|HCRE?SULT/.test(normalized)) return "Resultado";
      if (/RPRUSRRGS|USRRGS|USR|USUARIO/.test(normalized)) return "Usuario registro";
      if (/CONCLU|HCCONCLU|CONCLU/.test(normalized)) return "Conclusión";
      if (/CITMEDNUM|CITNUM|CITNUMERO/.test(normalized)) return "Número cita";
      if (/CITMEDPRO|CITPRO|CITPROCEDIMIENTO/.test(normalized)) return "Código procedimiento cita";
      if (/CITMEDFECHA|CITFECHA|CITMEDFEC|FECHA/.test(normalized)) return "Fecha cita";
      if (/CITMEDHORA|CITHORA|CITMEDHR|HORA/.test(normalized)) return "Hora cita";
      if (/CITMEDCONF|CITCONF|CONFIRMADA?/.test(normalized)) return "Confirmada";
      if (/CITMEDESTADO|CITESTADO|ESTADO/.test(normalized)) return "Estado cita";
      if (/CITMEDMOTIVO|CITMOTIVO|MOTIVO/.test(normalized)) return "Motivo cita";
      if (/CITMEDOBS|CITOBS|OBSERVACION|OBS/.test(normalized)) return "Observación cita";
      if (/CITMEDUSRRGS|CITUSRRGS|USRRGS|USR|USUARIO/.test(normalized)) return "Usuario registro cita";
      if (/CITMEDFECREG|CITFECREG|FECREG/.test(normalized)) return "Fecha registro cita";
      if (/CTRLCITASCITNUM|CITNUM|CITNUMERO/.test(normalized)) return "Número cita";
      if (/CTRLCITASINTENTOS|INTENTOS/.test(normalized)) return "Número de intentos";
      if (/CITEMP.*/.test(normalized)) return "Cita";
      if (/CITCED.*/.test(normalized)) return "Documento cita";
      if (/CITNOM.*/.test(normalized)) return "Nombre cita";
      if (/CITAPE.*/.test(normalized)) return "Apellidos cita";

      // otras columnas comunes
      if (/CITNUM|FOLIO/.test(normalized)) return "Folio";
      if (/CITFECHA|FECHA/.test(normalized)) return "Fecha";
      if (/CITHORA|HORA/.test(normalized)) return "Hora";
      if (/MPCEDU|DOCUMENTO|NUMDOC/.test(normalized)) return "Número de documento";
      if (/MPNOM|NOMBRE/.test(normalized)) return "Nombre";
      if (/MPAPE|APELLIDO|APELLIDOS/.test(normalized)) return "Apellidos";
      if (/INGNIT|INGNIT|NIT/.test(normalized)) return "NIT / Contrato";
      if (/INGCSC|INGCSC|CSC|INGCSC/.test(normalized)) return "Consecutivo ingreso";
      if (/INGFECADM|FECADM|ADMISION/.test(normalized)) return "Fecha admisión";
      if (/INGFECEGR|FECEGR|EGRESO/.test(normalized)) return "Fecha egreso";
      // fallback: prettify
      return prettify(rawKey);
    }

    // Si se pasa columnsSpec mostramos solo las columnas indicadas y con esas etiquetas
    let cols: string[] = [];
    let headers: string[] = [];

    if (columnsSpec && columnsSpec.length > 0) {
      cols = columnsSpec.map((c) => c.key);
      headers = columnsSpec.map((c) => c.label);
    } else {
      cols = Object.keys(rows[0] || {});
      headers = cols.map((c) => labelForKey(c));
    }

    return (
      <div style={{ marginTop: 12 }}>
        <h4 style={{ margin: "6px 0", fontSize: 14 }}>{title} — {rows.length} fila(s)</h4>
        <div style={{ overflowX: "auto", border: "1px solid #eef2f7", borderRadius: 8 }}>
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead style={{ background: "#fbfdff" }}>
              <tr>
                {headers.map((h, i) => (
                  <th key={i} style={{ textAlign: "left", padding: "8px 10px", borderBottom: "1px solid #eef2f7", fontSize: 12 }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} style={{ borderBottom: "1px solid #f8fafc" }}>
                  {cols.map((c) => <td key={c} style={{ padding: "8px 10px", fontSize: 13, color: "#111827" }}>{formatCell(r[c])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        padding: 24,
        fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial',
        background: "linear-gradient(180deg,#eef2ff 0%, #ffffff 60%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <section
        aria-labelledby="desconfirmar-cita-title"
        style={{
          width: "100%",
          maxWidth: 820,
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
            📅
          </div>

          <div style={{ flex: 1 }}>
            <h1 id="desconfirmar-cita-title" style={{ margin: 0, fontSize: 20, color: "#0f172a" }}>Desconfirmar cita</h1>
            <p style={{ margin: "6px 0 0", color: "#6b7280", fontSize: 13 }}>
              Revierte el estado de confirmación de una cita. Previsualiza antes de aplicar.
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
              marginBottom: 12,
            }}
          >
            {mensaje}
          </div>
        )}

        <form onSubmit={(e) => { e.preventDefault(); doAction("apply"); }} style={{ display: "grid", gap: 12 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <label style={{ display: "flex", flexDirection: "column", fontSize: 13, color: "#374151" }}>
              Número de cita (CITNUM)
              <input value={citNum} onChange={(e) => setCitNum(e.target.value)} placeholder="Ej. 202400123" style={inputStyle} required />
            </label>

            <label style={{ display: "flex", flexDirection: "column", fontSize: 13, color: "#374151" }}>
              Código procedimiento (CITPRO) — opcional
              <input value={citpro} onChange={(e) => setCitpro(e.target.value)} placeholder="Código" style={inputStyle} />
            </label>

            <label style={{ display: "flex", flexDirection: "column", fontSize: 13, color: "#374151" }}>
              Número del documento
              <input value={hisckey} onChange={(e) => setHisckey(e.target.value)} placeholder="Clave historia clínica" style={inputStyle} />
            </label>

            <div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <label style={{ display: "flex", flexDirection: "column", fontSize: 13, color: "#374151" }}>
                Tipo de Documento
                <select
                    value={histipdoc}
                    onChange={(e) => setHistipdoc(e.target.value)}
                    style={{ ...inputStyle, marginTop: 8 }}
                >
                    <option value="">Seleccione el documento</option>
                    <option value="AS">AS</option>
                    <option value="CC">CC</option>
                    <option value="CD">CD</option>
                    <option value="CE">CE</option>
                    <option value="DE">DE</option>
                    <option value="MS">MS</option>
                    <option value="NI">NI</option>
                    <option value="NIT">NIT</option>
                    <option value="NU">NU</option>
                    <option value="NV">NV</option>
                    <option value="PA">PA</option>
                    <option value="PE">PE</option>
                    <option value="PT">PT</option>
                    <option value="RC">RC</option>
                    <option value="SI">SI</option>
                    <option value="TI">TI</option>
                </select>
                </label>

                <label style={{ display: "flex", flexDirection: "column", fontSize: 13, color: "#374151" }}>
                  CSEC
                  <input value={hiscsec} onChange={(e) => setHiscsec(e.target.value)} placeholder="CSEC" style={{ ...inputStyle, marginTop: 8 }} />
                </label>
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
            <button
              type="button"
              onClick={() => doAction("preview")}
              disabled={loading}
              style={{
                padding: "10px 14px",
                background: loading ? "#93c5fd" : "#06b6d4",
                color: "#fff",
                border: "none",
                borderRadius: 10,
                cursor: loading ? "not-allowed" : "pointer",
                fontSize: 15,
                fontWeight: 600,
              }}
            >
              {loading ? "Cargando..." : "Previsualizar"}
            </button>

            <button
              type="submit"
              disabled={loading}
              style={{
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
              {loading ? "Procesando..." : "Aplicar cambios"}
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
        </form>

        {/* Preview section */}
        <section style={{ marginTop: 18 }}>
          <h3 style={{ marginBottom: 8 }}>Preview</h3>
          {!preview && <div style={{ color: "#6b7280" }}>Sin datos — haga click en "Previsualizar" para ver registros.</div>}

          {preview && (
            <div>
              {/* Mostrar solo columnas relevantes por tabla para no saturar la UI */}
              {Array.isArray(preview.citas) && preview.citas.length > 0 ? (
                preview.citas.map((rs: any[], idx: number) =>
                  renderTable(
                    `CITMED (set ${idx + 1})`,
                    rs,
                    [
                      { key: "CITNUM", label: "Folio" },
                      { key: "CITFECHA", label: "Fecha" },
                      { key: "CITHORA", label: "Hora" },
                      { key: "CITPRO", label: "Procedimiento" },
                      { key: "CITESTP", label: "Estado" },
                      { key: "CITCANCEP", label: "Cancelado" },
                      { key: "CITOBS", label: "Observación" }
                    ]
                  )
                )
              ) : (
                renderTable("CITMED", preview.citas?.recordset || preview.citas?.recordsets?.[0] || [], [
                  { key: "CITNUM", label: "Folio" },
                  { key: "CITFECHA", label: "Fecha" },
                  { key: "CITHORA", label: "Hora" },
                  { key: "CITPRO", label: "Procedimiento" },
                  { key: "CITESTP", label: "Estado" },
                  { key: "CITCANCEP", label: "Cancelado" },
                  { key: "CITOBS", label: "Observación" }
                ])
              )}

              {renderTable(
                "CTRLCITAS",
                preview.ctrl || preview.ctrl?.recordset || [],
                [
                  { key: "CITNUM", label: "Folio" },
                  { key: "CITSTSCIT", label: "Estado control" },
                  { key: "CTRLFECHA", label: "Fecha control" },
                  { key: "CTRLHORA", label: "Hora control" },
                  { key: "CTRLUSR", label: "Usuario" },
                  { key: "CTRLDESC", label: "Descripción / motivo" }
                ]
              )}

              {Array.isArray(preview.hc) && preview.hc.length > 0
                ? preview.hc.map((rs: any[], i: number) =>
                    renderTable(`HCCOM (set ${i + 1})`, rs, [
                      { key: "HISCKEY", label: "Documento" },
                      { key: "HISTIPDOC", label: "Tipo documento" },
                      { key: "HISCSEC", label: "Folio" },
                      { key: "HCPRCCOD", label: "Código procedimiento" },
                      { key: "HCPRCEST", label: "Estado procedimiento" },
                      { key: "HCPRSTGR", label: "Estado grupo" }
                    ])
                  )
                : renderTable(
                    "HCCOM",
                    preview.hc?.recordsets?.flat?.() || preview.hc?.recordset || [],
                    [
                      { key: "HISCKEY", label: "Documento" },
                      { key: "HISTIPDOC", label: "Tipo documento" },
                      { key: "HISCSEC", label: "Folio" },
                      { key: "HCPRCCOD", label: "Código procedimiento" },
                      { key: "HCPRCEST", label: "Estado procedimiento" },
                      { key: "HCPRSTGR", label: "Estado grupo" }
                    ]
                  )}

              {renderTable(
                "MAEPAC",
                preview.maepac || preview.maepac?.recordset || [],
                [
                  { key: "MENNIT", label: "Contrato" },
                  { key: "MPCedu", label: "Documento" },
                  { key: "MPNom", label: "Nombre" },
                  { key: "MPAPE", label: "Apellidos" }
                ]
              )}

              {renderTable(
                "INGRESOS",
                preview.ingresos || preview.ingresos?.recordset || [],
                [
                  { key: "MPCedu", label: "Documento" },
                  { key: "IngCsc", label: "Folio ingreso" },
                  { key: "IngFecAdm", label: "Fecha admisión" },
                  { key: "IngFecEgr", label: "Fecha egreso" },
                  { key: "IngNit", label: "NIT / Contrato" }
                ]
              )}

              <div style={{ marginTop: 12 }}>
                <details>
                  <summary style={{ cursor: "pointer" }}>Ver JSON completo</summary>
                  <pre style={{ background: "#0b1220", color: "#dbeafe", padding: 12, borderRadius: 8, overflowX: "auto" }}>
                    {JSON.stringify(preview, null, 2)}
                  </pre>
                </details>
              </div>
            </div>
          )}
        </section>
      </section>
    </main>
  );
}