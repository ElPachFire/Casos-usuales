import { NextResponse } from "next/server";
import { getSQLPool } from "../../../lib/data";
import sql from "mssql";

function normalizeDoc(s?: string | null) {
  return (s ?? "").toString().replace(/[^\dA-Za-z]/g, "").trim();
}
function safeQuoted(name: string) {
  return `[${String(name).replace(/]/g, "]]")}]`;
}
async function columnExists(pool: sql.ConnectionPool, table: string, column: string) {
  const req = pool.request();
  req.input("table", sql.NVarChar(128), table);
  req.input("col", sql.NVarChar(128), column);
  const q = `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = @table AND COLUMN_NAME = @col`;
  const r = await req.query(q);
  return (r.recordset ?? []).length > 0;
}
async function detectFirst(pool: sql.ConnectionPool, table: string, candidates: string[]) {
  for (const c of candidates) if (await columnExists(pool, table, c)) return c;
  return null;
}
function whereExprFor(colName: string) {
  return `REPLACE(REPLACE(REPLACE(ISNULL(CONVERT(VARCHAR(200), ${safeQuoted(colName)}),''),'.',''),' ',''),',','') = @DOC`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { documento, usuario = "SISTEMAS" } = body ?? {};
    if (!documento) return NextResponse.json({ success: false, message: "Falta documento." }, { status: 400 });

    const doc = normalizeDoc(documento);
    const pool = await getSQLPool();
    const tx = pool.transaction();
    await tx.begin();
    const req = tx.request();
    req.input("DOC", sql.VarChar(200), doc);
    req.input("USUARIO", sql.VarChar, usuario);

    const diagnostics: any = { updated: [], attempted: [] };

    // detectar columnas de documento y columnas objetivo
    const docCandidatesIngresos = ["MPCEDU","MPCED","MPCEDULA","MPCEDUL"];
    const docCandidatesCapbas = ["MPCEDU","MPCED","MPCEDULA","MP_CEDU"];

    const ingDocCol = await detectFirst(pool, "INGRESOS", docCandidatesIngresos);
    const capDocCol = await detectFirst(pool, "CAPBAS", docCandidatesCapbas);

    // INGRESOS: cambiar estado de salida (ej. IngEstSld / INGESTSLD) de 2 -> 0 y limpiar fecha/causa si existen
    const ingStatusCol = await detectFirst(pool, "INGRESOS", ["IngEstSld", "INGESTSLD", "IngEstSld"]);
    const ingFchCol = await detectFirst(pool, "INGRESOS", ["IngFchM", "INGFCHM", "IngFchM"]);
    const ingCauCol = await detectFirst(pool, "INGRESOS", ["IngCauM", "INGCAUM", "IngCauM"]);

    try {
      if (ingStatusCol && ingDocCol) {
        const setParts: string[] = [];
        setParts.push(`${safeQuoted(ingStatusCol)} = 0`);
        if (ingFchCol) setParts.push(`${safeQuoted(ingFchCol)} = '1753-01-01 00:00:00.000'`);
        if (ingCauCol) setParts.push(`${safeQuoted(ingCauCol)} = ''`);
        const q = `UPDATE INGRESOS SET ${setParts.join(", ")} WHERE ${whereExprFor(ingDocCol)} AND (${safeQuoted(ingStatusCol)} = 2)`;
        await req.query(q);
        diagnostics.updated.push({ table: "INGRESOS", query: q });
      } else {
        diagnostics.attempted.push({ table: "INGRESOS", reason: "columnas no detectadas", ingStatusCol, ingDocCol });
      }
    } catch (e: any) {
      diagnostics.attempted.push({ table: "INGRESOS", error: e?.message ?? e });
      throw e;
    }

    // CAPBAS: limpiar fecha de defunción y marcar paciente vivo (MPEstPac/MPViveS)
    const capFchDef = await detectFirst(pool, "CAPBAS", ["MPFchDef","MPFCHDEF","MPFCHDEF"]);
    const capEstCol = await detectFirst(pool, "CAPBAS", ["MPEstPac","MPESTPAC","MPEstC","MPViveS"]);

    try {
      if (capDocCol) {
        const setParts: string[] = [];
        if (capFchDef) setParts.push(`${safeQuoted(capFchDef)} = '1753-01-01 00:00:00.000'`);
        // preferir MPEstPac si existe; si no, intentar MPViveS
        if (await columnExists(pool, "CAPBAS", "MPEstPac")) {
          setParts.push(`${safeQuoted("MPEstPac")} = 'S'`); // 'S' = vivo según tu convención
        } else if (await columnExists(pool, "CAPBAS", "MPViveS")) {
          setParts.push(`${safeQuoted("MPViveS")} = 1`);
        } else if (capEstCol) {
          // fallback a cualquier columna detectada
          setParts.push(`${safeQuoted(capEstCol)} = 'S'`);
        }

        if (setParts.length) {
          const q = `UPDATE CAPBAS SET ${setParts.join(", ")} WHERE ${whereExprFor(capDocCol)}`;
          await req.query(q);
          diagnostics.updated.push({ table: "CAPBAS", query: q });
        } else {
          diagnostics.attempted.push({ table: "CAPBAS", reason: "no se detectó columna de estado", capFchDef, capEstCol });
        }
      } else {
        diagnostics.attempted.push({ table: "CAPBAS", reason: "no se detectó columna documento" });
      }
    } catch (e: any) {
      diagnostics.attempted.push({ table: "CAPBAS", error: e?.message ?? e });
      throw e;
    }

    await tx.commit();
    return NextResponse.json({ success: true, message: "Rehabilitación aplicada (si se detectaron columnas).", diagnostics }, { status: 200 });
  } catch (err: any) {
    try { /* intentar rollback si hay tx abierta */ } catch {}
    console.error("/api/rehabilitar-defuncion POST error:", err);
    return NextResponse.json({ success: false, message: err?.message ?? "Error interno." }, { status: 500 });
  }
}