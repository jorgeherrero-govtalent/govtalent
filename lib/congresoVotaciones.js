// =====================================================================
// VOTACIONES DEL PLENO DEL CONGRESO
// lib/congresoVotaciones.js
//
// https://www.congreso.es/es/opendata/votaciones publica una página por
// día con votaciones y, por cada votación, un JSON con el voto de los 350.
//
// HACEN FALTA LAS DOS COSAS. El JSON trae quién votó qué, pero no el
// número de expediente; ese solo está en la página, junto a la votación.
//
// DOS CASOS SIN NOMBRES. Las votaciones por llamamiento (p. ej. los
// decretos del 02-10-2026) no traen JSON, y las secretas lo traen sin
// votos. De las dos se guardan los totales y `nominal` queda en false.
//
// UNA LEY TIENE MUCHAS. Movilidad Sostenible tiene 141, casi todas de
// enmiendas: por eso cada una lleva `tipo` (ver clasificar).
// =====================================================================

import { textoPlano } from '@/lib/ccaa/web';
import { esMixto } from '@/lib/grupos';

const BASE = 'https://www.congreso.es';

export function urlDia(romana, dia) {
  const u = `${BASE}/es/opendata/votaciones?p_p_id=votaciones&p_p_lifecycle=0&p_p_state=normal&p_p_mode=view&targetLegislatura=${romana}`;
  return dia ? `${u}&targetDate=${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}` : u;
}

/** Los días con votaciones de la legislatura que muestra la página: ['2023-09-19', …]. */
export function diasDe(html) {
  const m = String(html).match(/diasVotaciones\s*=\s*\[([^\]]*)\]/);
  if (!m) return null;
  return [...new Set(m[1].match(/\d{8}/g) || [])].sort().map((d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`);
}

const limpio = (h) => textoPlano(h).replace(/\s+/g, ' ').trim();

/**
 * Las votaciones de la página de un día, en su orden.
 *
 * El HTML anida acordeones: h4 es el punto del orden del día; h5 con la
 * clase con_est, el asunto, seguido de su expediente (a.n_exp); h5 sin
 * clase, un subgrupo («Enmiendas presentadas por…»); y h6, el detalle
 * («Enmiendas 77, 85 y 137»). Se recorre de arriba abajo llevando la
 * cuenta de dónde se está.
 */
export function votacionesDe(html) {
  const out = [];
  const t = String(html);
  const ini = t.indexOf('cuerpo-votaciones');
  if (ini < 0) return out;
  const sesionPagina = Number((t.slice(ini).match(/Sesi[oó]n Plenaria n[uú]mero\s*(\d+)/i) || [])[1]) || null;
  const re = /<h([456])\b([^>]*)>([\s\S]*?)<\/h\1>|<a\b[^>]*class="n_exp"[^>]*>([\s\S]*?)<\/a>|<div class="row estadistica">/g;
  let seccion = null, asunto = null, exp = null, subgrupo = null, detalle = null;
  const piezas = [...t.slice(ini).matchAll(re)].map((m) => Object.assign(m, { index: m.index + ini }));
  piezas.forEach((m, i) => {
    if (m[1] === '4') {
      seccion = limpio(m[3]).replace(/^(?:[IVXLC]+|NUEVO PUNTO|PUNTO [UÚ]NICO)\s*\.\s*/i, '');
      asunto = exp = subgrupo = detalle = null;
    } else if (m[1] === '5' && /con_est/.test(m[2])) {
      asunto = limpio(m[3]);
      exp = subgrupo = detalle = null;
    } else if (m[1] === '5') {
      subgrupo = limpio(m[3]);
      detalle = null;
    } else if (m[1] === '6') {
      detalle = limpio(m[3]);
    } else if (m[4] !== undefined) {
      exp = (m[4].match(/\d{3}\/\d{6}/) || [])[0] || null;
    } else {
      const bloque = t.slice(m.index, piezas[i + 1]?.index ?? m.index + 6000);
      const num = (n) => { const x = bloque.match(new RegExp(`<p>\\s*${n}\\s*:\\s*(\\d+)`, 'i')); return x ? Number(x[1]) : null; };
      const ruta = (bloque.match(/Sesion(\d+)\/(\d{8})\/Votacion(\d+)\//) || []);
      const enlace = (ext) => (bloque.match(new RegExp(`(?:href|src)="(/webpublica/opendata/votaciones/[^"]+\\.${ext})"`)) || [])[1] || null;
      out.push({
        sesion: Number(ruta[1]) || sesionPagina,
        numero: Number(ruta[3]) || null,
        orden: out.length + 1,
        seccion, asunto, exp, subgrupo, detalle,
        si: num('S[ií]'), no: num('No'), abstenciones: num('Abstenciones'),
        json: enlace('json'), pdf: enlace('pdf'),
      });
    }
  });
  return out;
}

/**
 * Qué se votaba. Decide cómo se agrupa en la ficha y cuál cuenta como
 * «la» votación de la ley:
 *   conjunto       el texto entero: dictamen, votación de conjunto o final
 *   convalidacion  convalidar o derogar un decreto-ley
 *   toma           toma en consideración
 *   totalidad      enmiendas a la totalidad
 *   enmienda       enmiendas y votos particulares en el Pleno
 *   senado         enmiendas o veto del Senado
 *   tramite        cómo se tramita, no el fondo (avocación, urgencia,
 *                  lectura única, tramitar un decreto como proyecto)
 *   otra           lo demás (PNL, mociones…)
 */
export function clasificar({ seccion, asunto, subgrupo, detalle, exp }) {
  const junto = [asunto, subgrupo, detalle].filter(Boolean).join(' ');
  const suyo = [subgrupo, detalle].filter(Boolean).join(' ');
  if (/avocaci[oó]n|tramitaci[oó]n como proyecto de ley|tramitaci[oó]n directa|acuerdo de tramitaci[oó]n|procedimiento de urgencia/i.test(suyo || junto)) return 'tramite';
  if (/^avocaci|lectura [uú]nica.*acuerdo|acuerdo.*lectura [uú]nica/i.test(seccion || '')) return 'tramite';
  // En una PNL o una moción, «con la enmienda transaccional» dice qué texto
  // se vota, no que se vote una enmienda.
  if (!/^(?:1[0-2]\d|130)\//.test(exp || '')) return 'otra';
  if (/votaci[oó]n (?:final )?(?:de conjunto|del (?:nuevo )?dictamen)|votaci[oó]n final|texto del (?:dictamen|proyecto|proposici)/i.test(junto) && !/enmienda/i.test(suyo)) return 'conjunto';
  if (/senado/i.test(`${seccion} ${junto}`) && /enmienda|veto/i.test(`${seccion} ${junto}`)) return 'senado';
  if (/totalidad/i.test(`${seccion} ${junto}`)) return 'totalidad';
  if (/enmienda|votos? particular|correcci[oó]n(?:es)? t[eé]cnica/i.test(junto)) return 'enmienda';
  if (exp?.startsWith('130/')) return 'convalidacion';
  if (/toma en consideraci[oó]n/i.test(seccion || '')) return 'toma';
  return 'otra';
}

/**
 * ¿Salió adelante? Más síes que noes, salvo la votación de conjunto de
 * una ley orgánica, que necesita mayoría absoluta (176, art. 81.2 de la
 * Constitución). null cuando la regla es otra y no se calcula: la reforma
 * constitucional y el veto del Senado.
 */
export function prospera({ si, no, tipo, seccion, asunto, subgrupo, detalle, exp }) {
  if (si == null || no == null) return null;
  if (exp?.startsWith('100/') || /veto/i.test(seccion || '')) return null;
  const junto = [asunto, subgrupo, detalle].filter(Boolean).join(' ');
  const organica = /(?:Proyecto|Proposici[oó]n) de Ley (?:(?:del|de los) Grupos? [^,]+(?:, [^,]+)*?, )?Org[aá]nica/i.test(junto);
  if (tipo === 'conjunto' && organica && /de conjunto/i.test(junto)) return si >= 176;
  return si > no;
}

const CODIGO = { 'Sí': 'S', Si: 'S', No: 'N', 'Abstención': 'A', 'No vota': 'X' };

/**
 * El JSON de una votación → totales, recuento y posición por grupo, y
 * quién no votó lo que su grupo.
 */
export function leerDetalle(json) {
  const filas = (json?.votaciones || []).map((v) => {
    const voto = CODIGO[String(v.voto || '').trim()];
    if (!voto) throw new Error(`Voto desconocido: «${v.voto}»`);
    return { nombre: String(v.diputado || '').replace(/\s+/g, ' ').trim(), grupo: String(v.grupo || '').trim(), voto };
  });
  const grupos = {};
  for (const f of filas) {
    const g = (grupos[f.grupo] ??= { s: 0, n: 0, a: 0, x: 0 });
    g[f.voto.toLowerCase()] += 1;
  }
  for (const g of Object.values(grupos)) {
    const [mayor, segundo] = [['S', g.s], ['N', g.n], ['A', g.a]].sort((a, b) => b[1] - a[1]);
    // Sin mayoría clara dentro del grupo no hay posición que comparar.
    g.p = mayor[1] > segundo[1] ? mayor[0] : null;
  }
  const miembros = filas.map((f) => ({
    ...f,
    distinto: !esMixto(f.grupo) && f.voto !== 'X' && !!grupos[f.grupo].p && f.voto !== grupos[f.grupo].p,
  }));
  const tot = json?.totales || {};
  return {
    si: tot.afavor ?? null, no: tot.enContra ?? null, abstenciones: tot.abstenciones ?? null, no_votan: tot.noVotan ?? null,
    asentimiento: /^s/i.test(tot.asentimiento || ''),
    grupos, miembros,
    sueltos: miembros
      .filter((m) => m.distinto || m.voto === 'X' || (esMixto(m.grupo) && !(grupos[m.grupo].s + grupos[m.grupo].n + grupos[m.grupo].a === Math.max(grupos[m.grupo].s, grupos[m.grupo].n, grupos[m.grupo].a))))
      .map(({ nombre, grupo, voto }) => ({ n: nombre, g: grupo, v: voto })),
  };
}

export const urlFichero = (ruta) => `${BASE}${ruta}`;
