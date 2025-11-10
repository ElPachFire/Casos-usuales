"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Time } from "mssql";

export default function CerrarFolioPage() {
  const router = useRouter();
  const [HISCKEY, setHISCKEY] = useState("");
  const [HISTipDoc, setHISTipDoc] = useState("CC");
  const [HISCSEC, setHISCSEC] = useState<number | "">("");
  const [loading, setLoading] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // popup state
  const [showPopup, setShowPopup] = useState(false);
  const [patientInfo, setPatientInfo] = useState<{
    fullName?: string | null;
    document?: string | null;
    folioDate?: string | null;
    docMismatch?: boolean;
    expectedDocType?: string | null;
    expectedDocument?: string | null;
  } | null>(null);
  const [loadingPatient, setLoadingPatient] = useState(false);

  const reset = () => {
    setHISCKEY("");
    setHISCSEC("");
    setMensaje(null);
    setSuccess(false);
    setPatientInfo(null);
    setShowPopup(false);
  };

  // helper: normaliza documento (quita puntos/espacios/comas) y detecta negativos
  const normalizeDoc = (s?: string | null) => (s == null ? "" : String(s).replace(/[.\s,]/g, "").trim());
  const isDocNegative = (s?: string | null) => {
    const n = normalizeDoc(s);
    return /^-?\d+$/.test(n) && Number(n) < 0;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensaje(null);
    setSuccess(false);

    if (!HISCKEY.trim() || HISCSEC === "") {
      setMensaje("Completa Número de documento y Número del Folio.");
      return;
    }

    // Validación: documento no puede ser negativo
    if (isDocNegative(HISCKEY)) {
      setMensaje("El número de documento no puede ser negativo.");
      return;
    }

    // Validación: folio no puede ser negativo
    if (Number(HISCSEC) < 0) {
      setMensaje("El número del folio no puede ser negativo.");
      setTimeout(() => setMensaje(null), 5000);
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

  // Nuevo: consulta paciente y abre popup
  const consultarPaciente = async () => {
    setMensaje(null);
    if (!HISCKEY.trim() || HISCSEC === "") {
      setMensaje("Para consultar paciente completa el campo de Número de Documento y Número del Folio.");
      return;
    }

    // Validación: documento no puede ser negativo
    if (isDocNegative(HISCKEY)) {
      setMensaje("El número de documento no puede ser negativo.");
      return;
    }

    // Validación: folio no puede ser negativo
    if (Number(HISCSEC) < 0) {
      setMensaje("El número del folio no puede ser negativo.");
      return;
    }

    setLoadingPatient(true);
    try {
      const res = await fetch("/api/paciente", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          HISCKEY: HISCKEY.trim(),
          HISTipDoc: HISTipDoc,
          HISCSEC: Number(HISCSEC),
        }),
      });

      const data = await res.json();

      // <<-- LOG para depuración: inspecciona aquí toda la respuesta del endpoint
      console.log("DEBUG /api/paciente ->", {
        status: res.status,
        ok: res.ok,
        body: data,
        requested: { HISCKEY, HISTipDoc, HISCSEC },
      });

      if (res.ok && data.success) {
        // obtener tipo/documento esperado desde nombreObj (JOIN) o desde el folio
        const tipFromNombreObj = data.raw?.nombreObj?.tipodoc ?? data.raw?.nombreObj?.TIPODOC ?? null;
        const tipFromFolio = data.raw?.folio?.HISTipDoc ?? null;
        const expectedDocType = (tipFromNombreObj ?? tipFromFolio) ?? null;

        const expectedDocument =
          data.raw?.nombreObj?.documento ?? data.raw?.nombreObj?.DOCUMENTO ?? data.raw?.folio?.HISCKEY ?? data.patient?.document ?? null;

        // normalizar para comparar tipo
        const selected = String(HISTipDoc ?? "").trim().toUpperCase();
        const expectedTypeNorm = expectedDocType ? String(expectedDocType).trim().toUpperCase() : null;
        const docTypeMismatch = expectedTypeNorm ? expectedTypeNorm !== selected : false;

        // normalizar números de documento (quitar espacios, puntos, comas)
        const normalizeDoc = (s: any) => (s == null ? null : String(s).replace(/[.\s,]/g, "").trim());
        const inputDocNorm = normalizeDoc(HISCKEY);
        const expectedDocNorm = normalizeDoc(expectedDocument);
        const docNumberMismatch = expectedDocNorm ? expectedDocNorm !== inputDocNorm : false;

        const docMismatch = docTypeMismatch || docNumberMismatch;

        setPatientInfo({
          fullName: data.patient?.fullName ?? data.raw?.nombreObj?.NOMBRE_COMPLETO ?? null,
          document: data.patient?.document ?? null,
          folioDate: data.raw?.folio?.HISCFCON ?? data.patient?.folioDate ?? null,
          docMismatch,
          expectedDocType: expectedDocType ?? null,
          expectedDocument: expectedDocument ?? null,
        });

        // mensajes más específicos
        if (docTypeMismatch && docNumberMismatch) {
          setMensaje(
            `Advertencia: el tipo de documento (${HISTipDoc}) y el número ingresado (${HISCKEY}) no concuerdan con lo registrado (${expectedDocType}, ${expectedDocument}).`
          );
        } else if (docTypeMismatch) {
          setMensaje(`Advertencia: el tipo de documento seleccionado (${HISTipDoc}) no concuerda con el registrado (${expectedDocType}).`);
        } else if (docNumberMismatch) {
          setMensaje(`Advertencia: el número de documento ingresado (${HISCKEY}) no concuerda with el registrado (${expectedDocument}).`);
        } else {
          setMensaje(null);
        }

        setShowPopup(true);
      } else {
        setMensaje(data.message || "No se encontró información del paciente.");
      }
    } catch (err) {
      setMensaje("Error de conexión al obtener paciente.");
    } finally {
      setLoadingPatient(false);
    }
  };

  function formatIsoToPlain(iso?: string | null) {
    if (!iso) return null;
    try {
      return new Date(iso).toISOString().split(".")[0].replace("T", " ");
    } catch {
      return String(iso).replace("T", " ").replace("Z", "");
    }
  }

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
              Ingresa los datos del folio. Consulta la información del paciente antes de cerrar.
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
                background: success ? "#dcfce7" : "#fef3c7",
                color: success ? "#064e3b" : "#92400e",
                border: success ? "1px solid #bbf7d0" : "1px solid #fcd34d",
              }}
            >
              {mensaje}
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 120px", gap: 12 }}>
            <label style={{ display: "flex", flexDirection: "column", fontSize: 13, color: "#374151" }}>
              Número del documento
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
              Número del folio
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
            Tipo de documento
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
            Nota: Se realizará primero una verificación del estado del folio antes de ejecutar el UPDATE.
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
              <h2 style={{ margin: 0, fontSize: 18, color: "#0f172a" }}>Información del paciente</h2>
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
                <strong>Nombre:</strong>{" "}
                {patientInfo?.fullName ?? <span style={{ color: "#9ca3af" }}>No disponible</span>}
              </div>

              <div style={{ fontSize: 14, color: "#374151" }}>
                <strong>Documento registrado:</strong>{" "}
                {patientInfo?.document ?? <span style={{ color: "#9ca3af" }}>No disponible</span>}
              </div>
              
              <div style={{ fontSize: 14, color: "#374151" }}>
                <strong>Fecha de admisión:</strong>{" "}
                {patientInfo?.folioDate ? formatIsoToPlain(patientInfo.folioDate) : <span style={{ color: "#9ca3af" }}>No disponible</span>}
              </div>

              {patientInfo?.docMismatch && (
                <div style={{ padding: 10, borderRadius: 8, background: "#fff7ed", color: "#92400e", border: "1px solid #ffd8a8", fontSize: 13 }}>
                  ⚠️ Alerta: el tipo del documento o número del documento ingresado no concuerda con el registrado ({patientInfo.expectedDocType ?? "—"}, {patientInfo.expectedDocument ?? "—"}).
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
                    // Si el usuario confirma es el paciente correcto, simplemente cerramos popup.
                    setShowPopup(false);
                  }}
                  disabled={patientInfo?.docMismatch}
                  style={{
                    padding: "8px 12px",
                    background: patientInfo?.docMismatch ? "#f3f4f6" : "#10b981",
                    color: patientInfo?.docMismatch ? "#9ca3af" : "#fff",
                    border: "none",
                    borderRadius: 8,
                    cursor: patientInfo?.docMismatch ? "not-allowed" : "pointer",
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