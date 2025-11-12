"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

export default function AsignarCamaPage() {
  const router = useRouter();
  const [documento, setDocumento] = useState("");
  const [tipoDoc, setTipoDoc] = useState("CC");
  const [ingreso, setIngreso] = useState<number | "">("");
  const [cama, setCama] = useState("");
  const [pabellon, setPabellon] = useState("");
  const [dx, setDx] = useState("");
  const [loading, setLoading] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Popup / verificación paciente
  const [showPopup, setShowPopup] = useState(false);
  const [loadingPatient, setLoadingPatient] = useState(false);
  const [confirmedPatient, setConfirmedPatient] = useState(false);
  const [patientInfo, setPatientInfo] = useState<{
    fullName?: string | null;
    document?: string | null;
    folioDate?: string | null;
    expectedDocType?: string | null;
    expectedDocument?: string | null;
    docMismatch?: boolean;
  } | null>(null);

  const reset = () => {
    setDocumento("");
    setTipoDoc("CC");
    setIngreso("");
    setCama("");
    setPabellon("");
    setDx("");
    setMensaje(null);
    setSuccess(false);
    setPatientInfo(null);
    setShowPopup(false);
    setConfirmedPatient(false);
  };

  function formatIsoToPlain(iso?: string | null) {
    if (!iso) return null;
    try {
      return new Date(iso).toISOString().split(".")[0].replace("T", " ");
    } catch {
      return String(iso).replace("T", " ").replace("Z", "");
    }
  }

  // helper: normaliza documento (quita puntos/espacios/comas)
  const normalizeDoc = (s?: string | null) => (s == null ? "" : String(s).replace(/[.\s,]/g, "").trim());

  // helper: devuelve true si la cadena normalizada es un número entero negativo
  const isDocNegative = (s?: string | null) => {
    const n = normalizeDoc(s);
    return /^-?\d+$/.test(n) && Number(n) < 0;
  };
  
  // Consultar paciente y mostrar popup con tipo/número esperados
  const consultarPaciente = async () => {
    setMensaje(null);
    setPatientInfo(null);
    setConfirmedPatient(false);

    if (!documento.trim() || ingreso === "") {
      setMensaje("Completa Documento y Consecutivo de ingreso para consultar.");
      return;
    }
    if (Number(ingreso) < 0) {
      setMensaje("El número de ingreso no puede ser negativo.");
      return;
    }
    if (isDocNegative(documento)) {
      setMensaje("El número de documento no puede ser negativo.");
      return;
    }
    if (pabellon !== "" && Number(pabellon) < 0) {
      setMensaje("El pabellón no puede ser negativo.");
      setLoadingPatient(false);
      return;
    }

    setLoadingPatient(true);
    try {
      const res = await fetch("/api/paciente", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          HISCKEY: String(documento).replace(/[.\s,]/g, ""),
          HISTipDoc: tipoDoc,
          HISCSEC: Number(ingreso),
        }),
      });
      const data = await res.json();
      // si la API responde ok y success true, espera datos en data.patient y data.raw
      const expectedDocType = data?.patient?.tipoDocumentoReal ?? data?.raw?.nombreObj?.tipodoc ?? data?.raw?.folio?.HISTipDoc ?? null;
      const expectedDocument = data?.patient?.document ?? data?.raw?.nombreObj?.documento ?? data?.raw?.folio?.HISCKEY ?? null;

      // normalizaciones para comparar
      const selectedType = String(tipoDoc ?? "").trim().toUpperCase();
      const expectedTypeNorm = expectedDocType ? String(expectedDocType).trim().toUpperCase() : null;
      const docTypeMismatch = expectedTypeNorm ? expectedTypeNorm !== selectedType : false;

      const normalizeDoc = (s: any) => (s == null ? null : String(s).replace(/[.\s,]/g, "").trim());
      const inputDocNorm = normalizeDoc(documento);
      const expectedDocNorm = normalizeDoc(expectedDocument);
      const docNumberMismatch = expectedDocNorm ? expectedDocNorm !== inputDocNorm : false;

      const docMismatch = docTypeMismatch || docNumberMismatch;

      setPatientInfo({
        fullName: data?.patient?.fullName ?? null,
        document: expectedDocument ?? data?.patient?.document ?? null,
        folioDate: data?.patient?.folioDate ?? null,
        expectedDocType: expectedDocType ?? null,
        expectedDocument: expectedDocument ?? null,
        docMismatch,
      });

      if (docMismatch) {
        setMensaje(
          `Advertencia: discrepancia detectada (${docTypeMismatch ? "tipo" : ""}${docTypeMismatch && docNumberMismatch ? " y " : ""}${docNumberMismatch ? "número" : ""}).`
        );
      } else {
        setMensaje(null);
      }

      setShowPopup(true);
    } catch (err) {
      setMensaje("Error de conexión al obtener paciente.");
    } finally {
      setLoadingPatient(false);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensaje(null);
    setSuccess(false);

    if (!documento.trim() || !cama.trim() || !pabellon.trim() || ingreso === "") {
      setMensaje("Completa los campos obligatorios.");
      setTimeout(() => setMensaje(null), 5000);
      return;
    }
    if (Number(ingreso) < 0) {
      setMensaje("El número de ingreso no puede ser negativo.");
      setTimeout(() => setMensaje(null), 5000);
      return;
    }
    if (pabellon === "" || Number(pabellon) < 0) {
      setMensaje("El pabellón es requerido y no puede ser negativo.");
      setTimeout(() => setMensaje(null), 5000);
      return;
    }
    if (isDocNegative(documento)) {
      setMensaje("El número de documento no puede ser negativo.");
      setTimeout(() => setMensaje(null), 5000);
      return;
    }

    // Si hay verificación y hay discrepancia, exigir confirmación
    if (patientInfo?.docMismatch && !confirmedPatient) {
      setMensaje("Antes de asignar, confirma el paciente en la verificación.");
      setTimeout(() => setMensaje(null), 5000);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/asignar-cama", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documento: String(documento).replace(/[.\s,]/g, ""),
          tipoDoc,
          ingreso: Number(ingreso),
          cama: cama.trim(),
          pabellon: pabellon.trim(),
          dx: dx || null,
        }),
      });

      const data = await res.json().catch(() => ({ message: "Respuesta inválida del servidor." }));

      if (res.ok && data.success) {
        setMensaje(data.message || "Cama asignada correctamente.");
        setSuccess(true);
        setTimeout(() => {
          reset();
        }, 3000);
      } else if (res.status === 409) {
        setMensaje(data.message || "Cama no disponible.");
        setTimeout(() => setMensaje(null), 4000);
        setSuccess(false);
      } else {
        setMensaje(data.message || "Error al asignar la cama.");
        setTimeout(() => setMensaje(null), 4000);
        setSuccess(false);
      }
    } catch (err) {
      setMensaje("Error de conexión con el servidor.");
      setTimeout(() => setMensaje(null), 5000);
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
        aria-labelledby="asignar-cama-title"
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
            🛏️
          </div>
          <div style={{ flex: 1 }}>
            <h1 id="asignar-cama-title" style={{ margin: 0, fontSize: 20, color: "#0f172a" }}>
              Asignar cama
            </h1>
            <p style={{ margin: "6px 0 0", color: "#6b7280", fontSize: 13 }}>
              Asigna una cama al paciente y registra el movimiento. Verifica disponibilidad antes de ejecutar.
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

          <div style={{ display: "grid", gridTemplateColumns: "1fr 160px", gap: 12 }}>
            <label style={{ display: "flex", flexDirection: "column", fontSize: 13, color: "#374151" }}>
              Documento
              <input
                value={documento}
                onChange={(e) => setDocumento(e.target.value)}
                placeholder="1094985641"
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
                  background: "#fff",
                }}
              >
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
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <label style={{ display: "flex", flexDirection: "column", fontSize: 13, color: "#374151" }}>
              Consecutivo de ingreso
              <input
                type="number"
                value={ingreso as any}
                onChange={(e) => setIngreso(e.target.value === "" ? "" : Number(e.target.value))}
                placeholder="2"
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
              Diagnóstico (opcional)
              <input
                value={dx}
                onChange={(e) => setDx(e.target.value)}
                placeholder="J219"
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

          <div style={{ display: "grid", gridTemplateColumns: "1fr 160px", gap: 12 }}>
            <label style={{ display: "flex", flexDirection: "column", fontSize: 13, color: "#374151" }}>
              Cama (MPNUMC)
              <input
                value={cama}
                onChange={(e) => setCama(e.target.value.toUpperCase())} // <- uppercase automático
                placeholder="HP203"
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
              Pabellón (MPCODP)
              <input
                type="number"
                value={pabellon}
                onChange={(e) => setPabellon(e.target.value)}
                placeholder="201"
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

          <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 6 }}>
            <button
              type="button"
              onClick={consultarPaciente}
              disabled={loadingPatient}
              style={{
                padding: "10px 14px",
                background: loadingPatient ? "#93c5fd" : "#06b6d4",
                color: "#fff",
                border: "none",
                borderRadius: 10,
                cursor: loadingPatient ? "not-allowed" : "pointer",
                fontSize: 15,
                fontWeight: 600,
              }}
            >
              {loadingPatient ? "Consultando..." : "Consultar paciente"}
            </button>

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
              {loading ? "Asignando..." : "Asignar cama"}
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
            Nota: Se verificará disponibilidad de la cama antes de ejecutar la asignación.
          </p>
        </form>
      </section>

      {/* Popup modal */}
      {showPopup && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(2,6,23,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: 20,
          }}
          onClick={() => setShowPopup(false)}
        >
          <div
            role="document"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 520,
              background: "#fff",
              borderRadius: 12,
              padding: 20,
              boxShadow: "0 12px 40px rgba(2,6,23,0.12)",
            }}
          >
            <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 18, color: "#0f172a" }}>Verificación de paciente</h2>
              <button
                onClick={() => setShowPopup(false)}
                style={{ background: "transparent", border: "none", fontSize: 18, cursor: "pointer" }}
                aria-label="Cerrar"
              >
                ✕
              </button>
            </header>

            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ fontSize: 14, color: "#374151" }}>
                <strong>Nombre:</strong> {patientInfo?.fullName ?? <span style={{ color: "#9ca3af" }}>No disponible</span>}
              </div>

              <div style={{ fontSize: 14, color: "#374151" }}>
                <strong>Documento registrado:</strong>{" "}
                {patientInfo?.document ?? <span style={{ color: "#9ca3af" }}>No disponible</span>}
              </div>

              <div style={{ fontSize: 14, color: "#374151" }}>
                <strong>Tipo registrado (esperado):</strong>{" "}
                {patientInfo?.expectedDocType ?? <span style={{ color: "#9ca3af" }}>No disponible</span>}
              </div>

              <div style={{ fontSize: 14, color: "#374151" }}>
                <strong>Fecha de admisión:</strong>{" "}
                {patientInfo?.folioDate ? formatIsoToPlain(patientInfo.folioDate) : <span style={{ color: "#9ca3af" }}>No disponible</span>}
              </div>

              {patientInfo?.docMismatch && (
                <div style={{ padding: 10, borderRadius: 8, background: "#fff7ed", color: "#92400e", border: "1px solid #ffd8a8", fontSize: 13 }}>
                  ⚠️ Discrepancia detectada: el tipo o número ingresado no concuerdan con lo registrado ({patientInfo.expectedDocType ?? "—"}, {patientInfo.expectedDocument ?? "—"}).
                </div>
              )}

              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <button
                  onClick={() => {
                    setShowPopup(false);
                  }}
                  style={{
                    padding: "8px 12px",
                    background: "#e5e7eb",
                    color: "#0f172a",
                    border: "none",
                    borderRadius: 8,
                    cursor: "pointer",
                  }}
                >
                  Cerrar
                </button>

                <button
                  onClick={() => {
                    setConfirmedPatient(true);
                    setShowPopup(false);
                    setMensaje(null);
                  }}
                  style={{
                    padding: "8px 12px",
                    background: "#10b981",
                    color: "#fff",
                    border: "none",
                    borderRadius: 8,
                    cursor: "pointer",
                  }}
                >
                  Confirmar paciente
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}