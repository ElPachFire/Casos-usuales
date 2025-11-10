import { NextResponse } from "next/server";
import type { FolioCierreRequest, FolioCierreResponse } from "../../../lib/definitions";
import { buscarFolioDB, cerrarFolioDB } from "../../../lib/data";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as FolioCierreRequest;
    const { HISCKEY, HISTipDoc, HISCSEC } = body || {};

    // 🔹 Validación de parámetros
    if (!HISCKEY || !HISTipDoc || HISCSEC === undefined || HISCSEC === null) {
      return NextResponse.json(
        { success: false, message: "Parámetros inválidos." },
        { status: 400 }
      );
    }

    // Validar documento: si es numérico, no puede ser negativo
    const docDigits = String(HISCKEY ?? "").replace(/[.\s,]/g, "");
    if (/^-?\d+$/.test(docDigits) && Number(docDigits) < 0) {
      return NextResponse.json(
        { success: false, message: "El número de documento no puede ser negativo." },
        { status: 400 }
      );
    }

    // 🔹 Buscar folio existente
    const folio = await buscarFolioDB(HISCKEY, HISTipDoc, 0, HISCSEC);

    if (!folio || folio.length === 0) {
      const res: FolioCierreResponse = { success: false, message: "Folio no encontrado o ya cerrado." };
      return NextResponse.json(res, { status: 404 });
    }

    // 🔹 Cerrar folio
    const resultado = await cerrarFolioDB(HISCKEY, HISTipDoc, HISCSEC);

    if (!resultado.success) {
      const res: FolioCierreResponse = {
        success: false,
        message: resultado.message || "No se pudo cerrar el folio.",
      };
      return NextResponse.json(res, { status: 500 });
    }

    // 🔹 Éxito
    const res: FolioCierreResponse = {
      success: true,
      message: `✅ Folio ${HISCKEY} cerrado correctamente.`,
    };
    return NextResponse.json(res, { status: 200 });

  } catch (err: any) {
    console.error("❌ Error en /api/cerrar-folio:", err);
    return NextResponse.json(
      { success: false, message: err?.message || "Error interno del servidor." },
      { status: 500 }
    );
  }
}
