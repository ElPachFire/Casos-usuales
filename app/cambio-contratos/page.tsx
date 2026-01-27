"use client";
import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";

export default function CambioContratosPage(): React.JSX.Element {
  const router = useRouter();
  const [mpcedu, setMpcedu] = useState("");
  const [docType, setDocType] = useState<"CC" | "CE" | "TI">("CC");
  const [docError, setDocError] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [ingYear, setIngYear] = useState("");
  const [ingMonth, setIngMonth] = useState("");
  const [ingDay, setIngDay] = useState("");
  const [hcYear, setHcYear] = useState("");
  // estados de carga
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [loadingApply, setLoadingApply] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [preview, setPreview] = useState<any>(null);
  const [diagnostics, setDiagnostics] = useState<any>(null);

  // parámetros que controlan los UPDATEs (expuestos al usuario)
  const [oldFHCCodCto, setOldFHCCodCto] = useState("");
  const [newFHCCodCto, setNewFHCCodCto] = useState("");
  // nuevo campo: código de contrato único (máx 15 caracteres)
  const [contractCode, setContractCode] = useState("");
  const [hcUpdateFrom, setHcUpdateFrom] = useState("");
  const [hcUpdateTo, setHcUpdateTo] = useState("");

  // parámetros para actualizar INGRESOS (IngNit y folio IngCsc)
  const [ingUpdateMPCedu, setIngUpdateMPCedu] = useState("");
  const [ingUpdateFilterNit, setIngUpdateFilterNit] = useState("");
  const [ingUpdateNewNit, setIngUpdateNewNit] = useState("");
  const [ingUpdateIngCsc, setIngUpdateIngCsc] = useState(""); // folio actual obligatorio
  const [ingUpdateNewIngCsc, setIngUpdateNewIngCsc] = useState(""); // nuevo folio (opcional si solo cambia nit)

  // validaciones simples para los parámetros de update
  const updateParamsError = (() => {
    if (contractCode && !newFHCCodCto)
      return "Si indica contrato actual debe indicar el nuevo contrato (new).";
    if (contractCode && contractCode.length > 15)
      return "El código de contrato no puede tener más de 15 caracteres.";
    if (hcUpdateFrom && hcUpdateTo) {
      const a = Number(hcUpdateFrom),
        b = Number(hcUpdateTo);
      if (Number.isFinite(a) && Number.isFinite(b) && a > b)
        return "HISCSEC from no puede ser mayor que to.";
    }
    // Bloqueo adicional: si se intenta cambiar MPCedu, exigir folio actual (IngCsc)
    if (ingUpdateMPCedu && !ingUpdateIngCsc) {
      return "Para cambiar MPCedu es obligatorio indicar el folio (IngCsc) actual.";
    }
    return null;
  })();

  // limpia y valida documento: sólo dígitos, > 0
  const onDocChange = (raw: string) => {
    const cleaned = String(raw ?? "").replace(/\D/g, ""); // elimina todo lo que no sea dígito
    setMpcedu(cleaned);
    if (!cleaned) {
      setDocError("El documento es obligatorio.");
      return;
    }
    try {
      const num = BigInt(cleaned);
      if (num <= 0) setDocError("El documento debe ser un número positivo.");
      else setDocError(null);
    } catch {
      setDocError("Documento inválido.");
    }
  };

  const previewAction = async () => {
    if (!mpcedu.trim() && !contractCode.trim()) {
      setMessage(
        "Ingrese el número del documento o el código de contrato antes de previsualizar.",
      );
      return;
    }
    setLoadingPreview(true);
    setMessage(null);
    setPreview(null);
    setDiagnostics(null);
    try {
      const payload: any = { mpcedu, docType };
      if (contractCode) payload.contractCode = contractCode;
      if (ingYear) payload.ingYear = Number(ingYear);
      if (ingMonth) payload.ingMonth = Number(ingMonth);
      if (ingDay) payload.ingDay = Number(ingDay);
      if (hcYear) payload.hcYear = Number(hcYear);

      // incluir parámetros de update en preview para que el backend pueda devolver conteos/posibles filas afectadas
      if (oldFHCCodCto) payload.oldFHCCodCto = oldFHCCodCto;
      if (newFHCCodCto) payload.newFHCCodCto = newFHCCodCto;
      if (hcUpdateFrom) payload.hcUpdateFrom = Number(hcUpdateFrom);
      if (hcUpdateTo) payload.hcUpdateTo = Number(hcUpdateTo);

      // añadir parámetros para actualización de INGRESOS
      if (ingUpdateMPCedu) payload.ingUpdateMPCedu = ingUpdateMPCedu;
      if (ingUpdateFilterNit) payload.ingUpdateFilterNit = ingUpdateFilterNit;
      if (ingUpdateNewNit) payload.ingUpdateNewNit = ingUpdateNewNit;
      if (ingUpdateIngCsc) payload.ingUpdateIngCsc = ingUpdateIngCsc;
      if (ingUpdateNewIngCsc) payload.ingUpdateNewIngCsc = ingUpdateNewIngCsc;

      // no establecer defaults aquí: aplicar solo lo que el usuario suministre
      payload.action = "preview";

      const res = await fetch("/api/cambio-contratos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const text = await res.text();
      const data = (() => {
        try {
          return JSON.parse(text);
        } catch {
          return { message: text };
        }
      })();
      if (!res.ok) throw new Error(data?.message ?? `Status ${res.status}`);
      setPreview({
        ingresos: data.ingresos ?? data.ingresosSample,
        hc: data.hcRows ?? data.hcSample,
        maepac: data.maepac ?? data.maepacSample,
      });
      setDiagnostics(data.diagnostics ?? null);
      setMessage(
        "Previsualización cargada. Verifique la información antes de aplicar los cambios.",
      );
    } catch (err: any) {
      setMessage(err?.message ?? "Error al previsualizar");
    } finally {
      setLoadingPreview(false);
    }
  };

  // abrir modal de confirmación
  const applyAction = () => {
    if (!mpcedu.trim() && !contractCode.trim()) {
      setMessage(
        "Ingrese documento (mpcedu) o código de contrato antes de aplicar.",
      );
      return;
    }
    if (updateParamsError) {
      setMessage(updateParamsError);
      return;
    }
    setShowConfirm(true);
  };

  // ejecutar el apply (llamado desde el modal)
  const doApply = async () => {
    setShowConfirm(false);
    setLoadingApply(true);
    setMessage(null);
    try {
      const payload: any = { mpcedu, docType, action: "apply" };
      if (contractCode) payload.contractCode = contractCode;
      if (ingYear) payload.ingYear = Number(ingYear);
      if (ingMonth) payload.ingMonth = Number(ingMonth);
      if (ingDay) payload.ingDay = Number(ingDay);
      if (hcYear) payload.hcYear = Number(hcYear);

      // enviar los parámetros de actualización según lo indicado por el usuario
      if (oldFHCCodCto) payload.oldFHCCodCto = oldFHCCodCto;
      if (newFHCCodCto) payload.newFHCCodCto = newFHCCodCto;
      if (hcUpdateFrom) payload.hcUpdateFrom = Number(hcUpdateFrom);
      if (hcUpdateTo) payload.hcUpdateTo = Number(hcUpdateTo);

      // añadir parámetros para actualización de INGRESOS
      if (ingUpdateMPCedu) payload.ingUpdateMPCedu = ingUpdateMPCedu;
      if (ingUpdateFilterNit) payload.ingUpdateFilterNit = ingUpdateFilterNit;
      if (ingUpdateNewNit) payload.ingUpdateNewNit = ingUpdateNewNit;
      if (ingUpdateIngCsc) payload.ingUpdateIngCsc = ingUpdateIngCsc;
      if (ingUpdateNewIngCsc) payload.ingUpdateNewIngCsc = ingUpdateNewIngCsc;

      // no establecer defaults aquí: aplicar solo lo que el usuario suministre

      const res = await fetch("/api/cambio-contratos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const text = await res.text();
      const data = (() => {
        try {
          return JSON.parse(text);
        } catch {
          return { message: text };
        }
      })();
      if (!res.ok) throw new Error(data?.message ?? `Status ${res.status}`);
      setMessage(
        "Cambios aplicados. Revisa diagnostics y vuelve a previsualizar.",
      );
      setDiagnostics(data.diagnostics ?? null);
      setPreview({
        ingresos: data.ingresosSample,
        hc: data.hcSample,
        maepac: data.maepacSample,
      });
    } catch (err: any) {
      setMessage(err?.message ?? "Error al aplicar cambios");
    } finally {
      setLoadingApply(false);
    }
  };

  function normalizeKey(k: string) {
    return String(k ?? "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  }

  // Formatea ISO (ej. 2025-04-06T07:33:16.000Z) a "YYYY-MM-DD HH:MM:SS"
  function formatIsoToSqlDatetime(s: string): string {
    if (typeof s !== "string") return String(s ?? "");
    const m = s.match(
      /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(?:\.\d+)?(?:Z|[+\-]\d{2}:\d{2})?$/,
    );
    if (m) return `${m[1]} ${m[2]}`;
    return s;
  }

  const getCellValue = (row: any, key: string) => {
    if (!row) return "";
    if (key in row) return row[key];
    const lc = key.toLowerCase();
    if (lc in row) return row[lc];
    // intentar key normalizada
    const nk = normalizeKey(key);
    for (const prop of Object.keys(row)) {
      if (normalizeKey(prop) === nk) return row[prop];
    }
    return row[key] ?? row[lc] ?? "";
  };

  // Normalizar preview: unificar nombres de columna que pueden venir con distinto casing/alias
  const normalizedPreview = useMemo(() => {
    if (!preview) return null;
    const ingresos = (preview.ingresos ?? []).map((r: any) => ({ ...r }));
    const hc = (preview.hc ?? []).map((r: any) => {
      const HCCodCto =
        r.HCCodCto ??
        r.FHCCodCto ??
        r.hfccodcto ??
        r.fhccodcto ??
        r.FHCCodCto ??
        r.fhccodcto;
      const HCCodEmp =
        r.HCCodEmp ?? r.HCCODEMP ?? r.hccodemp ?? r.hccodemP ?? r.hccodemp;
      const HISCSEC =
        r.HISCSEC ?? r.hiscsec ?? r.HisCsec ?? r.hiscCsec ?? r.hiscsec;
      return { ...r, HCCodCto, HCCodEmp, HISCSEC };
    });
    const maepac = (preview.maepac ?? []).map((r: any) => {
      const MENNIT = r.MENNIT ?? r.mennit ?? r.MenNit ?? r.MenNit;
      return { ...r, MENNIT };
    });
    return { ingresos, hc, maepac };
  }, [preview]);

  const renderTable = (
    rows: any[] = [],
    cols: (string | { key: string; label: string })[] = [],
  ) => {
    if (!rows || rows.length === 0)
      return <div style={{ color: "#6b7280" }}>No hay registros.</div>;
    const colsDef = cols.map((c) =>
      typeof c === "string" ? { key: c, label: c } : c,
    );
    return (
      <div style={{ overflowX: "auto" }}>
        <table
          style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}
        >
          <thead>
            <tr>
              {colsDef.map((c) => (
                <th
                  key={c.key}
                  style={{
                    textAlign: "left",
                    padding: "8px 10px",
                    borderBottom: "1px solid #e6edf3",
                    background: "#fafafa",
                  }}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} style={{ borderBottom: "1px solid #f1f5f9" }}>
                {colsDef.map((col) => (
                  <td
                    key={col.key}
                    style={{
                      padding: "8px 10px",
                      verticalAlign: "top",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {(() => {
                      const raw = getCellValue(r, col.key);
                      // si viene Date object o ISO string, formatear a "YYYY-MM-DD HH:MM:SS"
                      if (raw instanceof Date) {
                        const d = raw as Date;
                        const pad = (n: number) => String(n).padStart(2, "0");
                        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`.slice(
                          0,
                          220,
                        );
                      }
                      if (typeof raw === "string") {
                        return formatIsoToSqlDatetime(raw).slice(0, 220);
                      }
                      return String(raw ?? "").slice(0, 220);
                    })()}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  // aceptar contractCode como input válido también
  const hasInput = !!mpcedu.trim() || !!contractCode.trim();
  const isDisabledPreview = loadingPreview || !!docError || !hasInput;
  const isDisabledApply =
    loadingApply || !!docError || !hasInput || !!updateParamsError;

  return (
    <main
      style={{
        maxWidth: 1200,
        margin: "0 auto",
        padding: "24px 16px",
        fontFamily: "sans-serif",
      }}
    >
      {/* modal de confirmación */}
      {showConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(2,6,23,0.5)",
            zIndex: 60,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 560,
              background: "#fff",
              borderRadius: 12,
              padding: 20,
              boxShadow: "0 20px 40px rgba(2,6,23,0.2)",
            }}
          >
            <h3 style={{ margin: 0, fontSize: 16, color: "#0f172a" }}>
              Confirmar aplicación de cambios
            </h3>
            <p style={{ marginTop: 8, color: "#374151" }}>
              Vas a actualizar los datos para el documento{" "}
              <strong>{mpcedu}</strong> (tipo <strong>{docType}</strong>).
              ¿Deseas continuar?
            </p>

            <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
              <button
                onClick={() => setShowConfirm(false)}
                style={{
                  flex: 1,
                  padding: "10px 12px",
                  background: "#f3f4f6",
                  color: "#374151",
                  border: "none",
                  borderRadius: 10,
                }}
              >
                Cancelar
              </button>
              <button
                onClick={doApply}
                disabled={loadingApply}
                style={{
                  flex: 1,
                  padding: "10px 12px",
                  background: "#059669",
                  color: "#fff",
                  border: "none",
                  borderRadius: 10,
                }}
              >
                {loadingApply ? "Procesando..." : "Confirmar y ejecutar"}
              </button>
            </div>
          </div>
        </div>
      )}

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          marginBottom: 18,
        }}
      >
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 10,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "linear-gradient(135deg,#06b6d4,#6366f1)",
              color: "#fff",
              fontSize: 26,
            }}
          >
            ⚙️
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 20, color: "#0f172a" }}>
              Cambio de contratos
            </h1>
            <div style={{ color: "#6b7280", fontSize: 13 }}>
              Se cambiarán los contratos del empleado según los parámetros
              ingresados.
            </div>
          </div>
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
      </div>

      <section
        style={{
          background: "#ffffff",
          padding: 18,
          borderRadius: 10,
          boxShadow: "0 6px 18px rgba(2,6,23,0.04)",
          marginBottom: 16,
        }}
      >
        {/* Area del Formulario */}
        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
        >
          <div>
            <label style={{ display: "block", fontSize: 13, marginBottom: 6 }}>
              Número del documento
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                placeholder="Sólo números, p. ej. 1193368866"
                value={mpcedu}
                onChange={(e) => onDocChange(e.target.value)}
                style={{
                  flex: 1,
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: `1px solid ${docError ? "#fca5a5" : "#e6edf3"}`,
                }}
              />
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as "CC" | "CE")}
                style={{
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid #e6edf3",
                  background: "#fff",
                }}
              >
                <option value="CC">CC</option>
                <option value="CE">CE</option>
                <option value="TI">TI</option>
              </select>
            </div>
            {docError && (
              <div style={{ color: "#b91c1c", marginTop: 8, fontSize: 13 }}>
                {docError}
              </div>
            )}
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <div style={{ flex: "1 1 80px" }}>
              <label
                style={{ display: "block", fontSize: 13, marginBottom: 6 }}
              >
                Año ingreso
              </label>
              <input
                placeholder="YYYY"
                value={ingYear}
                onChange={(e) => setIngYear(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid #e6edf3",
                }}
              />
            </div>
            <div style={{ flex: "1 1 70px" }}>
              <label
                style={{ display: "block", fontSize: 13, marginBottom: 6 }}
              >
                Mes
              </label>
              <input
                placeholder="MM"
                value={ingMonth}
                onChange={(e) => setIngMonth(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid #e6edf3",
                }}
              />
            </div>
            <div style={{ flex: "1 1 70px" }}>
              <label
                style={{ display: "block", fontSize: 13, marginBottom: 6 }}
              >
                Día
              </label>
              <input
                placeholder="DD"
                value={ingDay}
                onChange={(e) => setIngDay(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid #e6edf3",
                }}
              />
            </div>
            <div style={{ flex: "1 1 110px" }}>
              <label
                style={{ display: "block", fontSize: 13, marginBottom: 6 }}
              >
                Año HCCOM1
              </label>
              <input
                placeholder="YYYY"
                value={hcYear}
                onChange={(e) => setHcYear(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid #e6edf3",
                }}
              />
            </div>
          </div>
        </div>

        <div style={{ marginTop: 14, display: "flex", gap: 8 }}>
          <button
            onClick={previewAction}
            disabled={isDisabledPreview}
            style={{
              padding: "10px 14px",
              borderRadius: 8,
              border: "1px solid #c7e0ff",
              background: "#eef9ff",
              cursor: isDisabledPreview ? "not-allowed" : "pointer",
            }}
          >
            {loadingPreview ? "Procesando..." : "Previsualizar"}
          </button>

          <button
            onClick={applyAction}
            disabled={isDisabledApply}
            style={{
              padding: "10px 14px",
              borderRadius: 8,
              border: "none",
              background: "#0ea5a4",
              color: "#fff",
              cursor: isDisabledApply ? "not-allowed" : "pointer",
            }}
          >
            {loadingApply ? "Aplicando..." : "Aplicar cambios"}
          </button>
        </div>

        {/* Parámetros de actualización*/}
        <div
          style={{
            marginTop: 12,
            borderTop: "1px solid #eef2ff",
            paddingTop: 12,
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 8,
          }}
        >
          <div style={{ display: "flex", gap: 8 }}>
            <input
              placeholder="Nuevo código de contrato (HCCOM1)"
              value={newFHCCodCto}
              onChange={(e) => setNewFHCCodCto(e.target.value)}
              style={{
                flex: 1,
                padding: "8px 10px",
                borderRadius: 8,
                border: "1px solid #e6edf3",
              }}
            />
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <input
              placeholder="Desde que folio"
              value={hcUpdateFrom}
              onChange={(e) =>
                setHcUpdateFrom(e.target.value.replace(/\D/g, ""))
              }
              style={{
                width: 140,
                padding: "8px 10px",
                borderRadius: 8,
                border: "1px solid #e6edf3",
              }}
            />
            <input
              placeholder="Hasta que folio"
              value={hcUpdateTo}
              onChange={(e) => setHcUpdateTo(e.target.value.replace(/\D/g, ""))}
              style={{
                width: 140,
                padding: "8px 10px",
                borderRadius: 8,
                border: "1px solid #e6edf3",
              }}
            />
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <input
              placeholder="Actualizar cédula (Opcional)"
              value={ingUpdateMPCedu}
              onChange={(e) => setIngUpdateMPCedu(e.target.value)}
              style={{
                flex: 1,
                padding: "8px 10px",
                borderRadius: 8,
                border: "1px solid #e6edf3",
              }}
            />
            <input
              placeholder="Nit actual"
              value={ingUpdateFilterNit}
              onChange={(e) => setIngUpdateFilterNit(e.target.value)}
              style={{
                width: 180,
                padding: "8px 10px",
                borderRadius: 8,
                border: "1px solid #e6edf3",
              }}
            />
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <input
              placeholder="Nuevo Nit"
              value={ingUpdateNewNit}
              onChange={(e) => setIngUpdateNewNit(e.target.value)}
              style={{
                width: 180,
                padding: "8px 10px",
                borderRadius: 8,
                border: "1px solid #e6edf3",
              }}
            />
            <input
              placeholder="Actualizar folio"
              value={ingUpdateIngCsc}
              onChange={(e) =>
                setIngUpdateIngCsc(e.target.value.replace(/\D/g, ""))
              }
              style={{
                width: 180,
                padding: "8px 10px",
                borderRadius: 8,
                border: "1px solid #e6edf3",
              }}
            />
            <input
              placeholder="Nuevo folio"
              value={ingUpdateNewIngCsc}
              onChange={(e) =>
                setIngUpdateNewIngCsc(e.target.value.replace(/\D/g, ""))
              }
              style={{
                width: 180,
                padding: "8px 10px",
                borderRadius: 8,
                border: "1px solid #e6edf3",
              }}
            />
          </div>

          {updateParamsError && (
            <div
              style={{ gridColumn: "1 / -1", color: "#b91c1c", fontSize: 13 }}
            >
              {updateParamsError}
            </div>
          )}
        </div>
      </section>

      {preview && (
        <section
          style={{ display: "grid", gridTemplateColumns: "1fr 360px", gap: 16 }}
        >
          <div>
            <div
              style={{
                background: "#fff",
                padding: 14,
                borderRadius: 10,
                boxShadow: "0 6px 18px rgba(2,6,23,0.04)",
              }}
            >
              <h3 style={{ marginTop: 0, marginBottom: 10, fontSize: 16 }}>
                Resultados
              </h3>

              <div style={{ marginBottom: 12 }}>
                <strong>Información encontrada en la tabla MAEPAC</strong>
                <div style={{ marginTop: 8 }}>
                  {renderTable(normalizedPreview?.maepac ?? [], [
                    { key: "MENNIT", label: "Contrato (MENNIT)" },
                  ])}
                </div>
              </div>

              <div style={{ marginBottom: 12 }}>
                <strong>Información encontrada en la tabla de INGRESOS</strong>
                <div style={{ marginTop: 8 }}>
                  {renderTable(normalizedPreview?.ingresos ?? [], [
                    { key: "MPCedu", label: "Número del documento" },
                    { key: "IngFecAdm", label: "Fecha de admisión" },
                    { key: "IngNit", label: "Nit" },
                    { key: "IngCsc", label: "Consecutivos de ingreso" },
                    { key: "IngFecEgr", label: "Fecha de egreso" },
                  ])}
                </div>
              </div>

              <div>
                <strong>Información encontrada en la tabla de HCCOM1</strong>
                <div style={{ marginTop: 8 }}>
                  {renderTable(normalizedPreview?.hc ?? [], [
                    { key: "HCCodCto", label: "Código de contrato" },
                    { key: "HISCSEC", label: "Folio" },
                  ])}
                </div>
              </div>
            </div>

            {/* Diagnostics */}
            {diagnostics && (
              <div
                style={{
                  marginTop: 16,
                  padding: 14,
                  borderRadius: 10,
                  background: "#f9fafb",
                  border: "1px solid #e1e5eb",
                }}
              >
                <h4 style={{ margin: 0, fontSize: 14, color: "#111827" }}>
                  Diagnostics
                </h4>
                <pre
                  style={{
                    marginTop: 8,
                    fontSize: 13,
                    color: "#374151",
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {JSON.stringify(diagnostics, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
