import { NextResponse } from 'next/server';
import { enviarResumenSemanal } from '@/lib/careers/avisos';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** Cron de AP Careers (resumen-semanal). Ver lib/careers/avisos.js. */
export async function GET(request) {
  const sp = new URL(request.url).searchParams;
  const isCron = request.headers.get('authorization') === `Bearer ${process.env.CRON_SECRET}`;
  const isManual = !!process.env.DEBUG_KEY && sp.get('key') === process.env.DEBUG_KEY;
  if (!isCron && !isManual) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    const resultado = await enviarResumenSemanal();
    return NextResponse.json({ ok: true, resultado });
  } catch (e) {
    console.error('[careers] cron resumen-semanal', e);
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}
