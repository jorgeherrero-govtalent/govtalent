// Pasa la batería de búsquedas (lib/bateriaBusquedas.js) con la IA de verdad.
// Cada llamada hace una tanda; cuando la versión está completa, no hace nada.
// La versión cambia con las instrucciones, la lista y la semana.
import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { conRegistro } from '@/lib/syncLog';
import { SISTEMA } from '@/lib/contactos';
import { interpretarConDatos } from '@/lib/busquedaDirectorio';
import { BATERIA, valorar } from '@/lib/bateriaBusquedas';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;
export const GET = conRegistro('/api/cron/bateria-busquedas', handler);

const POR_TANDA = 24;

async function handler(request) {
  const sp = new URL(request.url).searchParams;
  const isCron = request.headers.get('authorization') === `Bearer ${process.env.CRON_SECRET}`;
  const isManual = !!process.env.DEBUG_KEY && sp.get('key') === process.env.DEBUG_KEY;
  if (!isCron && !isManual) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

  const semana = Math.floor((Date.now() / 86400000 + 3) / 7);
  const lista = BATERIA.map(([f, a, b, r]) => [f, a, b, Object.entries(r || {}).map(([k, v]) => `${k}${v}`)]);
  const version = crypto.createHash('sha256').update(`${semana}|${SISTEMA}|${JSON.stringify(lista)}`).digest('hex').slice(0, 12);
  const admin = createAdminClient();
  const { data: hechas, error } = await admin.from('busquedas_bateria').select('frase').eq('version', version);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const ya = new Set((hechas || []).map((h) => h.frase));
  const cola = BATERIA.filter(([f]) => !ya.has(f)).slice(0, POR_TANDA);
  if (!cola.length) return NextResponse.json({ ok: true, version, n_leidos: 0, n_escritos: 0 });

  const filas = [];
  const trabajador = async () => {
    for (let caso = cola.shift(); caso; caso = cola.shift()) {
      const [frase, minimo, maximo] = caso;
      const base = { version, frase, minimo, maximo: maximo ?? null };
      try {
        const { filtros } = await interpretarConDatos(admin, frase);
        const { data, error: e } = await admin.rpc('buscar_contactos', { p_filtros: filtros, p_desde: 0, p_cuantos: 2000 });
        if (e) throw new Error(e.message);
        const r = { total: Number(data?.total) || 0, filas: data?.filas || [] };
        filas.push({ ...base, filtros, total: r.total, ...valorar(caso, r) });
      } catch (e) {
        // Un corte de la IA no es un suspenso: se vuelve a probar en la siguiente.
        console.error('[bateria]', frase, e.message);
      }
    }
  };
  await Promise.all([1, 2, 3, 4].map(trabajador));
  if (filas.length) {
    const { error: e } = await admin.from('busquedas_bateria').upsert(filas, { onConflict: 'version,frase' });
    if (e) return NextResponse.json({ error: e.message }, { status: 500 });
  }
  const mal = filas.filter((f) => !f.bien).map((f) => `${f.frase}: ${f.total} (${f.detalle})`);
  return NextResponse.json({ ok: true, version, n_leidos: filas.length, n_escritos: filas.length, mal });
}
