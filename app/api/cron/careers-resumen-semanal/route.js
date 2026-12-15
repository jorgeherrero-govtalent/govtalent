import { NextResponse } from 'next/server';
import { conRegistro } from '@/lib/syncLog';
import { enviarResumenSemanal } from '@/lib/careers/avisos';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** Cron de AP Careers (resumen-semanal). Ver lib/careers/avisos.js. */
export const GET = conRegistro('/api/cron/careers-resumen-semanal', handler);

async function handler(request) {
  const sp = new URL(request.url).searchParams;
  const isCron = request.headers.get('authorization') === `Bearer ${process.env.CRON_SECRET}`;
  const isManual = !!process.env.DEBUG_KEY && sp.get('key') === process.env.DEBUG_KEY;
  if (!isCron && !isManual) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    const resultado = await enviarResumenSemanal();
    const tipos = Object.values(resultado).filter((r) => typeof r === 'object');
    const sumar = (campo) => tipos.reduce((n, r) => n + (r[campo] || 0), 0);
    return NextResponse.json({ ok: true, n_leidos: sumar('destinatarios'), n_escritos: sumar('enviados'), resultado });
  } catch (e) {
    console.error('[careers] cron resumen-semanal', e);
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}
