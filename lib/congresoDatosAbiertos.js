// =====================================================================
// DATOS ABIERTOS DEL CONGRESO — lectura identificada
// lib/congresoDatosAbiertos.js
//
// Los ficheros de https://www.congreso.es/es/opendata se publican para
// reutilizarlos (aviso legal: citando la fuente y la fecha) y se
// regeneran cada madrugada. Aquí se leen como GovTalentBot, con su
// contacto, su robots.txt y una petición por segundo (lib/ccaa/web.js),
// igual que los parlamentos autonómicos.
//
// Hasta el 15-12-2026 estos syncs se presentaban como un Chrome de
// Windows. Desde el 27-11-2026 congreso.es responde 403 a esas
// peticiones. Si también rechaza a GovTalentBot, NO se vuelve al disfraz
// ni se prueba por otro lado: el error lleva lo que contesta el
// servidor, que es lo que hace falta para resolverlo con el Congreso.
// =====================================================================

import { crearWeb } from '@/lib/ccaa/web';

const BASE = 'https://www.congreso.es';

function explicar(e) {
  const cuerpo = String(e?.cuerpo || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
  return new Error(`${e?.message || e}${e?.cause?.code ? ` (${e.cause.code})` : ''}${cuerpo ? `. Respuesta: ${cuerpo}` : ''}`);
}

/**
 * Descarga el JSON más reciente de cada conjunto de una sección.
 *   leerDatosAbiertos('iniciativas', ['ProyectosDeLey'])
 *   → { ProyectosDeLey: { fichero, datos } }
 *
 * El nombre lleva marca de tiempo (ProyectosDeLey__20260814050037.json) y
 * cambia cada día: se busca en la página de la sección, que se pide una
 * sola vez, y se toma el mayor.
 */
export async function leerDatosAbiertos(seccion, prefijos, web = crearWeb()) {
  try {
    const html = await web.texto(`${BASE}/es/opendata/${seccion}`);
    const salida = {};
    for (const prefijo of prefijos) {
      const re = new RegExp(`/webpublica/opendata/${seccion}/${prefijo}__\\d+\\.json`, 'g');
      const ruta = [...new Set(html.match(re) || [])].sort().pop();
      if (!ruta) throw new Error(`No se encontró el fichero ${prefijo} en el portal`);
      const datos = JSON.parse((await web.texto(`${BASE}${ruta}`)).replace(/^﻿/, ''));
      salida[prefijo] = { fichero: ruta.split('/').pop(), datos };
    }
    return salida;
  } catch (e) {
    throw explicar(e);
  }
}
