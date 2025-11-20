import { NextResponse } from "next/server";
import { getSQLPool, buscarCitasDesde, buscarCitasPorCedulaEnCITMED3, listarMaepro } from "../../../lib/data";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const { action = "list", dateFrom = "20240708", dateTo = "20240731", states = "R,C,I,N", cedula } = body;

  const pool = await getSQLPool();

  try {
    if (action === "list") {
      const rows = await buscarCitasDesde(pool, dateFrom, dateTo, states);
      return NextResponse.json({ ok: true, rows });
    }

    if (action === "detailsCed" && cedula) {
      const rows = await buscarCitasPorCedulaEnCITMED3(pool, cedula);
      return NextResponse.json({ ok: true, rows });
    }

    if (action === "pro") {
      const rows = await listarMaepro(pool);
      return NextResponse.json({ ok: true, rows });
    }

    return NextResponse.json({ ok: false, error: "action inválida" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: String(err.message || err) }, { status: 500 });
  }
}