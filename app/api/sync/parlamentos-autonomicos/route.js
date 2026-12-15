// =====================================================================
// SYNC — Parlamentos autonómicos, fase 1 (tramitación legislativa)
// app/api/sync/parlamentos-autonomicos/route.js
//
// Dos pasos en cada ejecución:
//
//   1. LECTURA. Cada lector (lib/ccaa/<parlamento>.js) devuelve los
//      expedientes legislativos con sus trámites y los boletines que hay
//      que leer. Se guardan en ccaa_expedientes, ccaa_tramites y
//      ccaa_boletines (estos, como 'pendiente'). Los expedientes ya
//      cerrados no se vuelven a pedir.
//
//   2. IA. Se leen con IA los boletines pendientes (los más recientes
//      primero), hasta ?ia= por ejecución, y lo que salga se guarda como
//      trámites con su página (lib/lectorBoletines.js). Es lo que da los
//      plazos de enmiendas y sus ampliaciones.
//
// Todo lo que se pide a los parlamentos va como GovTalentBot y respetando
// su robots.txt (lib/ccaa/web.js).
//
// Uso:
//   cron (CRON_SECRET)                          todo, con ia=4
//   cron ?p=madrid, cada hora en laborables      solo Madrid: descubre el BOAM
//                                               nuevo en cuanto sale (lib/ccaa/madrid.js)
//   ?key=<DEBUG_KEY>&dry=1                      lee y devuelve lo leído, sin guardar ni IA
//   ?key=<DEBUG_KEY>&dry=1&p=rioja              un parlamento
//   ?key=<DEBUG_KEY>&sinia=1                    guarda, sin IA
//   ?key=<DEBUG_KEY>&soloia=1&ia=10             solo la IA, hasta 10 boletines
//   ?key=<DEBUG_KEY>&boletin=<id>               relee con IA un boletín concreto
//   ?key=<DEBUG_KEY>&soloia=1&ia=0              solo clasifica sectores (lib/ccaa/sectores.js)
//   ?key=<DEBUG_KEY>&sectores=0                 sin clasificar sectores
//   ?key=<DEBUG_KEY>&vigilar=0                  sin lanzar la pasada urgente
//   ?key=<DEBUG_KEY>&plazos=todos[&dry=1]       reconstruye todos los plazos
//                                               (ccaa_plazos, entrega C)
//   ?key=<DEBUG_KEY>&dry=1&soloia=1&ia=0&recordatorios=1
//                                               qué recordatorios de plazo saldrían
//                                               hoy para lo que se sigue
//   ?key=<DEBUG_KEY>&dry=1&soloia=1&ia=0&seguimiento_desde=2026-10-01
//                                               simula el correo de seguimiento
//                                               con los trámites desde esa fecha
//
// AVISOS AL MOMENTO (entrega A, 30-10-2026). Si se guardan trámites nuevos
// de leyes que alguna alarma ya encontró, se lanza al terminar
// /api/alarmas/vigilar?urgente=ccaa y se espera su respuesta (como la
// agenda del Gobierno): las alarmas «Al momento» reciben el trámite ya,
// sin esperar a la pasada siguiente.
// =====================================================================

import { createClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';
import { conRegistro } from '@/lib/syncLog';
import { crearWeb, textoPlano } from '@/lib/ccaa/web';
import { mismoTitulo } from '@/lib/ccaa/comun';
import { FASE1, PARLAMENTOS, idExpediente, slugExpediente, tipoNorm, claveExpediente } from '@/lib/parlamentosAutonomicos';
import { leerBoletin, guardarActos, MAX_PDF_KB } from '@/lib/lectorBoletines';
import { textoDePdf } from '@/lib/textoPdf';
import { textoDeDocx, extractoTramitacion, trocearExtracto } from '@/lib/textoDocx';
import { urlsDocx } from '@/lib/ccaa/madrid';
import { eventosDeSeguimiento, eventosDiferidos, avisarSeguimientos, recordatoriosSeguimiento } from '@/lib/ccaa/eventos';
import { sincronizarPlazos, RECORDATORIOS_ACTIVOS } from '@/lib/ccaa/plazos';
import { fallosDe } from '@/lib/fallosParciales';
import { huellaTramite } from '@/lib/ccaa/huella';
import { clasificarSectores } from '@/lib/ccaa/sectores';
import { hayAlarmasDeLeyes } from '@/lib/ccaa/tramitesAlarmas';
import * as andalucia from '@/lib/ccaa/andalucia';
import * as aragon from '@/lib/ccaa/aragon';
import * as asturias from '@/lib/ccaa/asturias';
import * as cantabria from '@/lib/ccaa/cantabria';
import * as castillayleon from '@/lib/ccaa/castillayleon';
import * as rioja from '@/lib/ccaa/rioja';
import * as valencia from '@/lib/ccaa/valencia';
import * as madrid from '@/lib/ccaa/madrid';
import * as cataluna from '@/lib/ccaa/cataluna';

export const dynamic = 'force-dynamic';
// 300 s de lectura e IA y hasta 240 s más esperando a la pasada urgente
// de las alarmas. Vercel Pro permite hasta 800 s.
export const maxDuration = 600;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://govtalent.app';
const ESPERA_VIGILAR_MS = 240000;

const LECTORES = { andalucia, aragon, asturias, cantabria, castillayleon, rioja, valencia, madrid, cataluna };
const FIN_LECTURA_MS = 150000;
const FIN_TOTAL_MS = 270000;
// Parlamentos cuyos expedientes solo aparecen al leer el boletín con IA.
const SOLO_BOLETIN = new Set(['valencia', 'asturias', 'cataluna', 'madrid']);
// La clasificación por sectores va en lotes de ~20-40 s: solo se lanza si
// queda tiempo, y lo que no dé tiempo lo hace la ejecución siguiente.
const FIN_SECTORES_MS = 200000;
const IA_POR_DEFECTO = 4;
// Tope de trozos de ~150 KB por BOAM (unos 900 KB de extracto): acota el
// coste de un boletín enorme. Medido el 30-10-2026, ninguno pasaba de ahí.
const MAX_TROZOS_BOAM = 6;
// Parlamentos cuyo boletín puede llegar en HTML en vez de PDF.
const HTML_PERMITIDO = new Set(['cataluna']);
// Parlamentos cuyo PDF se lee como texto extraído (lib/textoPdf.js).
const TEXTO_DE_PDF = new Set(['madrid']);

// Cliente de servicio sin caché de Next: si no, las lecturas de Supabase
// pueden quedarse congeladas entre ejecuciones.
function admin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (url, options = {}) => fetch(url, { ...options, cache: 'no-store' }) },
  });
}

export const GET = conRegistro('/api/sync/parlamentos-autonomicos', handler);

async function handler(request) {
  const t0 = Date.now();
  const sp = new URL(request.url).searchParams;
  const isCron = request.headers.get('authorization') === `Bearer ${process.env.CRON_SECRET}`;
  const isManual = !!process.env.DEBUG_KEY && sp.get('key') === process.env.DEBUG_KEY;
  if (!isCron && !isManual) return Response.json({ error: 'no autorizado' }, { status: 401 });

  const dry = sp.get('dry') === '1';
  // Solo reconstruir los plazos (carga inicial o revisión).
  if (isManual && sp.get('plazos') === 'todos') {
    try {
      return Response.json({ ok: true, dry, plazos: await sincronizarPlazos(admin(), { dry }) });
    } catch (e) {
      return Response.json({ ok: false, error: e.message }, { status: 500 });
    }
  }
  // Relectura sin avisos de unos boletines para UNA ley (?relectura=1&solo=
  // <expediente>&boletines=<id>,<id>…): recupera trámites perdidos (p. ej.
  // por la clave única anterior a sql/110) sin eventos, sin correo y sin
  // alarmas (origen 'boletin_relectura'). Para por tiempo: lo que quede se
  // lanza en otra llamada con los boletines que falten.
  if (isManual && sp.get('relectura') === '1') {
    const solo = sp.get('solo');
    const ids = (sp.get('boletines') || '').split(',').map((x) => x.trim()).filter(Boolean);
    if (!solo || !ids.length) return Response.json({ error: 'faltan solo y boletines' }, { status: 400 });
    const db = admin();
    const web = crearWeb();
    const { data: bols } = await db.from('ccaa_boletines').select('id, parlamento, numero, fecha, url, url_pdf, kb').in('id', ids);
    const orden = new Map(ids.map((id, i) => [id, i]));
    const salida = { ok: true, relectura: [], pendientes: [] };
    for (const b of (bols || []).sort((x, y) => orden.get(x.id) - orden.get(y.id))) {
      if (Date.now() - t0 > FIN_TOTAL_MS) { salida.pendientes.push(b.id); continue; }
      salida.relectura.push(await leerUno(db, web, { ...b, _solo: solo, _relectura: true }, []));
    }
    try {
      salida.plazos = await sincronizarPlazos(db, { expedienteIds: [solo] });
    } catch (e) {
      salida.plazos = { error: e.message };
    }
    return Response.json({ ...salida, ms: Date.now() - t0 });
  }
  const sinIA = dry || sp.get('sinia') === '1';
  const soloIA = sp.get('soloia') === '1' || !!sp.get('boletin');
  const maxIA = Math.min(30, Math.max(0, parseInt(sp.get('ia') || IA_POR_DEFECTO, 10) || 0));
  const pedidos = sp.get('p') ? sp.get('p').split(',').map((s) => s.trim()).filter((s) => LECTORES[s]) : FASE1;
  const db = admin();
  const web = crearWeb();
  const salida = { lectura: {}, ia: [] };
  // Trámites nuevos de esta ejecución, para los avisos de seguimiento.
  const nuevos = [];

  // -------------------------------------------------------------------
  // 1, Lectura
  // -------------------------------------------------------------------
  if (!soloIA) {
    const { data: conocidos } = await db.from('ccaa_expedientes').select('id, is_closed').in('parlamento', pedidos);
    const cerrados = new Set((conocidos || []).filter((e) => e.is_closed).map((e) => e.id));

    // Último número de boletín guardado por parlamento: Madrid no tiene
    // índice y sigue la numeración del BOAM a partir de él.
    const { data: nums } = await db.from('ccaa_boletines').select('parlamento, numero').in('parlamento', pedidos);
    const ultimo = {};
    for (const b of nums || []) {
      const n = parseInt(String(b.numero || '').replace(/\D.*$/, ''), 10);
      if (Number.isFinite(n) && n > (ultimo[b.parlamento] || 0)) ultimo[b.parlamento] = n;
    }

    // Madrid lee un CSV grande de datos abiertos: solo se descarga si ha
    // cambiado desde la última lectura (?forzar=1 para descargarlo igual).
    let ultimaSyncMadrid = null;
    if (pedidos.includes('madrid')) {
      const { data: m } = await db.from('ccaa_expedientes').select('synced_at').eq('parlamento', 'madrid').order('synced_at', { ascending: false }).limit(1);
      ultimaSyncMadrid = m?.[0]?.synced_at || null;
    }

    const resultados = await Promise.all(pedidos.map(async (p) => {
      const ctx = {
        ultimoNumero: ultimo[p] || null,
        ultimaSync: p === 'madrid' ? ultimaSyncMadrid : null,
        forzar: sp.get('forzar') === '1',
        saltar: (num) => cerrados.has(idExpediente(p, num)),
        tiempoAgotado: () => Date.now() - t0 > FIN_LECTURA_MS,
        diagnostico: {},
      };
      try {
        const r = await LECTORES[p].leer(web, ctx);
        r.boletines = boletinesUtiles(r);
        if (Object.keys(ctx.diagnostico).length) r.diagnostico = ctx.diagnostico;
        return [p, r];
      } catch (e) {
        return [p, { error: String(e.message || e).slice(0, 300) }];
      }
    }));

    for (const [p, r] of resultados) {
      if (r.error) { salida.lectura[p] = { error: r.error }; continue; }
      if (dry) {
        salida.lectura[p] = {
          expedientes: r.expedientes.length,
          boletines: r.boletines.length,
          ...(sp.get('debug') === '1' ? { detalle: r } : { muestra: r.expedientes.slice(0, 3), boletines_muestra: r.boletines.slice(0, 5) }),
          ...(r.diagnostico ? { diagnostico: r.diagnostico } : {}),
        };
        continue;
      }
      salida.lectura[p] = await guardarLectura(db, p, r, nuevos);
    }
  }

  // -------------------------------------------------------------------
  // 2, IA sobre los boletines pendientes
  // -------------------------------------------------------------------
  if (!sinIA && maxIA > 0) {
    let q = db.from('ccaa_boletines').select('id, parlamento, numero, fecha, url, url_pdf, kb');
    if (sp.get('boletin')) q = q.eq('id', sp.get('boletin'));
    else q = q.eq('estado', 'pendiente').in('parlamento', pedidos).order('fecha', { ascending: false, nullsFirst: false }).limit(200);
    const { data: cola } = await q;
    // Primero los parlamentos que solo existen gracias a la IA (Valencia y
    // Asturias: sus expedientes salen del boletín, no de una ficha web);
    // después, el resto por fecha. Sin esto, la cola de La Rioja dejaba a
    // Valencia sin ninguna ley durante días.
    const pendientes = [...(cola || [])]
      .sort((x, y) => (SOLO_BOLETIN.has(y.parlamento) ? 1 : 0) - (SOLO_BOLETIN.has(x.parlamento) ? 1 : 0))
      .slice(0, maxIA);
    for (const b of pendientes) {
      if (Date.now() - t0 > FIN_TOTAL_MS) break;
      salida.ia.push(await leerUno(db, web, b, nuevos));
    }
  }

  // Complementos de Valencia (comisión y página de participación), una vez
  // que la IA ha creado los expedientes.
  if (!dry && pedidos.includes('valencia') && salida.lectura.valencia?.complementos?.length) {
    salida.lectura.valencia.complementados = await complementar(db, 'valencia', salida.lectura.valencia.complementos);
    delete salida.lectura.valencia.complementos;
  }

  // -------------------------------------------------------------------
  // 3, Sectores de los expedientes nuevos (una llamada, solo los que no
  //     tienen todavía)
  // -------------------------------------------------------------------
  if (!dry && sp.get('sectores') !== '0' && Date.now() - t0 < FIN_SECTORES_MS) {
    salida.sectores = await clasificarSectores(db, { hasta: t0 + FIN_TOTAL_MS - 60000 });
  }

  // Plazos de las leyes con trámites nuevos (entrega C). Antes de los
  // eventos y de la pasada urgente: los dos miran si un plazo está bloqueado.
  if (!dry && nuevos.length) {
    try {
      salida.plazos = await sincronizarPlazos(db, { expedienteIds: nuevos.map((t) => t.expediente_id) });
    } catch (e) {
      salida.plazos = { error: e.message };
    }
  }
  if (!dry && nuevos.length) salida.seguimiento = await eventosDeSeguimiento(db, nuevos);
  // Escalera de plazos de lo que se sigue (desde las 7:00 en Madrid).
  if ((!dry && RECORDATORIOS_ACTIVOS) || (dry && isManual && sp.get('recordatorios') === '1')) salida.recordatorios_seguimiento = await recordatoriosSeguimiento(db, { dry });
  // Lo de la ficha que esperaba al boletín y no llegó (lib/ccaa/duplicados.js).
  if (!dry) salida.seguimiento_diferido = await eventosDiferidos(db);

  // Correo al momento de lo que se sigue (suscriptores). Corre siempre,
  // aunque no haya trámites nuevos: así reintenta lo que falló antes.
  const desdeSeg = isManual && dry && /^\d{4}-\d{2}-\d{2}$/.test(sp.get('seguimiento_desde') || '') ? sp.get('seguimiento_desde') : null;
  if (!dry || desdeSeg) {
    try {
      salida.correo_seguimiento = await avisarSeguimientos(db, { dry, desde: desdeSeg });
    } catch (e) {
      salida.correo_seguimiento = { error: e.message };
    }
  }

  // Trámites de leyes que alguna alarma ya encontró: pasada urgente.
  if (!dry && nuevos.length && sp.get('vigilar') !== '0') {
    try {
      salida.vigilancia = (await hayAlarmasDeLeyes(db, nuevos.map((t) => t.expediente_id)))
        ? await lanzarVigilancia()
        : { lanzada: false };
    } catch (e) {
      salida.vigilancia = { error: e.message };
    }
  }

  return Response.json({ ok: true, ...fallosDe(salida.lectura), dry, ms: Date.now() - t0, ...salida });
}

// Qué boletines merece la pena leer con IA: los de expedientes abiertos
// (o sin expediente conocido, como los de Asturias y Valencia) y los
// recientes; de cada expediente, solo los 3 últimos. El historial de los
// expedientes cerrados no da plazos vigentes y dispararía el coste.
const DIAS_BOLETIN_RECIENTE = 45;
const MAX_BOLETINES_POR_EXP = 3;

function boletinesUtiles(r) {
  const limite = new Date(Date.now() - DIAS_BOLETIN_RECIENTE * 86400000).toISOString().slice(0, 10);
  const abiertos = new Set(r.expedientes.filter((e) => !e.is_closed).map((e) => claveExpediente(e.num_expediente)));
  const porExp = new Map();
  for (const b of r.boletines) {
    const k = b.expediente ? claveExpediente(b.expediente) : `#${b.id}`;
    const util = !b.expediente || abiertos.has(k) || (b.fecha && b.fecha >= limite);
    if (!util) continue;
    if (!porExp.has(k)) porExp.set(k, []);
    porExp.get(k).push(b);
  }
  const salida = [];
  for (const lista of porExp.values()) {
    lista.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || b.id.localeCompare(a.id));
    salida.push(...lista.slice(0, MAX_BOLETINES_POR_EXP));
  }
  return salida;
}

/** Guarda lo leído de un parlamento. */
async function guardarLectura(db, p, r, nuevos = []) {
  const res = { expedientes: r.expedientes.length, nuevos: 0, actualizados: 0, tramites_nuevos: 0, boletines_nuevos: 0, errores: [] };
  const ahora = new Date().toISOString();

  for (const e of r.expedientes) {
    if (!e.num_expediente || !claveExpediente(e.num_expediente) || !e.titulo) continue;
    const id = idExpediente(p, e.num_expediente);
    const fila = {
      id,
      parlamento: p,
      legislatura: PARLAMENTOS[p].legislatura,
      num_expediente: e.num_expediente,
      titulo: e.titulo,
      tipo_norm: tipoNorm(e.tipo, e.titulo),
      slug: slugExpediente(p, e.num_expediente),
      synced_at: ahora,
      updated_at: ahora,
    };
    // Solo lo que se conoce: un null de la web no borra un dato bueno.
    for (const k of ['tipo', 'autor', 'comision', 'fecha_presentacion', 'situacion', 'resultado', 'url', 'raw']) {
      if (e[k] != null && e[k] !== '') fila[k] = e[k];
    }
    if (typeof e.is_closed === 'boolean') fila.is_closed = e.is_closed;

    const { data: previo } = await db.from('ccaa_expedientes').select('id, raw').eq('id', id).maybeSingle();
    if (!previo) fila.fuente = 'ficha';
    // Si el número era provisional y la IA ya puso el impreso, no se pisa.
    if (previo?.raw && previo.raw.num_provisional === false) {
      delete fila.num_expediente;
      delete fila.raw;
    }
    const { error } = await db.from('ccaa_expedientes').upsert(fila, { onConflict: 'id' });
    if (error) { res.errores.push(`${e.num_expediente}: ${error.message}`.slice(0, 200)); continue; }
    if (previo) res.actualizados += 1; else res.nuevos += 1;

    const tram = (e.tramites || [])
      .filter((t) => t.fecha || t.descripcion)
      .map((t) => ({
        expediente_id: id,
        tipo: t.tipo || 'otro',
        fecha: t.fecha || null,
        plazo_hasta: t.plazo_hasta || null,
        descripcion: t.descripcion ? String(t.descripcion).slice(0, 500) : null,
        organo: t.organo || null,
        url: t.url || null,
        origen: 'ficha',
        huella: huellaTramite(t.descripcion),
      }));
    if (tram.length) {
      const { data: ins, error: et } = await db.from('ccaa_tramites')
        .upsert(tram, { onConflict: 'expediente_id,tipo,fecha,plazo_hasta,huella', ignoreDuplicates: true })
        .select('id, expediente_id, tipo, fecha, descripcion, plazo_hasta, organo, boletin_id, pagina, url, origen, created_at');
      if (et) res.errores.push(`trámites ${e.num_expediente}: ${et.message}`.slice(0, 200));
      res.tramites_nuevos += ins?.length || 0;
      if (ins?.length && previo) nuevos.push(...ins);
      // Si la ficha ya trae el plazo de enmiendas (Castilla y León), se
      // refleja en el expediente: el más tardío conocido.
      const plazos = tram.filter((t) => ['plazo_enmiendas', 'ampliacion_plazo'].includes(t.tipo) && t.plazo_hasta).map((t) => t.plazo_hasta).sort();
      if (plazos.length) {
        const { data: ex } = await db.from('ccaa_expedientes').select('plazo_enmiendas').eq('id', id).maybeSingle();
        const ultimo = [ex?.plazo_enmiendas, ...plazos].filter(Boolean).sort().pop();
        const n = tram.filter((t) => t.tipo === 'ampliacion_plazo').length;
        await db.from('ccaa_expedientes').update({ plazo_enmiendas: ultimo, ...(n ? { n_ampliaciones: n } : {}) }).eq('id', id);
      }
    }
  }

  if (r.boletines.length) {
    const filas = r.boletines.map((b) => ({ id: b.id, parlamento: p, numero: b.numero, fecha: b.fecha, titulo: b.titulo, url: b.url, url_pdf: b.url_pdf }));
    const { data: ins, error } = await db.from('ccaa_boletines').upsert(filas, { onConflict: 'id', ignoreDuplicates: true }).select('id');
    if (error) res.errores.push(`boletines: ${error.message}`.slice(0, 200));
    res.boletines_nuevos = ins?.length || 0;
  }
  if (r.complementos) res.complementos = r.complementos;
  if (!res.errores.length) delete res.errores;
  return res;
}

/** Descarga un boletín, lo lee con IA y guarda los actos. */
async function leerUno(db, web, b, nuevos = []) {
  const base = { id: b.id };
  try {
    // Madrid: el PDF del BOAM viene cifrado; se lee su versión en texto
    // (DOCX) de los datos abiertos de la Asamblea (lib/ccaa/madrid.js).
    if (b.parlamento === 'madrid') return await leerBoamDocx(db, web, b, nuevos);
    const r = await web.binario(b.url_pdf || b.url);
    const kb = Math.round(r.buf.length / 1024);
    const esPdf = r.buf.subarray(0, 4).toString() === '%PDF';
    // El BOPC llega en HTML desde la API del Parlament: se pasa como texto.
    if (!esPdf && HTML_PERMITIDO.has(b.parlamento) && /html|text/i.test(r.tipo || '')) {
      const texto = textoPlano(new TextDecoder(/iso-8859-1|latin1/i.test(r.tipo || '') ? 'latin1' : 'utf-8').decode(r.buf)
        .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<\/(p|div|li|tr|h\d|table|section)>/gi, '\n'));
      if (texto.length < 500) {
        await db.from('ccaa_boletines').update({ estado: 'error', error: 'HTML sin contenido de boletín', kb }).eq('id', b.id);
        return { ...base, estado: 'error', error: 'HTML sin contenido' };
      }
      const { actos, modelo } = await leerBoletin({ parlamento: b.parlamento, numero: b.numero, fecha: b.fecha, texto: texto.slice(0, 400000) });
      const g = await guardarActos(db, { parlamento: b.parlamento, boletin: { ...b, url_pdf: null }, actos, soloExpediente: b._solo || null, relectura: !!b._relectura });
      if (g.nuevos?.length) nuevos.push(...g.nuevos);
      delete g.nuevos;
      await db.from('ccaa_boletines').update({ estado: 'leido', modelo, n_actos: actos.length, kb, error: null, leido_at: new Date().toISOString() }).eq('id', b.id);
      return { ...base, estado: 'leido', formato: 'html', kb, actos: actos.length, ...g };
    }
    if (!esPdf) {
      await db.from('ccaa_boletines').update({ estado: 'error', error: `No es un PDF (${r.tipo || 'tipo desconocido'})`, kb }).eq('id', b.id);
      return { ...base, estado: 'error', error: 'no es un PDF' };
    }
    if (kb > MAX_PDF_KB) {
      await db.from('ccaa_boletines').update({ estado: 'omitido', error: `PDF de ${kb} KB, por encima del límite`, kb }).eq('id', b.id);
      return { ...base, estado: 'omitido', kb };
    }
    // Madrid: el BOAM viene con contraseña de propietario y la API no lo
    // acepta como PDF; se le pasa el texto, con marcas de página
    // (decisión de Jorge del 09-10-2026; el texto no se guarda).
    const comoTexto = TEXTO_DE_PDF.has(b.parlamento) ? await textoDePdf(r.buf) : null;
    if (comoTexto && comoTexto.texto.replace(/\[Página \d+\]/g, '').trim().length < 500) {
      await db.from('ccaa_boletines').update({ estado: 'error', error: `PDF sin texto extraíble (${comoTexto.paginas} páginas)`, kb }).eq('id', b.id);
      return { ...base, estado: 'error', error: 'PDF sin texto extraíble' };
    }
    const { actos, modelo, fechaBoletin } = comoTexto
      ? await leerBoletin({ parlamento: b.parlamento, numero: b.numero, fecha: b.fecha, texto: comoTexto.texto.slice(0, 600000), conPaginas: true })
      : await leerBoletin({ parlamento: b.parlamento, numero: b.numero, fecha: b.fecha, pdf: r.buf });
    // Madrid: la fecha del BOAM solo se conoce al leerlo.
    if (!b.fecha && fechaBoletin) {
      b.fecha = fechaBoletin;
      await db.from('ccaa_boletines').update({ fecha: fechaBoletin }).eq('id', b.id);
    }
    const g = await guardarActos(db, { parlamento: b.parlamento, boletin: b, actos, soloExpediente: b._solo || null, relectura: !!b._relectura });
    if (g.nuevos?.length) nuevos.push(...g.nuevos);
    delete g.nuevos;
    await db.from('ccaa_boletines').update({ estado: 'leido', modelo, n_actos: actos.length, kb, error: null, leido_at: new Date().toISOString() }).eq('id', b.id);
    return { ...base, estado: 'leido', kb, actos: actos.length, ...g };
  } catch (e) {
    const msg = String(e.message || e).slice(0, 300);
    await db.from('ccaa_boletines').update({ estado: e.robots ? 'omitido' : 'error', error: msg }).eq('id', b.id);
    return { ...base, estado: 'error', error: msg };
  }
}

/** Aporta comisión y página de la web a expedientes que casan por título. */
async function complementar(db, p, complementos) {
  const { data: exps } = await db.from('ccaa_expedientes').select('id, titulo, titulo_es, comision').eq('parlamento', p);
  let n = 0;
  for (const c of complementos) {
    const e = (exps || []).find((x) => mismoTitulo(x.titulo, c.titulo) || mismoTitulo(x.titulo_es, c.titulo));
    if (!e) continue;
    const cambios = { url: c.url };
    if (c.comision && !e.comision) cambios.comision = c.comision;
    await db.from('ccaa_expedientes').update(cambios).eq('id', e.id);
    n += 1;
  }
  return n;
}

/**
 * Madrid: el BOAM en DOCX (datos abiertos de la Asamblea), pasado a texto
 * y reducido a lo que importa para la tramitación (el sumario y los
 * párrafos de plazos y expedientes), con marcas de página para enlazar
 * cada trámite a la página del PDF oficial.
 */
async function leerBoamDocx(db, web, b, nuevos = []) {
  const base = { id: b.id };
  const intentos = [];
  let r = null;
  // 1. El PDF oficial: cifrado con la contraseña de usuario vacía (se abre
  //    en cualquier navegador), con el diccionario incompleto que
  //    lib/textoPdf.js completa para MuPDF.
  let huella = '';
  try {
    const pdf = await web.binario(b.url_pdf || b.url);
    huella = `${Math.round(pdf.buf.length / 1024)} KB, md5 ${createHash('md5').update(pdf.buf).digest('hex').slice(0, 12)}, ${pdf.tipo || '?'}, inicio ${JSON.stringify(pdf.buf.subarray(0, 12).toString('latin1'))}`;
    const { texto, paginas, motor } = await textoDePdf(pdf.buf, { maxPaginas: 1500 });
    const extracto = extractoTramitacion(texto);
    if (extracto.replace(/\[Página \d+\]/g, '').trim().length < 500) throw new Error(`PDF sin texto extraíble (${paginas} páginas)`);
    return await leerTextoBoam(db, b, { extracto, paginas, kb: Math.round(pdf.buf.length / 1024), formato: `pdf/${motor}` }, nuevos);
  } catch (e) {
    intentos.push(`PDF (${huella}): ${e.message}`.slice(0, 260));
    if (e.robots) {
      await db.from('ccaa_boletines').update({ estado: 'omitido', error: e.message }).eq('id', b.id);
      return { ...base, estado: 'omitido', error: e.message };
    }
  }
  // 2. La versión en texto (DOCX) de los datos abiertos, si se encuentra.
  for (const url of urlsDocx(b.numero)) {
    try {
      r = await web.binario(url);
      if (r.buf.subarray(0, 2).toString() === 'PK') { r.url = url; break; }
      intentos.push(`${url}: no es un DOCX (${r.tipo || '?'})`);
      r = null;
    } catch (e) {
      intentos.push(`${url}: ${e.message}`);
      if (e.robots) break;
    }
  }
  if (!r) {
    const error = `BOAM no legible, ${intentos.join(', ')}`.slice(0, 600);
    await db.from('ccaa_boletines').update({ estado: 'error', error }).eq('id', b.id);
    return { ...base, estado: 'error', error };
  }
  const kb = Math.round(r.buf.length / 1024);
  try {
    const { texto, paginas } = textoDeDocx(r.buf);
    return await leerTextoBoam(db, b, { extracto: extractoTramitacion(texto), paginas, kb, formato: 'docx' }, nuevos);
  } catch (e) {
    const msg = String(e.message || e).slice(0, 300);
    await db.from('ccaa_boletines').update({ estado: 'error', error: msg, kb }).eq('id', b.id);
    return { ...base, estado: 'error', error: msg };
  }
}

/** El extracto del BOAM, a la IA; y lo que salga, a la base de datos. */
async function leerTextoBoam(db, b, { extracto, paginas, kb, formato }, nuevos = []) {
  const base = { id: b.id };
  try {
    // El extracto entero, en trozos de ~150 KB: una llamada a la IA por trozo
    // (antes se cortaba a 150 KB y se perdía lo de las páginas siguientes).
    const trozos = trocearExtracto(extracto).slice(0, MAX_TROZOS_BOAM);
    const actos = [];
    let modelo = null;
    let fechaBoletin = null;
    for (const [k, trozo] of trozos.entries()) {
      const r = await leerBoletin({ parlamento: 'madrid', numero: b.numero, fecha: b.fecha || fechaBoletin, texto: trozo, conPaginas: true, parte: trozos.length > 1 ? `${k + 1} de ${trozos.length}` : null });
      actos.push(...r.actos);
      modelo = r.modelo;
      fechaBoletin = fechaBoletin || r.fechaBoletin;
    }
    if (!b.fecha && fechaBoletin) {
      b.fecha = fechaBoletin;
      await db.from('ccaa_boletines').update({ fecha: fechaBoletin }).eq('id', b.id);
    }
    const g = await guardarActos(db, { parlamento: 'madrid', boletin: b, actos, soloExpediente: b._solo || null, relectura: !!b._relectura });
    if (g.nuevos?.length) nuevos.push(...g.nuevos);
    delete g.nuevos;
    await db.from('ccaa_boletines').update({ estado: 'leido', modelo, n_actos: actos.length, kb, error: null, leido_at: new Date().toISOString() }).eq('id', b.id);
    return { ...base, estado: 'leido', formato, kb, paginas, extracto_kb: Math.round(extracto.length / 1024), trozos: trozos.length, actos: actos.length, ...g };
  } catch (e) {
    const msg = String(e.message || e).slice(0, 300);
    await db.from('ccaa_boletines').update({ estado: 'error', error: msg, kb }).eq('id', b.id);
    return { ...base, estado: 'error', error: msg };
  }
}

/**
 * Como en la agenda del Gobierno: se llama a la ruta, que tiene su propio
 * tiempo máximo y su fila en sync_log, y se espera la respuesta.
 */
async function lanzarVigilancia() {
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), ESPERA_VIGILAR_MS);
  try {
    const res = await fetch(`${SITE_URL}/api/alarmas/vigilar?urgente=ccaa`, {
      headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
      cache: 'no-store',
      signal: ctrl.signal,
    });
    const r = await res.json().catch(() => ({}));
    return {
      lanzada: true,
      status: res.status,
      tramites: r.tramites_ccaa ?? null,
      coincidencias: r.coincidencias_nuevas ?? null,
      enviados: r.enviados ?? 0,
      error: r.error || null,
    };
  } catch (e) {
    return { lanzada: true, error: e.name === 'AbortError' ? 'La vigilancia tardó demasiado; la recogerá la próxima pasada' : e.message };
  } finally {
    clearTimeout(reloj);
  }
}
