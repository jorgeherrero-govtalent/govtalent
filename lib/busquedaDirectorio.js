// =====================================================================
// De la frase a unos filtros que encuentran a alguien (18-12-2026).
// Solo servidor. Lo usan «Buscar personas», la ventana de Base de datos y la
// prueba de las cuentas gratuitas.
//
// La IA acierta con lo que se pide, pero no siempre con cómo está escrito en
// el directorio. Antes, si los filtros no daban a nadie, se enseñaba un cero.
// Ahora se comprueba, y si no sale nadie:
//   1. se quitan los filtros que suelen sobrar (nivel, tipo, ámbito), sin
//      tocar lo que ha pedido: cargo, institución, unidad, tema, zona;
//   2. se le enseña a la IA cómo se llaman de verdad las cosas parecidas en
//      el directorio y se le pide que lo lea otra vez.
// =====================================================================

import { interpretarConsulta } from '@/lib/contactos';
import { filtrosVacios, normalizarFiltros } from '@/lib/contactosFiltros';
import { territorioDe } from '@/lib/lugares';

async function contar(admin, filtros) {
  if (filtrosVacios(filtros)) return 0;
  const { data, error } = await admin.rpc('buscar_contactos', { p_filtros: filtros, p_desde: 0, p_cuantos: 1 });
  if (error) throw new Error(`Directorio: ${error.message}`);
  return Number(data?.total) || 0;
}

/** Con un cargo, el nivel sobra: el de muchas personas está mal puesto en origen. */
export function sinSobras(f) {
  return f.cargos.length || f.comisiones.length || f.cargos_comision.length ? { ...f, bandas: [] } : f;
}

/**
 * «Diputados en el Congreso por Andalucía» salía sin Andalucía y sin avisar
 * (18-12-2026). Si la frase dice un territorio y no está en ningún filtro, se pone.
 */
export function conTerritorio(frase, f) {
  const lugar = territorioDe(frase);
  if (!lugar || f.provincia || f.nombre || f.jurisdiccion === 'UE') return f;
  const textos = [...f.instituciones, ...f.unidades, ...f.terminos, ...f.cargos, ...f.comisiones];
  return textos.some((t) => lugar.en(t)) ? f : { ...f, provincia: lugar.nombre };
}

const concreto = (f) => [f.terminos, f.cargos, f.instituciones, f.unidades, f.comisiones, f.cargos_comision, f.paises].some((l) => l.length) || !!f.provincia || !!f.nombre;

/** Versiones con menos filtros accesorios, de más a menos estricta. */
export function masAmplios(f) {
  if (!concreto(f)) return [];
  const vistos = new Set([JSON.stringify(f)]);
  return [
    { ...f, bandas: [], solo_titulares: false },
    { ...f, bandas: [], solo_titulares: false, tipos: [] },
    { ...f, bandas: [], solo_titulares: false, tipos: [], jurisdiccion: null },
  ].filter((x) => {
    const k = JSON.stringify(x);
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}

async function pistaPara(admin, filtros) {
  const textos = [...filtros.instituciones, ...filtros.unidades, ...filtros.cargos, ...filtros.terminos, ...filtros.comisiones].slice(0, 10);
  if (!textos.length) return null;
  const { data, error } = await admin.rpc('directorio_parecidos', { p_textos: textos });
  if (error) throw new Error(`Directorio: ${error.message}`);
  const porTexto = new Map();
  for (const p of data || []) porTexto.set(p.texto, [...(porTexto.get(p.texto) || []), `${p.campo} «${p.valor}» (${p.personas})`]);
  const usados = Object.fromEntries(Object.entries(filtros).filter(([, v]) => (Array.isArray(v) ? v.length : v)));
  return [
    `Tu lectura anterior no ha encontrado a nadie: ${JSON.stringify(usados)}`,
    'Así están escritas en el directorio las cosas parecidas, con cuántas personas hay:',
    ...[...porTexto].map(([t, l]) => `- «${t}»: ${l.join('; ')}`),
    'Léelo otra vez con esos nombres y menos filtros. Mantén lo que pide la frase: si de verdad no hay nada parecido, repite la lectura anterior.',
  ].join('\n');
}

/**
 * frase → { filtros, resumen, persona, total, ampliada, aviso? }
 * ampliada: no había nadie con la primera lectura y se ha vuelto a leer.
 */
export async function interpretarConDatos(admin, frase) {
  const r = await interpretarConsulta(frase);
  const leidos = sinSobras(r.filtros);
  const filtros = r.persona || filtrosVacios(leidos) ? leidos : conTerritorio(frase, leidos);
  let total = await contar(admin, filtros);
  // A quien se busca por su nombre, si no está, no se le cambia por otro.
  if (total || r.persona || filtrosVacios(filtros)) return { ...r, filtros, total, ampliada: false };

  for (const f of masAmplios(filtros)) {
    total = await contar(admin, f);
    if (total) return { ...r, filtros: f, total, ampliada: false };
  }
  try {
    const pista = await pistaPara(admin, filtros);
    if (pista) {
      const otra = await interpretarConsulta(frase, pista);
      const segunda = conTerritorio(frase, sinSobras(otra.filtros));
      for (const f of [segunda, ...masAmplios(segunda)]) {
        total = await contar(admin, f);
        if (total) return { ...r, filtros: normalizarFiltros(f), resumen: otra.resumen || r.resumen, total, ampliada: true };
      }
    }
  } catch (e) {
    console.error('[busquedaDirectorio] segunda lectura:', e.message);
  }
  // De mucha gente no sabemos la zona (medios, patronales). Antes que nada,
  // se enseña sin ella, pero diciéndolo.
  if (filtros !== leidos) {
    total = await contar(admin, leidos);
    if (total) return { ...r, filtros: leidos, total, ampliada: true, aviso: `No tenemos la zona de estas personas: se enseñan todas, no solo las de ${filtros.provincia}.` };
  }
  return { ...r, filtros, total: 0, ampliada: false };
}
