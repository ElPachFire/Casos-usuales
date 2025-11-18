import { NextResponse } from 'next/server';
import { getSQLPool, buscarCitaPorNumero, buscarCtrlCitas, buscarHcPorClave, applyDesconfirmarCita } from '../../../lib/data';

export async function POST(request: Request) {
    const body = await request.json();
    const { action, citNum, hisckey, histipdoc, hiscsec, citpro } = body;
    const pool = await getSQLPool();

    if (action === 'preview') {
        const [citasResult, ctrlResult, hcResult] = await Promise.all([
            buscarCitaPorNumero(pool, citNum),
            buscarCtrlCitas(pool, citNum),
            buscarHcPorClave(pool, hisckey || '', histipdoc, hiscsec)
        ]);
        return NextResponse.json({
            ok: true,
            preview: {
                citas: citasResult.recordsets,
                ctrl: ctrlResult.recordset,
                hc: hcResult.recordsets
            }
        });
    } else if (action === 'apply') {
        const result = await applyDesconfirmarCita(pool, { citNum, hisckey, histipdoc, hiscsec, citpro });
        return NextResponse.json({ ok: true, applied: result });
    }

    return NextResponse.json({ ok: false, error: 'action must be preview or apply' }, { status: 400 });
}