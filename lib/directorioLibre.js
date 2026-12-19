// =====================================================================
// La Base de datos para quien no tiene el Directorio (19-12-2026).
// Solo servidor. La usan /api/contactos/libre y /api/contactos/prueba.
//
// Enseña personas reales, pero pocas: las LIBRE_FILAS primeras de cada
// filtro, y primero las que tienen foto (o logo, en las organizaciones),
// alternando instituciones para que la muestra sea variada (Jorge). El
// correo y el teléfono no salen de aquí: solo si existen.
// =====================================================================

import { clasificar, BLOQUES, ORDEN_NIVELES } from '@/lib/directorioBloques';
import { fotosDelDirectorio } from '@/lib/fotosDirectorio';

export const LIBRE_FILAS = 25;
export const LIBRE_CONTACTOS = 3; // en total, no al mes
export const LIBRE_CONSULTAS_DIA = 60;

const BLOQUE = 5000;
const CADUCA_MS = 10 * 60 * 1000;
let memoria = null; // { cuando, gente }
let pendiente = null;

export const plano = (t) =>
  String(t || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

async function logosDeOrganizaciones(admin) {
  const { data, error } = await admin.from('directorio_entidades').select('organizacion, logo_url').eq('activo', true).not('logo_url', 'is', null).limit(1000);
  if (error) throw new Error(error.message);
  return new Map((data || []).map((e) => [e.organizacion, e.logo_url]));
}

async function montar(admin) {
  const { count, error } = await admin.from('directorio_pro_mat').select('id', { count: 'exact', head: true });
  if (error) throw new Error(error.message);
  const trozos = Array.from({ length: Math.ceil((count || 0) / BLOQUE) }, (_, i) => admin.rpc('directorio_pro_bloque', { p_desde: i * BLOQUE, p_cuantos: BLOQUE }));
  // Sin fotos o sin logos la tabla sale igual, con iniciales.
  const [fotos, logos, ...bloques] = await Promise.all([
    fotosDelDirectorio(admin).catch(() => ({})),
    logosDeOrganizaciones(admin).catch(() => new Map()),
    ...trozos,
  ]);
  const gente = [];
  for (const { data, error: e } of bloques) {
    if (e) throw new Error(e.message);
    const c = data?.c || [];
    for (const v of data?.f || []) {
      const f = {};
      for (let k = 0; k < c.length; k += 1) f[c[k]] = v[k];
      if (!f.nombre) continue;
      const [bloque, nivel] = clasificar(f);
      gente.push({
        id: f.id,
        nombre: f.nombre,
        cargo: f.cargo || null,
        unidad: f.unidad || null,
        institucion: f.institucion || null,
        area: f.area || null,
        pais: f.pais || null,
        bloque,
        nivel,
        foto: fotos[f.id] || null,
        logo: bloque === 'organizaciones' ? logos.get(f.institucion) || null : null,
        propio: !!f.email,
        general: !!f.email_unidad,
        telefono: !!f.telefono,
        busca: plano(`${f.nombre} ${f.cargo || ''} ${f.unidad || ''} ${f.institucion || ''}`),
        quien: plano(f.nombre).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').sort().join(' '),
      });
    }
  }
  return gente;
}

/** Todo el directorio, sin correos ni teléfonos, en memoria diez minutos. */
export async function genteLibre(admin) {
  if (memoria && Date.now() - memoria.cuando < CADUCA_MS) return memoria.gente;
  if (!pendiente) {
    pendiente = montar(admin)
      .then((gente) => {
        memoria = { cuando: Date.now(), gente };
        return gente;
      })
      .finally(() => {
        pendiente = null;
      });
  }
  return pendiente;
}

// Reparte por turnos: una de cada grupo, luego otra… Dentro de cada grupo se
// vuelve a repartir por la clave siguiente.
function porTurnos(lista, claves, tope) {
  if (!claves.length) return lista.slice(0, tope);
  const [clave, ...resto] = claves;
  const grupos = new Map();
  for (const x of lista) {
    const k = clave(x) || '';
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(x);
  }
  const colas = [...grupos.values()].map((g) => porTurnos(g, resto, tope));
  const salida = [];
  for (let i = 0; salida.length < tope && colas.some((c) => i < c.length); i += 1) {
    for (const c of colas) if (i < c.length && salida.length < tope) salida.push(c[i]);
  }
  return salida;
}

/** Las primeras de una lista: con foto o logo primero, y variadas. Nadie sale dos veces. */
export function muestra(lista, cuantas = LIBRE_FILAS) {
  const orden = (x) => {
    const i = ORDEN_NIVELES.indexOf(x.nivel);
    return i < 0 ? 99 : i;
  };
  // Los eurodiputados españoles, antes: son los que aquí se reconocen.
  const lejos = (x) => (x.nivel === 'Parlamento Europeo' && x.pais !== 'ES' ? 1 : 0);
  const sin = (x) => (x.propio || x.general ? 0 : 1);
  const ordenada = [...lista].sort((a, b) => orden(a) - orden(b) || lejos(a) - lejos(b) || sin(a) - sin(b)); // estable: respeta el orden de cargo
  const claves = [(x) => x.nivel, (x) => x.institucion, (x) => x.unidad];
  const vistos = new Set();
  const salida = [];
  for (const grupo of [ordenada.filter((x) => x.foto || x.logo), ordenada.filter((x) => !x.foto && !x.logo)]) {
    // El doble, por si hay repetidos que quitar.
    for (const x of porTurnos(grupo, claves, cuantas * 2)) {
      if (salida.length >= cuantas) return salida;
      if (vistos.has(x.quien)) continue;
      vistos.add(x.quien);
      salida.push(x);
    }
  }
  return salida;
}

/** filtros: { bloque, niveles, instituciones, areas, q } → { total, filas } */
export function filtrarLibre(gente, { bloque = 'instituciones', niveles = [], instituciones = [], areas = [], q = '' }) {
  const palabras = plano(q).split(/\s+/).filter(Boolean).slice(0, 8);
  const ni = new Set(niveles);
  const ins = new Set(instituciones);
  const ar = new Set(areas);
  const lista = gente.filter(
    (x) =>
      (bloque === 'todas' || x.bloque === bloque) &&
      (!ni.size || ni.has(x.nivel)) &&
      (!ins.size || ins.has(x.institucion)) &&
      (!ar.size || ar.has(x.area)) &&
      palabras.every((p) => x.busca.includes(p))
  );
  return { total: lista.length, filas: muestra(lista) };
}

/** Lo que se puede elegir en los filtros, con el número de personas. */
export function opcionesLibre(gente) {
  const bloques = Object.fromEntries(BLOQUES.map((b) => [b.value, 0]));
  const instituciones = new Map();
  const areas = new Map();
  for (const x of gente) {
    bloques[x.bloque] += 1;
    bloques.todas += 1;
    if (x.institucion) {
      const k = `${x.nivel}|${x.institucion}`;
      const ya = instituciones.get(k);
      if (ya) ya.n += 1;
      else instituciones.set(k, { v: x.institucion, b: x.bloque, l: x.nivel, n: 1 });
    }
    if (x.area) {
      const k = `${x.bloque}|${x.area}`;
      if (!areas.has(k)) areas.set(k, { v: x.area, b: x.bloque });
    }
  }
  return { bloques, instituciones: [...instituciones.values()], areas: [...areas.values()] };
}

/** Lo que viaja al navegador de cada persona. */
export const paraEnsenar = (x) => ({
  id: x.id,
  nombre: x.nombre,
  cargo: x.cargo,
  unidad: x.unidad,
  institucion: x.institucion,
  nivel: x.nivel,
  foto: x.foto,
  logo: x.logo,
  tiene: { propio: x.propio, general: x.general, telefono: x.telefono },
});
