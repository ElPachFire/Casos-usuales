import { buscarIngresosPorDocumentoExact, buscarHcPorDocumentoExact, buscarMaepacPorDocumentoExact, buscarMaepacPorContratoExact, applyCambioContratos, norm } from "../../../lib/data";
import { NextResponse } from "next/server";

type ReqBody = {
  mpcedu?: string;
  ingYear?: number;
  ingMonth?: number;
  ingDay?: number;
  hcYear?: number;
  hiscsecFrom?: number;
  hiscsecTo?: number;
  hcUpdateFrom?: number;
  hcUpdateTo?: number;
  action?: "apply" | "preview";
  oldFHCCodCto?: any;
  newFHCCodCto?: any;
  contractCode?: string;
  // campos para actualizar IngNit / IngCsc
  ingUpdateMPCedu?: string;
  ingUpdateFilterNit?: string;
  ingUpdateNewNit?: string;
  ingUpdateIngCsc?: string;
  ingUpdateNewIngCsc?: string;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ReqBody;

    const rawMpcedu = String(body?.mpcedu ?? "").trim();
    const rawContract = String(body?.contractCode ?? body?.oldFHCCodCto ?? "").trim();
    if (!rawMpcedu && !rawContract) return NextResponse.json({ success: false, message: "mpcedu o contractCode requerido" }, { status: 400 });

    const action = body.action === "apply" ? "apply" : "preview";

    // Validación: si en APPLY se intenta cambiar MPCedu, exigir ingUpdateIngCsc (folio actual)
    if (action === "apply") {
      if (body.ingUpdateMPCedu && !body.ingUpdateIngCsc) {
        return NextResponse.json({ success: false, message: "Para cambiar MPCedu es obligatorio especificar ingUpdateIngCsc (folio actual)." }, { status: 400 });
      }
    }
    
    // normalizar/estandarizar los posibles nombres de rango hiscsec
    const hiscFrom = typeof body.hcUpdateFrom !== "undefined" ? body.hcUpdateFrom : (body.hiscsecFrom ?? undefined);
    const hiscTo = typeof body.hcUpdateTo !== "undefined" ? body.hcUpdateTo : (body.hiscsecTo ?? undefined);

    const ingresos: any[] = [];
    const hcRows: any[] = [];
    const maepacRows: any[] = [];
    const resolvedMpcEdus: string[] = [];

    // 1) si recibimos mpcedu(s) directos, úsalos
    if (rawMpcedu) {
      const list = rawMpcedu.includes(",") ? rawMpcedu.split(",").map(s => s.trim()).filter(Boolean) : [rawMpcedu];
      for (const m of list) {
        const mm = String(m).trim();
        if (mm) resolvedMpcEdus.push(mm);
        const maep = await buscarMaepacPorDocumentoExact(mm);
        if (maep && maep.length) maepacRows.push(...maep);
      }
    }

    // 2) si recibimos contractCode, resolver MPCedu(s) desde MAEPAC por MENNIT
    if (rawContract) {
      const maepByCto = await buscarMaepacPorContratoExact(rawContract);
      if (maepByCto && maepByCto.length) maepacRows.push(...maepByCto);
      for (const r of (maepByCto ?? [])) {
        const m = String(r.MPCedu ?? "").trim();
        if (m) resolvedMpcEdus.push(m);
      }
    }

    // deduplicar MPCedu
    const uniqueMpc = Array.from(new Set(resolvedMpcEdus));

    // 3) buscar ingresos/hc para cada MPCedu resuelto (usar hiscFrom/hiscTo estandarizados)
    for (const m of uniqueMpc) {
      const ing = await buscarIngresosPorDocumentoExact(m, body.ingYear, body.ingMonth, body.ingDay);
      const hc = await buscarHcPorDocumentoExact(m, body.hcYear, hiscFrom, hiscTo);
      ingresos.push(...(ing ?? []));
      hcRows.push(...(hc ?? []));
    }

    const diagnostics: any = { ingresosFound: ingresos.length, hcFound: hcRows.length, maepacFound: maepacRows.length, updates: [] };
    if (action === "preview") {
      return NextResponse.json({ success: true, action: "preview", ingresos, hcRows, maepac: maepacRows, diagnostics }, { status: 200 });
    }

    // apply -> ejecutar applyCambioContratos por cada MPCedu resuelto (uniqueMpc)
    for (const key of uniqueMpc) {
      try {
        const applyParams: any = {
          keyExact: key,
          hcUpdateFrom: hiscFrom,
          hcUpdateTo: hiscTo,
          oldFHCCodCto: body.oldFHCCodCto ?? body.contractCode,
          newFHCCodCto: body.newFHCCodCto,
          hcYear: body.hcYear
        };
        if (body.ingUpdateIngCsc) {
          applyParams.ingUpdateMPCedu = body.ingUpdateMPCedu;
          applyParams.ingUpdateFilterNit = body.ingUpdateFilterNit;
          applyParams.ingUpdateNewNit = body.ingUpdateNewNit;
          applyParams.ingUpdateIngCsc = body.ingUpdateIngCsc;
          applyParams.ingUpdateNewIngCsc = body.ingUpdateNewIngCsc;
        }
        const res = await applyCambioContratos(applyParams);
         diagnostics.updates.push({ key, ok: true, details: res.diagnostics ?? [] });
       } catch (e: any) {
         diagnostics.updates.push({ key, ok: false, error: e?.message ?? String(e) });
       }
     }

    // Resultado final (apply)
    return NextResponse.json({ success: true, action: "apply", ingresosSample: ingresos.slice(0,50), hcSample: hcRows.slice(0,50), maepacSample: maepacRows.slice(0,50), diagnostics }, { status: 200 });

  } catch (err: any) {
    console.error("cambio-contratos error:", err);
    return NextResponse.json({ success: false, message: err?.message ?? "Error interno" }, { status: 500 });
  }
}