import { NextResponse } from "next/server";
import { buscarFolioDB, buscarNombrePacientePorFolio } from "../../../lib/data";
import { getSQLPool } from "../../../lib/data";
import sql from "mssql";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    let { HISCKEY, HISTipDoc, HISCSEC } = body ?? {};

    // Normalizar/validar entrada
    const rawHISCKEY = String(HISCKEY ?? "");
    const rawHISTipDoc = String(HISTipDoc ?? "");
    const rawHISCSEC = HISCSEC;

    const hisckeyNorm = rawHISCKEY.replace(/\u00A0/g, " ").trim(); // quita NBSP
    const hisckeyDigits = hisckeyNorm.replace(/[.\s,]/g, ""); // opcional: quitar puntos/espacios
    const tipdocNorm = rawHISTipDoc.trim().toUpperCase();
    const iscsecNum = Number(rawHISCSEC);

    console.log("DEBUG /api/paciente received:", { rawHISCKEY, hisckeyNorm, hisckeyDigits, rawHISTipDoc, tipdocNorm, rawHISCSEC, iscsecNum });

    if (!hisckeyDigits || !tipdocNorm || Number.isNaN(iscsecNum)) {
      return NextResponse.json({ success: false, message: "Parámetros inválidos (documento/tipo/folio)." }, { status: 400 });
    }

    // Intentar obtener folio sin forzar el tipo de documento (así encontramos el tipo real almacenado)
    let folios = null;
    try {
      // llamamos sin pasar HISTipDoc para obtener cualquier fila que coincida por clave + sec
      folios = await buscarFolioDB(hisckeyDigits, null, 0, iscsecNum);
      console.log("DEBUG buscarFolioDB ->", folios);
    } catch (err) {
      console.warn("buscarFolioDB falló:", err);
    }

    // Si encontramos folio, tomamos el tipo/documento desde ahí
    const folio = Array.isArray(folios) && folios.length > 0 ? folios[0] : null;
    const tipFromFolio = folio?.HISTipDoc ?? null;
    const docFromFolio = folio?.HISCKEY ?? null;

    // luego llamamos buscarNombrePacientePorFolio usando los valores reales si es necesario
    let nombreObj = null;
    try {
      // si tipFromFolio existe, úsa-lo; si no, usa tipdocNorm (entrada)
      const tipToUse = tipFromFolio ?? tipdocNorm;
      nombreObj = await buscarNombrePacientePorFolio(hisckeyDigits, tipToUse, iscsecNum);
      console.log("DEBUG buscarNombrePacientePorFolio ->", nombreObj);
    } catch (err) {
      console.warn("buscarNombrePacientePorFolio falló:", err);
    }

    // construir respuesta (priorizar nombreObj > folio)
    const fullName = nombreObj?.nombre ?? folio?.MPNOMC ?? null;
    const documento = nombreObj?.documento ?? docFromFolio ?? null;
    const fecha = nombreObj?.fecha ?? folio?.HISCFCON ?? null;
    const tipoDocumentoReal = nombreObj?.tipodoc ?? tipFromFolio ?? null;

    return NextResponse.json(
      {
        success: true,
        patient: {
          fullName,
          document: documento,
          folioDate: fecha,
          tipoDocumentoReal,
        },
        raw: { folio, nombreObj },
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error("Error /api/paciente:", err);
    return NextResponse.json({ success: false, message: err?.message || "Error interno." }, { status: 500 });
  }
}