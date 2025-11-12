import { NextResponse } from "next/server";
import { getSQLPool } from "../../../../lib/data";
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

function whereExprFor(colName: string) {
  return `REPLACE(REPLACE(REPLACE(ISNULL(CONVERT(VARCHAR(200), ${safeQuoted(colName)}),''),'.',''),' ',''),',','') = @DOC`;
}

async function detectFirst(pool: sql.ConnectionPool, table: string, candidates: string[]) {
  for (const c of candidates) {
    if (await columnExists(pool, table, c)) return c;
  }
  return null;
}

function findTipoInRow(row: Record<string, any> | null) {
  if (!row) return null;
  for (const k of Object.keys(row)) {
    const up = k.toUpperCase();
    if (up.includes("TDOC") || up.includes("UDOC") || up.includes("TIPO") || up === "TD" || up === "T_DOC") {
      const v = row[k];
      if (v != null && String(v).trim() !== "") return v;
    }
  }
  return null;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { documento } = body ?? {};
    if (!documento) return NextResponse.json({ success: false, message: "Falta documento." }, { status: 400 });

    const doc = normalizeDoc(documento);
    const pool = await getSQLPool();

    const diagnostics: any = { usedColumns: {}, sourcesFound: [] };
    const ingresos: any[] = [];
    const capbas: any[] = [];
    let maepRow: any = null; // kept for compatibility if needed later

    // candidate lists — sólo INGRESOS y CAPBAS
    const docCandidatesIngresos = ["MPCEDU", "MPCED", "MPCEDULA", "MPCEDUL"];
    const docCandidatesCapbas = ["MPCEDU", "MPCED", "MPCEDULA", "MP_CEDU"];

    const tipoCandidates = ["TFTDOC", "MPUDOC", "MPTDOC", "TDOC", "TIPODOC", "T_DOC", "MP_TDOC"];

    // INGRESOS (solo consulta sin ORDER BY por columnas desconocidas)
    try {
      const ingCol = await detectFirst(pool, "INGRESOS", docCandidatesIngresos);
      const ingTipoCol = ingCol ? await detectFirst(pool, "INGRESOS", tipoCandidates) : null;
      diagnostics.usedColumns.INGRESOS = { doc: ingCol ?? null, tipo: ingTipoCol ?? null };

      if (ingCol) {
        const q = `SELECT TOP 50 * FROM INGRESOS WHERE ${whereExprFor(ingCol)}`;
        const r = await pool.request().input("DOC", sql.VarChar(200), doc).query(q);
        (r.recordset ?? []).forEach((row: any) => ingresos.push(row));
        if (ingresos.length) diagnostics.sourcesFound.push("INGRESOS");
      }
    } catch (e: any) {
      console.warn("/api/rehabilitar-defuncion/check INGRESOS probe error:", e?.message ?? e);
    }

    // CAPBAS
    try {
      const capCol = await detectFirst(pool, "CAPBAS", docCandidatesCapbas);
      const capTipoCol = capCol ? await detectFirst(pool, "CAPBAS", tipoCandidates) : null;
      diagnostics.usedColumns.CAPBAS = { doc: capCol ?? null, tipo: capTipoCol ?? null };

      if (capCol) {
        const q = `SELECT TOP 20 * FROM CAPBAS WHERE ${whereExprFor(capCol)}`;
        const r = await pool.request().input("DOC", sql.VarChar(200), doc).query(q);
        (r.recordset ?? []).forEach((row: any) => capbas.push(row));
        if (capbas.length) diagnostics.sourcesFound.push("CAPBAS");
      }
    } catch (e: any) {
      console.warn("/api/rehabilitar-defuncion/check CAPBAS probe error:", e?.message ?? e);
    }

    // construir document y tipo principalmente desde CAPBAS -> INGRESOS
    const docFromCap = capbas[0] && diagnostics.usedColumns.CAPBAS?.doc ? capbas[0][diagnostics.usedColumns.CAPBAS.doc] : null;
    const docFromIng = ingresos[0] && diagnostics.usedColumns.INGRESOS?.doc ? ingresos[0][diagnostics.usedColumns.INGRESOS.doc] : null;
    const documentValue = docFromCap ?? docFromIng ?? doc;

    const tipoFromCap = capbas[0] && diagnostics.usedColumns.CAPBAS?.tipo ? capbas[0][diagnostics.usedColumns.CAPBAS.tipo] : null;
    const tipoFromIng = ingresos[0] && diagnostics.usedColumns.INGRESOS?.tipo ? ingresos[0][diagnostics.usedColumns.INGRESOS.tipo] : null;
    const tipoDetectedFromCapRow = findTipoInRow(capbas[0] ?? null);
    const tipoDetectedFromIngRow = findTipoInRow(ingresos[0] ?? null);

    const tipoDocumentoRaw = tipoFromCap ?? tipoFromIng ?? tipoDetectedFromCapRow ?? tipoDetectedFromIngRow ?? null;
    const tipoDocumento = tipoDocumentoRaw != null ? String(tipoDocumentoRaw).trim() : null;

    // determinar estado: INGRESOS.INGESTSLD == 2 o CAPBAS.MPFchDef presente y no placeholder
    let isFallecido = false;
    try {
      if (ingresos.some((i) => Number(i?.INGESTSLD) === 2)) isFallecido = true;
      if (!isFallecido && capbas.length) {
        const hasDefDate = capbas.some((c) => {
          const d = c?.MPFchDef;
          if (!d) return false;
          const s = new Date(d).toISOString().slice(0,10);
          return !s.startsWith("1753");
        });
        if (hasDefDate) isFallecido = true;
      }
    } catch (e) {
      console.warn("status calc error:", e);
    }

    const status = isFallecido ? "Fallecido" : "Vivo";

    const patient = {
      fullName: (capbas[0]?.MPNOMC ?? ingresos[0]?.MPNOMC ?? null)?.toString().trim() ?? null,
      document: documentValue ?? doc,
      tipoDocumento: tipoDocumento ?? null,
      isFallecido,
      status
    };

    return NextResponse.json({
      success: true,
      patient,
      ingresos,
      capbas,
      diagnostics
    }, { status: 200 });
  } catch (err: any) {
    console.error("/api/rehabilitar-defuncion/check error:", err);
    return NextResponse.json({ success: false, message: err?.message ?? "Error interno." }, { status: 500 });
  }
}