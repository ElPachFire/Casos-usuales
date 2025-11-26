"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";

export default function HabilitarFuripsPage() {
  const router = useRouter();

  // documento ahora solo números positivos
  const [documento, setDocumento] = useState<string>("");
  const [documentoError, setDocumentoError] = useState<string | null>(null);
  const [documentoTouched, setDocumentoTouched] = useState(false);

  // tipo de documento seleccionable
  const [tipoDocumento, setTipoDocumento] = useState<string>("");
  const tipoOptions = [
    "AS","CC","CD","CE","DE","MS","NI","NIT","NU","NV","PA","PE","PT","RC","SI","TI"
  ];

  const [ingresos, setIngresos] = useState<any[] | null>(null);
  const [tmpfac, setTmpfac] = useState<any[] | null>(null);

  // consecutivo: solo números positivos
  const [selectedConsec, setSelectedConsec] = useState<string>("");
  const [consecError, setConsecError] = useState<string | null>(null);
  const [consecTouched, setConsecTouched] = useState(false);

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // validadores
  function validateDocumento(value: string) {
    if (!value) return "Ingrese documento.";
    if (!/^[0-9]+$/.test(value)) return "Sólo dígitos (0-9).";
    if (/^0+$/.test(value)) return "Documento debe ser mayor que 0.";
    return null;
  }

  function validateConsec(value: string) {
    if (!value) return "Ingrese consecutivo.";
    if (!/^[0-9]+$/.test(value)) return "Sólo dígitos (0-9).";
    if (/^0+$/.test(value)) return "Consecutivo debe ser mayor que 0.";
    return null;
  }

  async function consultar() {
    const docErr = validateDocumento(documento);
    setDocumentoError(docErr);
    setDocumentoTouched(true);

    if (docErr) {
      setMsg("Corrija el documento antes de consultar.");
      return;
    }
    if (!tipoDocumento) {
      setMsg("Seleccione tipo de documento.");
      return;
    }

    setMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/habilitar-furips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "get", documento: documento.trim(), tipoDocumento }),
      });
      const j = await res.json();
      if (j.ok) {
        setIngresos(j.ingresos || []);
        setTmpfac(j.tmpfac || []);
        setMsg(null);
        setSelectedConsec("");
      } else {
        setMsg("Error: " + (j.error || "respuesta inválida"));
      }
    } catch (e) {
      setMsg("Error de red: " + String(e));
    } finally {
      setLoading(false);
    }
  }

  async function disableConsecutivo() {
    const docErr = validateDocumento(documento);
    const consErr = validateConsec(selectedConsec);

    setDocumentoError(docErr);
    setDocumentoTouched(true);
    setConsecError(consErr);
    setConsecTouched(true);

    if (docErr || consErr) {
      setMsg("Corrija los errores antes de desactivar.");
      return;
    }
    if (!tipoDocumento) {
      setMsg("Seleccione tipo de documento.");
      return;
    }

    if (!confirm(`Confirmar desactivar consecutivo ${selectedConsec} para documento ${documento}?`)) return;

    setLoading(true);
    try {
      const res = await fetch("/api/habilitar-furips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "disable",
          documento: documento.trim(),
          tipoDocumento,
          ingresoConsec: String(selectedConsec)
        }),
      });
      const j = await res.json();
      if (j.ok) {
        setMsg("Consecutivo desactivado correctamente.");
        await consultar();
      } else {
        setMsg("Error: " + (j.error || "respuesta inválida"));
      }
    } catch (e) {
      setMsg("Error de red: " + String(e));
    } finally {
      setLoading(false);
    }
  }

  function formatDateValue(v: any) {
    if (v === null || v === undefined || v === "") return "";
    if (typeof v === "string") {
      // Formatos esperados: "2025-01-10T07:33:59.000Z" o "2025-01-10T07:33:59"
      const m = v.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})/);
      if (m) return `${m[1]} ${m[2]}`;
      return v;
    }
    // Date object -> formato yyyy-mm-dd hh:mm:ss
    if (v instanceof Date && !isNaN(v.getTime())) {
      const pad = (n: number) => String(n).padStart(2, "0");
      return `${v.getFullYear()}-${pad(v.getMonth()+1)}-${pad(v.getDate())} ${pad(v.getHours())}:${pad(v.getMinutes())}:${pad(v.getSeconds())}`;
    }
    return String(v);
  }

  // helper para leer campos tratando variantes de mayúsculas/minúsculas
  function getFieldValue(row: any, key: string) {
    if (!row || !key) return "";
    // intentos en orden: exacto, lower, upper, camelCase, pascalCase
    const tryKeys = [
      key,
      key.toLowerCase(),
      key.toUpperCase(),
      key.charAt(0).toLowerCase() + key.slice(1), // camel-ish
      key.charAt(0).toUpperCase() + key.slice(1), // Pascal-ish
    ];
    for (const k of tryKeys) {
      if (k in row && row[k] !== undefined) return row[k];
    }
    // si el objeto tiene keys similares (ej. MPCedu) tratamos coincidencia parcial
    const foundKey = Object.keys(row).find(rk => rk.toLowerCase() === key.toLowerCase());
    if (foundKey) return row[foundKey];
    return "";
  }

  function renderMiniTable(title: string, rows: any[], cols: { key: string; label: string }[]) {
    if (!rows || rows.length === 0) return <div style={{ color: "#6b7280" }}>Sin registros</div>;
    return (
      <div style={{ marginTop: 8 }}>
        <h4 style={{ margin: "6px 0", fontSize: 14 }}>{title} — {rows.length}</h4>
        <div style={{ overflow: "auto", maxHeight: 320, border: "1px solid #eef2f7", borderRadius: 8, background: "#fff" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead style={{ background: "#fbfdff", position: "sticky", top: 0 }}>
              <tr>
                {cols.map(c => <th key={c.key} style={{ textAlign: "left", padding: 8, borderBottom: "1px solid #eef2f7", fontSize: 12 }}>{c.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} style={{ borderBottom: "1px solid #f8fafc" }}>
                  {cols.map(c => {
                    const raw = getFieldValue(r, c.key);
                    return <td key={c.key} style={{ padding: 8, fontSize: 13 }}>{formatDateValue(raw)}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <main style={{ padding: 24, fontFamily: "Inter, system-ui, Arial", background: "#f6fbff", minHeight: "100vh" }}>
      <section style={{
        maxWidth: 920, margin: "18px auto", background: "#fff", borderRadius: 12,
        padding: 22, boxShadow: "0 10px 30px rgba(2,6,23,0.06)", border: "1px solid rgba(15,23,42,0.04)"
      }}>
        <header style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 12 }}>
          <div style={{
            width: 56, height: 56, borderRadius: 12, display: "flex", alignItems: "center",
            justifyContent: "center", background: "linear-gradient(135deg,#06b6d4,#6366f1)", color: "#fff", fontSize: 26
          }}>🔧</div>
          <div style={{ flex: 1 }}>
            <h1 style={{ margin: 0, fontSize: 18 }}>Habilitar FURIPS / Consecutivo</h1>
            <p style={{ margin: "6px 0 0", color: "#6b7280", fontSize: 13 }}>
              Consultar y desactivar el consecutivo de INGRESOS y TMPFAC para permitir modificación.
            </p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => router.push("/inicio")} style={{
              padding: "8px 12px", background: "#eef2ff", color: "#2563eb", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13
            }}>Volver</button>
          </div>
        </header>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 260px", gap: 12 }}>
          <div>
            <div style={{ display: "flex", gap: 8, alignItems: "end", flexWrap: "wrap" }}>
              <div style={{ flex: "1 1 220px", minWidth: 0 }}>
                <label style={{ fontSize: 13, color: "#374151", display: "block" }}>
                  Número del Documento (MPCEDU)
                </label>
                <input
                  value={documento}
                  onChange={(e) => {
                    const onlyDigits = e.target.value.replace(/\D+/g, "");
                    setDocumento(onlyDigits);
                    if (documentoTouched) setDocumentoError(validateDocumento(onlyDigits));
                  }}
                  onBlur={() => {
                    setDocumentoTouched(true);
                    setDocumentoError(validateDocumento(documento));
                  }}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="Ej. 1085339665"
                  style={{ width: "100%", padding: 10, marginTop: 8, borderRadius: 8, border: "1px solid #e6edf3" }}
                />
                {documentoError && <div style={{ marginTop: 6, color: "#b91c1c", fontSize: 12 }}>{documentoError}</div>}
              </div>

              <div style={{ width: 160 }}>
                <label style={{ fontSize: 13, color: "#374151", display: "block" }}>Tipo documento</label>
                <select
                  value={tipoDocumento}
                  onChange={(e) => setTipoDocumento(e.target.value)}
                  style={{ width: "100%", padding: 10, marginTop: 8, borderRadius: 8, border: "1px solid #e6edf3" }}
                >
                  <option value="">— Seleccione —</option>
                  {tipoOptions.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>

            <div style={{ marginTop: 12, display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button onClick={consultar} disabled={loading} style={{
                padding: "10px 14px", background: "#06b6d4", color: "#fff", border: "none", borderRadius: 10, cursor: "pointer", fontWeight: 600
              }}>{loading ? "Cargando..." : "Consultar"}</button>

              <button onClick={() => { setDocumento(""); setIngresos(null); setTmpfac(null); setSelectedConsec(""); setMsg(null); setTipoDocumento(""); setDocumentoError(null); setConsecError(null); }} style={{
                padding: "10px 14px", background: "#f3f4f6", color: "#374151", border: "none", borderRadius: 10
              }}>Limpiar</button>
            </div>

            {msg && <div style={{ marginTop: 12, padding: 10, borderRadius: 8, background: "#fff5f5", color: "#7f1d1d" }}>{msg}</div>}
          </div>

          <div style={{ background: "#fff", padding: 12, borderRadius: 10, boxShadow: "0 6px 18px rgba(2,6,23,0.04)" }}>
            <div style={{ fontSize: 13, color: "#374151", marginBottom: 8 }}>Consecutivo a desactivar</div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ flex: "1 1 0", minWidth: 0 }}>
                <label style={{ display: "block", fontSize: 12, color: "#6b7280", marginBottom: 6 }}>Consecutivo (INGCSC)</label>
                <input
                  value={selectedConsec}
                  onChange={(e) => {
                    const onlyDigits = e.target.value.replace(/\D+/g, "");
                    setSelectedConsec(onlyDigits);
                    if (consecTouched) setConsecError(validateConsec(onlyDigits));
                  }}
                  onBlur={() => {
                    setConsecTouched(true);
                    setConsecError(validateConsec(selectedConsec));
                  }}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="Ej. 2"
                  style={{
                    width: "100%",
                    padding: 10,
                    borderRadius: 8,
                    border: "1px solid #e6edf3",
                    minWidth: 0,
                  }}
                />
                {consecError && <div style={{ marginTop: 6, color: "#b91c1c", fontSize: 12 }}>{consecError}</div>}
              </div>

              <div style={{ flex: "0 0 auto" }}>
                <button
                  onClick={disableConsecutivo}
                  disabled={loading || selectedConsec === "" || Boolean(consecError) || Boolean(documentoError) || !tipoDocumento}
                  style={{
                    padding: "10px 14px", background: "#ef4444", color: "#fff", border: "none", borderRadius: 8,
                    cursor: selectedConsec !== "" && !consecError ? "pointer" : "not-allowed"
                  }}
                >
                  Desactivar
                </button>
              </div>
            </div>

            <div style={{ marginTop: 10, fontSize: 12, color: "#6b7280" }}>
              Al desactivar se pone en 0 el campo que bloquea la generación del consecutivo.
            </div>
          </div>
        </div>

        <section style={{ marginTop: 18 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div style={{ background: "#fff", padding: 14, borderRadius: 10 }}>
              <h3 style={{ marginTop: 0, marginBottom: 10, fontSize: 15 }}>INGRESOS</h3>
              {renderMiniTable("Registros INGRESOS", ingresos ?? [], [
                { key: "INGCSC", label: "Consecutivo" },
                { key: "INGCTVAC", label: "Consecutivo activo" },
                { key: "MPCEDU", label: "Documento" },
                { key: "IngFecAdm", label: "Fec. admisión" }
              ])}
            </div>

            <div style={{ background: "#fff", padding: 14, borderRadius: 10 }}>
              <h3 style={{ marginTop: 0, marginBottom: 10, fontSize: 15 }}>TMPFAC</h3>
              {renderMiniTable("Registros TMPFAC", tmpfac ?? [], [
                { key: "TMCTVING", label: "Consecutivo" },
                { key: "TmCtvAct", label: "Consecutivo activo" },
                { key: "TFCEDU", label: "Documento" },
                { key: "TFFEC", label: "Fecha" }
              ])}
            </div>
          </div>
        </section>
      </section>
    </main>
  );
}
