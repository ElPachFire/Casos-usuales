import { NextResponse } from "next/server";
import { sacarPacienteDeCama } from "../../../lib/data";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { documento, tipoDoc, cama } = body ?? {};

    if (!documento && !cama) {
      return NextResponse.json({ success: false, message: "Se requiere documento o número de cama." }, { status: 400 });
    }

    // validar documento numérico negativo
    if (documento) {
      const docDigits = String(documento ?? "").replace(/[.\s,]/g, "");
      if (/^-?\d+$/.test(docDigits) && Number(docDigits) < 0) {
        return NextResponse.json({ success: false, message: "El número de documento no puede ser negativo." }, { status: 400 });
      }
    }

    const result = await sacarPacienteDeCama({
      documento: documento ? String(documento).replace(/[.\s,]/g, "") : undefined,
      tipoDoc: tipoDoc ? String(tipoDoc).trim().toUpperCase() : undefined, // <-- pasa tipoDoc
      cama: cama ? String(cama).trim() : undefined,
      usuario: "SISTEMAS",
    });

    return NextResponse.json({ ...result, success: true }, { status: 200 });
  } catch (err: any) {
    console.error("/api/sacar-cama error:", err);
    const msg = String(err?.message ?? "Error interno.");
    // conflicto tipo/número
    if (msg.toLowerCase().includes("tipo") || msg.toLowerCase().includes("no coincide")) {
      return NextResponse.json({ success: false, message: msg }, { status: 409 });
    }
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}