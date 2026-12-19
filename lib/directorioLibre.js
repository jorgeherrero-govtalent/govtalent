// =====================================================================
// La Base de datos para quien no tiene el Directorio (19-12-2026).
// Solo servidor. La usan /api/contactos/libre y /api/contactos/prueba.
//
// Enseña personas reales, pero pocas: las LIBRE_FILAS primeras de cada
// filtro. De entrada, los perfiles que busca quien trabaja en asuntos
// públicos (PERFILES, elegidos con Jorge el 19-12-2026), con o sin foto, y
// no ministros. El correo y el teléfono no salen de aquí: solo si existen.
// =====================================================================

import { clasificar, BLOQUES } from '@/lib/directorioBloques';
import { fotosDelDirectorio } from '@/lib/fotosDirectorio';

// Seis por sección (Jorge, 19-12-2026). «Todo», sin filtros, junta las de las tres.
export const LIBRE_FILAS = 6;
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

// Cómo se nombra aquí cada institución. Los reguladores cuelgan en la fuente
// del ministerio al que están adscritos, y las diputaciones y ayuntamientos
// traen solo el nombre de la provincia o la ciudad.
const REGULADORES = [
  [/^comision nacional de los mercados y la competencia/, 'CNMC Comisión Nacional de los Mercados y la Competencia'],
  [/^comision nacional del mercado de valores/, 'CNMV Comisión Nacional del Mercado de Valores'],
  [/^banco de espana/, 'Banco de España'],
  [/^consejo de seguridad nuclear/, 'Consejo de Seguridad Nuclear'],
  [/^agencia espanola de proteccion de datos/, 'Agencia Española de Protección de Datos (AEPD)'],
];
const LOCALES = { 'Diputaciones Provinciales': 'Diputación de', 'Diputaciones Forales': 'Diputación Foral de' };
function institucionDe(f) {
  if (f.categoria_unidad === 'local' && f.institucion) {
    const tipo = LOCALES[f.unidad] || (String(f.unidad || '').startsWith('Ayuntamientos') ? 'Ayuntamiento de' : null);
    if (tipo) return `${tipo} ${f.institucion}`;
  }
  if (f.jurisdiccion === 'España' && f.unidad) {
    const u = plano(f.unidad);
    const r = REGULADORES.find(([re]) => re.test(u));
    if (r) return r[1];
  }
  return f.institucion || null;
}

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
      // Personas sueltas que entraron al buscar el correo de alguien concreto:
      // no son parte del directorio institucional (AP institute, una fundación…).
      if (String(f.id).startsWith('fuente:') && !f.categoria_unidad) continue;
      const [bloque, nivel] = clasificar(f);
      f.institucion = institucionDe(f);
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
        cat: f.categoria_unidad || '',
        cargoPlano: plano(f.cargo),
        instPlana: plano(f.institucion),
        unidadPlana: plano(f.unidad),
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

// Los perfiles de la muestra, en el orden en que salen. Son reglas y no
// nombres: si alguien cambia de puesto, entra quien lo sustituya.
//   inst, unidad, cargo: lo que tiene que cumplir (texto sin acentos).
const GABINETE = /^(director|directora|jefe|jefa) (de|del) gabinete/;
const COMUNICACION = /comunicacion|prensa/;
const INSTITUCIONAL = /institucional|asuntos publicos|regula/;
const diputado = (inst, unidad) => (x) => x.id.startsWith('ccaa-legislativo:') && inst.test(x.instPlana) && unidad.test(x.unidadPlana);
const eurodiputado = (grupo) => (x) => x.cat === 'grupo_politico' && x.pais === 'ES' && x.unidad === grupo;
const asistente = (grupo) => (x) => x.cat === 'asistente_eurodiputado' && x.pais === 'ES' && x.unidad?.startsWith('Equipo de') && x.unidad.endsWith(`(${grupo})`);
const en = (cat, inst, ...cargos) => cargos.map((c) => (x) => x.cat === cat && inst.test(x.instPlana) && c.test(x.cargoPlano));
const enInst = (inst, ...cargos) => cargos.map((c) => (x) => inst.test(x.instPlana) && c.test(x.cargoPlano));

// Cada hueco es una regla o varias, de más a menos preferida.
const PERFILES = {
  instituciones: [
    en('ministerio', /agricultura/, GABINETE),
    enInst(/^cnmc/, /^director\S* de comunicacion/, COMUNICACION),
    diputado(/asamblea de la comunidad de madrid/, /popular/),
    eurodiputado('S&D'),
    en('local', /^diputacion de malaga$/, COMUNICACION),
    asistente('PPE'),
    // Por si falta alguno de los anteriores.
    enInst(/^banco de espana/, /^(responsable|director|directora|jefe|jefa).*comunicacion/),
    diputado(/parlamento de andalucia/, /socialista/),
  ],
  organizaciones: [
    en('patronal', /^ceoe \(/, /asuntos publicos/, INSTITUCIONAL),
    en('sociedad_estatal', /^aena/, /prensa/, COMUNICACION),
    en('patronal', /aelec/, /regulatory|regula/),
    en('patronal', /^farmaindustria/, INSTITUCIONAL, COMUNICACION),
    en('sociedad_estatal', /loterias/, INSTITUCIONAL),
    en('patronal', /digitales\)/, /asuntos publicos|regula/),
  ],
  medios: [
    en('prensa', /^cinco dias/, /^director/),
    en('sindicato', /ugt/, /comunicacion/),
    en('radio_tv', /rtve/, /^director/),
    en('ong', /^cruz roja/, COMUNICACION),
    en('prensa', /^europa press/, /informacion/),
    en('organismo_internacional', /^parlamento europeo/, /^director/),
  ],
};

// Altos cargos políticos: se pueden buscar y filtrar, pero no abren la muestra.
const POLITICO = /^(ministr|president[ea] del gobierno|vicepresident\S* (\S+ )?del gobierno)|comisari[oa] europe|comision europea$|^alta representante/;
const UTIL = /gabinete|comunicacion|prensa|institucional|asuntos publicos|regula|asesor|portavoz|director\S* general/;
const contactable = (x) => x.propio || x.general || x.telefono;

function mejor(gente, regla, usadas) {
  const reglas = Array.isArray(regla) ? regla : [regla];
  for (const r of reglas) {
    const c = gente.filter((x) => contactable(x) && !usadas.has(x.quien) && r(x));
    // Con correo propio y, a igualdad, con foto.
    if (c.length) return c.reduce((a, b) => ((b.propio ? 2 : 0) + (b.foto ? 1 : 0) > (a.propio ? 2 : 0) + (a.foto ? 1 : 0) ? b : a));
  }
  return null;
}

/**
 * Las primeras de una lista. Sin filtros (entrada), los perfiles elegidos y,
 * para completar, gente útil de instituciones distintas. Con filtros, el
 * orden de cargo, alternando unidades. Nadie sale dos veces.
 */
export function muestra(lista, { entrada = false, bloque = 'todas', cuantas = LIBRE_FILAS } = {}) {
  if (entrada && bloque === 'todas') {
    const partes = Object.keys(PERFILES).map((b) => muestra(lista.filter((x) => x.bloque === b), { entrada, bloque: b, cuantas }));
    return Array.from({ length: cuantas }, (_, i) => partes.map((p) => p[i])).flat().filter(Boolean);
  }
  const salida = [];
  const usadas = new Set();
  const poner = (x) => {
    usadas.add(x.quien);
    salida.push(x);
  };
  if (entrada) {
    for (const regla of PERFILES[bloque]) {
      if (salida.length >= cuantas) break;
      const x = mejor(lista, regla, usadas);
      if (x) poner(x);
    }
  }
  if (salida.length >= cuantas) return salida;
  const puesto = (x) => (contactable(x) ? 0 : 2) + (entrada && (POLITICO.test(x.cargoPlano) || !UTIL.test(x.cargoPlano)) ? 1 : 0);
  const puestos = new Map(lista.map((x) => [x, puesto(x)]));
  const ordenada = [...lista].sort((a, b) => puestos.get(a) - puestos.get(b)); // estable: respeta el orden de cargo
  for (const p of [0, 1, 2, 3]) {
    const grupo = ordenada.filter((x) => puestos.get(x) === p && !usadas.has(x.quien));
    for (const x of porTurnos(grupo, [(y) => y.nivel, (y) => y.institucion, (y) => y.unidad], cuantas * 2)) {
      if (salida.length >= cuantas) return salida;
      if (!usadas.has(x.quien)) poner(x);
    }
  }
  return salida;
}

/** Sin bloque se entra por «Todo»: los perfiles elegidos son de los tres. filtros: { bloque, niveles, instituciones, areas, q } → { total, filas } */
export function filtrarLibre(gente, { bloque = 'todas', niveles = [], instituciones = [], areas = [], q = '' }) {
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
  const entrada = !palabras.length && !ni.size && !ins.size && !ar.size;
  return { total: lista.length, filas: muestra(lista, { entrada, bloque }) };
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
