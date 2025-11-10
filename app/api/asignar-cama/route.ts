import { NextResponse } from "next/server";
import { asignarCamaPaciente, isCamaDisponible } from "../../../lib/data";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { documento, tipoDoc, ingreso, cama, pabellon, dx } = body ?? {};

    if (!documento || !tipoDoc || ingreso == null || !cama || !pabellon) {
      return NextResponse.json({ success: false, message: "Faltan parámetros obligatorios." }, { status: 400 });
    }

    if (Number(ingreso) < 0) {
      return NextResponse.json({ success: false, message: "El número de ingreso no puede ser negativo." }, { status: 400 });
    }

    // validar pabellón (numérico y no negativo)
    const pabellonNum = Number(pabellon);
    if (Number.isNaN(pabellonNum) || pabellonNum < 0) {
      return NextResponse.json({ success: false, message: "El pabellón debe ser un número válido y no puede ser negativo." }, { status: 400 });
    }

    // validar documento: si es numérico, no puede ser negativo
    const docDigits = String(documento ?? "").replace(/[.\s,]/g, "");
    if (/^-?\d+$/.test(docDigits) && Number(docDigits) < 0) {
      return NextResponse.json({ success: false, message: "El número de documento no puede ser negativo." }, { status: 400 });
    }

    // Verificación previa: comprobar disponibilidad de la cama
    const disponible = await isCamaDisponible(String(cama).trim());
    if (!disponible) {
      return NextResponse.json({ success: false, message: `Cama ${cama} no disponible.` }, { status: 409 });
    }

    await asignarCamaPaciente({
      documento: String(documento).replace(/[.\s,]/g, ""),
      tipoDoc: String(tipoDoc).trim().toUpperCase(),
      ingreso: Number(ingreso),
      cama: String(cama).trim(),
      pabellon: String(pabellon).trim(),
      dx: dx ? String(dx).trim() : null,
    });

    return NextResponse.json({ success: true, message: "Cama asignada correctamente." }, { status: 200 });
  } catch (err: any) {
    console.error("/api/asignar-cama error:", err);
    const msg = String(err?.message ?? "Error interno.");
    // Si la función lanzó que la cama no estaba disponible, devolver 409
    if (msg.toLowerCase().includes("no disponible")) {
      return NextResponse.json({ success: false, message: msg }, { status: 409 });
    }
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}