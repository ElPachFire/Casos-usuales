import { NextResponse } from "next/server";
import { getSQLPool, getIngresosByDocumento, updateIngresosDesactivarConsecutivo, getTmpfacByDocumento, updateTmpfacDesactivarTmCtv } from "../../../lib/data";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const { action = "get", documento, ingresoConsec } = body;
  if (!documento) return NextResponse.json({ ok: false, error: "documento requerido" }, { status: 400 });

  const pool = await getSQLPool();
  try {
    if (action === "get") {
      const ingresos = await getIngresosByDocumento(pool, documento);
      const tmpfac = await getTmpfacByDocumento(pool, documento);
      return NextResponse.json({ ok: true, ingresos, tmpfac });
    }

    if (action === "disable") {
      if (typeof ingresoConsec === "undefined" || ingresoConsec === null) {
        return NextResponse.json({ ok: false, error: "ingresoConsec requerido para desactivar" }, { status: 400 });
      }
      const updIng = await updateIngresosDesactivarConsecutivo(pool, documento, ingresoConsec);
      const updTmp = await updateTmpfacDesactivarTmCtv(pool, documento, ingresoConsec);
      return NextResponse.json({ ok: true, updated: { ingresos: updIng, tmpfac: updTmp } });
    }

    return NextResponse.json({ ok: false, error: "action inválida" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: String(err.message || err) }, { status: 500 });
  }
}