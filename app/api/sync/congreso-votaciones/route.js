// =====================================================================
// SYNC — Votaciones del Pleno del Congreso
// app/api/sync/congreso-votaciones/route.js
//
// Cada ejecución pide la página de votaciones, que trae la lista de días,
// y carga los que falten. Un día se vuelve a mirar durante tres días por
// si se publica algo más tarde, y después se da por completo.
//
// LA PRIMERA CARGA NO CABE EN UNA EJECUCIÓN. La XV tiene 147 días y
// 2.210 ficheros, a uno por segundo. Se corta al llegar al presupuesto y
// la siguiente sigue donde se quedó: lo guardado no se vuelve a pedir.
// Empieza por lo más reciente.
//
// Uso:
//   ?key=<DEBUG_KEY>                    lo que haría el cron
//   ?key=<DEBUG_KEY>&dia=2025-10-08     rehace ese día entero
//   ?key=<DEBUG_KEY>&leg=XV             otra legislatura
//   ?key=<DEBUG_KEY>&dry=1              lee sin escribir
// =====================================================================

import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { conRegistro } from '@/lib/syncLog';
import { crearWeb } from '@/lib/ccaa/web';
import { congresoEnPausa, AVISO_BLOQUEO, LEGISLATURA, claveExpediente } from '@/lib/legislatura';
import { urlDia, diasDe, votacionesDe, clasificar, prospera, leerDetalle, urlFichero } from '@/lib/congresoVotaciones';

export const dynamic = 'force-dynamic';
export const maxDuration = 800;

const PRESUPUESTO_MS = 690_000;
const DIAS_EN_REVISION = 3;

function admin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (url, options = {}) => fetch(url, { ...options, cache: 'no-store' }) },
  });
}

export const GET = conRegistro('/api/sync/congreso-votaciones', handler);

async function handler(request) {
  const t0 = Date.now();
  const sp = new URL(request.url).searchParams;

  const isCron = request.headers.get('authorization') === `Bearer ${process.env.CRON_SECRET}`;
  const isManual = !!process.env.DEBUG_KEY && sp.get('key') === process.env.DEBUG_KEY;
  if (!isCron && !isManual) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  if (congresoEnPausa(request)) return NextResponse.json({ ok: true, pausado: AVISO_BLOQUEO });

  const leg = /^[IVXLC]+$/.test(sp.get('leg') || '') ? sp.get('leg') : LEGISLATURA.romana;
  const soloDia = /^\d{4}-\d{2}-\d{2}$/.test(sp.get('dia') || '') ? sp.get('dia') : null;
  const dry = sp.get('dry') === '1';
  const supabase = admin();
  const web = crearWeb();
  const hayTiempo = () => Date.now() - t0 < PRESUPUESTO_MS;
  const informe = { ok: true, legislatura: leg, dias: 0, leidos: 0, escritos: 0, sin_nombres: 0, pendientes: 0, avisos: [] };

  try {
    const dias = diasDe(await web.texto(urlDia(leg)));
    if (!dias) throw new Error('La página de votaciones no trae la lista de días: puede haber cambiado');

    const { data: hechos, error: errorDias } = await supabase.from('es_vote_days').select('fecha, completo').eq('legislature_code', leg);
    if (errorDias) throw new Error(`No se pudieron leer los días cargados: ${errorDias.message}`);
    const completos = new Set((hechos || []).filter((d) => d.completo).map((d) => d.fecha));
    const porHacer = soloDia ? dias.filter((d) => d === soloDia) : dias.filter((d) => !completos.has(d)).reverse();
    if (soloDia && porHacer.length === 0) throw new Error(`No hay votaciones el ${soloDia}`);

    const corte = new Date(Date.now() - DIAS_EN_REVISION * 86_400_000).toISOString().slice(0, 10);

    for (const [i, dia] of porHacer.entries()) {
      if (!hayTiempo()) {
        informe.pendientes = porHacer.length - i;
        break;
      }
      const todas = votacionesDe(await web.texto(urlDia(leg, dia)));
      // Las elecciones de cargos no traen síes ni noes: no son votaciones
      // de un texto y no se guardan.
      const lista = todas.filter((v) => v.si != null && v.no != null);
      if (todas.length === 0) throw new Error(`El día ${dia} no trae ninguna votación: puede haber cambiado la página`);
      informe.dias += 1;

      const { data: ya, error: errorYa } = await supabase.from('es_votes').select('sesion, numero, nominal').eq('legislature_code', leg).eq('fecha', dia);
      if (errorYa) throw new Error(`No se pudo leer lo guardado de ${dia}: ${errorYa.message}`);
      const guardadas = new Map((ya || []).map((v) => [`${v.sesion}/${v.numero}`, v]));

      let entero = true;
      for (const v of lista) {
        if (!v.sesion || !v.numero) {
          informe.avisos.push(`${dia}: una votación sin número`);
          continue;
        }
        const previa = guardadas.get(`${v.sesion}/${v.numero}`);
        if (previa && !soloDia && (previa.nominal || !v.json)) continue;
        if (!hayTiempo()) {
          entero = false;
          break;
        }

        let detalle = null;
        if (v.json) {
          try {
            detalle = leerDetalle(JSON.parse((await web.texto(urlFichero(v.json))).replace(/^\uFEFF/, '')));
          } catch (e) {
            // Un fichero que falla no para el resto: el día queda abierto y
            // se reintenta en la siguiente ejecución.
            entero = false;
            informe.avisos.push(`${dia}, votación ${v.numero}: ${e.message}`.slice(0, 200));
            continue;
          }
        }
        informe.leidos += 1;

        const tipo = clasificar(v);
        const si = detalle?.si ?? v.si;
        const no = detalle?.no ?? v.no;
        const nominal = !!detalle?.miembros.length;
        if (!nominal) informe.sin_nombres += 1;
        const fila = {
          legislature_code: leg, sesion: v.sesion, numero: v.numero, orden: v.orden, fecha: dia,
          // Las leyes se guardan con /0000 (es_initiatives); lo demás, sin él.
          num_expediente: v.exp ? claveExpediente(/^12/.test(v.exp) ? `${v.exp}/0000` : v.exp, leg) : null,
          seccion: v.seccion, asunto: v.asunto, subgrupo: v.subgrupo, detalle: v.detalle, tipo,
          si, no, abstenciones: detalle?.abstenciones ?? v.abstenciones, no_votan: detalle?.no_votan ?? null,
          prospera: prospera({ ...v, tipo, si, no }), nominal,
          grupos: nominal ? detalle.grupos : null, sueltos: nominal ? detalle.sueltos : null,
          miembros: nominal ? detalle.miembros : [],
          pdf_url: v.pdf ? urlFichero(v.pdf) : null,
        };
        if (!dry) {
          const { error } = await supabase.rpc('es_votes_guardar', { p: fila });
          if (error) throw new Error(`No se pudo guardar la votación ${v.numero} del ${dia}: ${error.message}`);
          informe.escritos += 1;
        }
      }

      if (!dry) {
        const { error } = await supabase.from('es_vote_days').upsert(
          { legislature_code: leg, fecha: dia, votaciones: lista.length, completo: entero && dia < corte, revisado_at: new Date().toISOString() },
          { onConflict: 'legislature_code,fecha' }
        );
        if (error) throw new Error(`No se pudo apuntar el día ${dia}: ${error.message}`);
      }
      if (!entero && !hayTiempo()) {
        informe.pendientes = porHacer.length - i;
        break;
      }
    }

    if (!dry) {
      const { data, error } = await supabase.rpc('es_votes_cerrar');
      if (error) throw new Error(`No se pudieron enlazar las votaciones: ${error.message}`);
      Object.assign(informe, data);
    }
  } catch (e) {
    return NextResponse.json({ ...informe, ok: false, error: e.message, segundos: Math.round((Date.now() - t0) / 1000) }, { status: 500 });
  }
  informe.avisos = informe.avisos.slice(0, 10);
  return NextResponse.json({ ...informe, segundos: Math.round((Date.now() - t0) / 1000) });
}
