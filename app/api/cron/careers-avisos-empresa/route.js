import { NextResponse } from 'next/server';
import { conRegistro } from '@/lib/syncLog';
import { enviarAvisosEmpresas } from '@/lib/careers/avisos';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** Cron de AP Careers (avisos-empresa). Ver lib/careers/avisos.js. */
export const GET = conRegistro('/api/cron/careers-avisos-empresa', handler);

async function handler(request) {
  const sp = new URL(request.url).searchParams;
  const isCron = request.headers.get('authorization') === `Bearer ${process.env.CRON_SECRET}`;
  const isManual = !!process.env.DEBUG_KEY && sp.get('key') === process.env.DEBUG_KEY;
  if (!isCron && !isManual) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    const resultado = await enviarAvisosEmpresas();
    return NextResponse.json({ ok: true, n_leidos: resultado.candidatos, n_escritos: resultado.empresas, resultado });
  } catch (e) {
    console.error('[careers] cron avisos-empresa', e);
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}
