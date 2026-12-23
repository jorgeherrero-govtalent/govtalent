// =====================================================================
// La Base de datos para quien no tiene el Directorio (19-12-2026).
// Solo servidor. La usan /api/contactos/libre y /api/contactos/prueba.
//
// Enseña personas reales, pero pocas: las LIBRE_FILAS primeras de cada
// filtro. De entrada, los perfiles que busca quien trabaja en asuntos
// públicos (PERFILES, elegidos con Jorge el 19-12-2026), con o sin foto, y
// no ministros. El correo y el teléfono no salen de aquí: solo si existen.
// =====================================================================

import { clasificar } from '@/lib/directorioBloques';
import { SECCIONES, seccionDe } from '@/lib/directorioSecciones';
import { fotosDelDirectorio } from '@/lib/fotosDirectorio';
import { LEGISLATURA } from '@/lib/legislatura';

// La legislatura de los contactos del Congreso y el Senado que trae la Agenda
// de la Comunicación. Mientras sea anterior a la vigente, sus presidencias,
// portavoces y jefes de prensa de grupo no se enseñan aquí: son de la otra.
// Al cargar la Agenda nueva, cambiarla.
const AGENDA_CORTES = 'XV';
const AGENDA_VIEJA = AGENDA_CORTES !== LEGISLATURA.romana;

// Seis por sección (Jorge, 19-12-2026). «Todo», sin filtros, enseña las dos
// primeras de cada una.
export const LIBRE_FILAS = 6;
const LIBRE_TODO = 2;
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
  [/^consejo de transparencia y buen gobierno/, 'Consejo de Transparencia y Buen Gobierno'],
  // Las direcciones de instrucción de la CNMC vienen como unidad suelta.
  [/^direccion de (competencia|energia|telecomunicaciones y del sector audiovisual|transportes y del sector postal)$/, 'CNMC Comisión Nacional de los Mercados y la Competencia'],
];
// Lo que va en la pestaña «Reguladores». La Dirección General de Inteligencia
// Artificial, a petición de Jorge: la agencia (AESIA) no está en el directorio.
const ES_REGULADOR = /^(cnmc|cnmv) |^banco de espana$|^consejo de seguridad nuclear$|^agencia espanola de proteccion de datos|^consejo de transparencia y buen gobierno$|^autoridad independiente de responsabilidad fiscal|\(frob\)$/;
const UNIDAD_IA = /^direccion general de inteligencia artificial/;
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

// Los logos por nombre de organización. Una misma institución puede tener
// varias filas (la sede, una dependencia): manda la primera.
async function logosDeOrganizaciones(admin) {
  const { data, error } = await admin.from('directorio_entidades').select('organizacion, logo_url').eq('activo', true).not('logo_url', 'is', null).order('id').limit(1000);
  if (error) throw new Error(error.message);
  const logos = new Map();
  for (const e of data || []) {
    const k = claveLogo(e.organizacion);
    if (!logos.has(k)) logos.set(k, e.logo_url);
  }
  return logos;
}
// «Ministerio Economía, Comercio…» y «Ministerio de Economía, Comercio…»;
// la oficina en España del Parlamento Europeo lleva el logo del Parlamento.
const claveLogo = (n) => plano(n).replace(/^ministerio (de la|de|del|para la) /, 'ministerio ').replace(/ y portavoz del gobierno$/, '').replace(/^parlamento europeo\..*/, 'parlamento europeo');

// Los asesores y los senadores no tienen foto: llevan el logo de su grupo.
const GRUPOS = [/popular/, /socialista/, /\bvox\b/, /sumar/, /republicano/, /junts/, /eaj-pnv|grupo parlamentario vasco/, /bildu/];
async function logosDeGrupos(admin) {
  const { data, error } = await admin.from('parliamentary_groups').select('name, logo_url, active').not('logo_url', 'is', null).order('active', { ascending: false });
  if (error) throw new Error(error.message);
  const de = GRUPOS.map((re) => (data || []).find((g) => re.test(plano(g.name)))?.logo_url || null);
  return (texto) => {
    const i = GRUPOS.findIndex((re) => re.test(texto));
    return i < 0 ? null : de[i];
  };
}

// El cargo en la Mesa del Congreso, por diputado: en el directorio consta
// solo «Diputado». «Vicepresidenta Primera» → «Vicepresidenta primera del Congreso».
async function mesaDelCongreso(admin) {
  const { data, error } = await admin.from('es_committee_people').select('deputy_id, cargo').eq('committee_slug', 'mesa-del-congreso').eq('legislature_code', LEGISLATURA.romana).is('fecha_baja', null);
  if (error) throw new Error(error.message);
  return new Map((data || []).filter((m) => m.deputy_id).map((m) => [`es-legislativo:${m.deputy_id}`, `${m.cargo[0]}${m.cargo.slice(1).toLowerCase()} del Congreso`]));
}

async function montar(admin) {
  const { count, error } = await admin.from('directorio_pro_mat').select('id', { count: 'exact', head: true });
  if (error) throw new Error(error.message);
  const trozos = Array.from({ length: Math.ceil((count || 0) / BLOQUE) }, (_, i) => admin.rpc('directorio_pro_bloque', { p_desde: i * BLOQUE, p_cuantos: BLOQUE }));
  // Sin fotos o sin logos la tabla sale igual, con iniciales.
  const [fotos, logos, logoDeGrupo, mesa, ...bloques] = await Promise.all([
    fotosDelDirectorio(admin).catch(() => ({})),
    logosDeOrganizaciones(admin).catch(() => new Map()),
    logosDeGrupos(admin).catch(() => () => null),
    mesaDelCongreso(admin).catch(() => new Map()),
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
      if (mesa.has(f.id)) f.cargo = mesa.get(f.id);
      let [, nivel] = clasificar(f);
      f.institucion = institucionDe(f);
      const instPlana = plano(f.institucion);
      const unidadPlana = plano(f.unidad);
      const seccion = seccionDe(nivel, ES_REGULADOR.test(instPlana) || (f.jurisdiccion === 'España' && nivel === 'Administración General del Estado' && UNIDAD_IA.test(unidadPlana))) || (['congreso de los diputados', 'senado'].includes(instPlana) ? 'cortes' : null);
      // Un regulador no es «Administración General del Estado», ni el Senado
      // una fila suelta de la Agenda.
      if (ES_REGULADOR.test(instPlana)) nivel = 'Otros organismos públicos';
      else if (seccion === 'cortes') nivel = instPlana === 'senado' ? 'Senado' : 'Congreso de los Diputados';
      gente.push({
        id: f.id,
        nombre: f.nombre,
        cargo: (f.cargo || '').replace(/ (de|en|at) @\S+$/, '') || null,
        unidad: f.unidad || null,
        institucion: f.institucion || null,
        area: f.area || null,
        pais: f.pais || null,
        seccion,
        nivel,
        foto: fotos[f.id] || null,
        logo: (seccion === 'cortes' ? logoDeGrupo(`${unidadPlana} ${plano(f.cargo)}`) : null) || logos.get(claveLogo(f.institucion)) || null,
        propio: !!f.email,
        general: !!f.email_unidad,
        telefono: !!f.telefono,
        cat: f.categoria_unidad || '',
        cargoPlano: plano(f.cargo),
        instPlana,
        unidadPlana,
        busca: plano(`${f.nombre} ${f.cargo || ''} ${f.unidad || ''} ${f.institucion || ''}`),
        quien: plano(f.nombre).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').sort().join(' '),
      });
    }
  }
  if (!AGENDA_VIEJA) {
    marcarPortavoces(gente);
    return gente;
  }
  return sinAgendaVieja(gente);
}

// Fuera los cargos de la legislatura anterior. Si alguien sigue presidiendo su
// Cámara, su fila de la Agenda (con el contacto) se queda y sobra la otra.
function sinAgendaVieja(gente) {
  const presiden = new Map(gente.filter((x) => x.seccion === 'cortes' && !x.id.startsWith('agenda:') && /^president[ea] del (congreso|senado)$/.test(x.cargoPlano)).map((x) => [x.quien, x]));
  const sobran = new Set();
  for (const x of gente) {
    if (x.seccion !== 'cortes' || !x.id.startsWith('agenda:')) continue;
    if (/^portavoces de los grupos/.test(x.unidadPlana)) sobran.add(x);
    else if (/^president[ea]$/.test(x.cargoPlano)) {
      const y = presiden.get(x.quien);
      if (y) {
        x.cargo = y.cargo;
        x.cargoPlano = y.cargoPlano;
        x.foto = x.foto || y.foto;
        sobran.add(y);
      } else sobran.add(x);
    }
  }
  return gente.filter((x) => !sobran.has(x));
}

// Los portavoces de los grupos del Congreso salen en la Agenda sin foto y con
// el nombre corto («Patxi López»); su ficha de diputado es la que enseñamos.
function marcarPortavoces(gente) {
  const nombres = gente.filter((x) => x.id.startsWith('agenda:') && x.instPlana === 'congreso de los diputados' && /^portavoz/.test(x.cargoPlano)).map((x) => ({ partes: x.quien.split(' '), cargo: x.cargo }));
  for (const x of gente) {
    if (!x.id.startsWith('es-legislativo:')) continue;
    const suyo = new Set(x.quien.split(' '));
    const n = nombres.find((y) => y.partes.every((p) => suyo.has(p)));
    if (n) {
      x.portavoz = true;
      x.cargo = n.cargo;
    }
  }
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
const en = (cat, inst, ...cargos) => cargos.map((c) => (x) => x.cat === cat && inst.test(x.instPlana) && c.test(x.cargoPlano));
const enInst = (inst, ...cargos) => cargos.map((c) => (x) => inst.test(x.instPlana) && c.test(x.cargoPlano));
const cargo = (c) => (x) => c.test(x.cargoPlano);
// Mesa del Congreso o del Senado. El Senado no publica correos: valen sin contacto.
const camara = (cual, c) => {
  const regla = (x) => x.seccion === 'cortes' && x.cargoPlano.endsWith(` del ${cual}`) && c.test(x.cargoPlano);
  return [regla, Object.assign((x) => regla(x), { sinContacto: true })];
};
const comisario = (c) => (x) => x.cat === 'comisario' && c.test(x.cargoPlano);
// Quien no va en la muestra aunque cumpla la regla (Jorge, 19-12-2026).
const FUERA = /^esteban gonzalez pons$/;
const eurodiputado = (grupo) => (x) => x.cat === 'grupo_politico' && x.pais === 'ES' && x.unidad === grupo && !FUERA.test(x.quien);
const asistente = (grupo) => (x) => x.cat === 'asistente_eurodiputado' && x.pais === 'ES' && x.unidad?.startsWith('Equipo de') && x.unidad.endsWith(`(${grupo})`);

// Cada hueco es una regla o varias, de más a menos preferida. Las dos
// primeras de cada sección son las que abren «Todo».
const PERFILES = {
  // Desde la XVI (Jorge, 23-12-2026), las Mesas nuevas de las dos Cámaras.
  // Los grupos y sus asesores volverán cuando se constituyan y se nombren.
  cortes: [
    camara('congreso', /^president/),
    camara('senado', /^president/),
    camara('congreso', /^vicepresident[ea] primer/),
    camara('senado', /^vicepresident[ea] primer/),
    camara('congreso', /^vicepresident[ea] (segund|tercer)/),
    camara('senado', /^vicepresident[ea] segund/),
  ],
  ue: [
    [comisario(/transicion l/), comisario(/./)],
    eurodiputado('PPE'),
    eurodiputado('S&D'),
    [comisario(/economia y productividad/), comisario(/./)],
    asistente('PPE'),
    [(x) => x.nivel === 'Comisión Europea' && /^direct\S* general$/.test(x.cargoPlano)],
  ],
  gobierno: [
    [cargo(/^secretari[oa] de estado de politica territorial/), cargo(/^secretari[oa] de estado/)],
    [...en('ministerio', /agricultura/, GABINETE), cargo(GABINETE)],
    enInst(/^presidencia del gobierno/, /^secretari[oa] general de politica nacional/, /^secretari[oa] general/, /^director/),
    cargo(/^subsecretari[oa]/),
    [cargo(/^secretari[oa] de estado de ciencia/), cargo(/^secretari[oa] de estado/)],
    enInst(/^presidencia del gobierno/, /^secretari[oa] de estado de comunicacion/, /^secretari[oa] de estado/, /^director/),
  ],
  reguladores: [
    enInst(/^cnmc/, /^director\S* de competencia/, COMUNICACION),
    enInst(/^banco de espana/, /^(responsable|director|directora|jefe|jefa).*comunicacion/, COMUNICACION),
    [(x) => UNIDAD_IA.test(x.unidadPlana) && /^director/.test(x.cargoPlano)],
    enInst(/^consejo de seguridad nuclear/, COMUNICACION),
    enInst(/responsabilidad fiscal/, /^president/),
    enInst(/^consejo de transparencia/, GABINETE, COMUNICACION),
  ],
  organizaciones: [
    en('patronal', /^ceoe \(/, /asuntos publicos/, INSTITUCIONAL),
    en('corporacion_derecho_publico', /^camara de comercio de espana/, GABINETE, /^direct/),
    en('patronal', /^asociacion espanola de banca/, /^president/, COMUNICACION),
    en('patronal', /^farmaindustria/, INSTITUCIONAL, COMUNICACION),
    en('corporacion_derecho_publico', /^consejo general de la abogacia/, COMUNICACION),
    en('patronal', /^asociacion empresarial eolica/, INSTITUCIONAL, COMUNICACION),
  ],
};

// Quien completa una sección si falta algún perfil.
const UTIL = /gabinete|comunicacion|prensa|institucional|asuntos publicos|regula|asesor|portavoz|director\S* general/;
const contactable = (x) => x.propio || x.general || x.telefono;

function mejor(gente, regla, usadas) {
  const reglas = Array.isArray(regla) ? regla : [regla];
  for (const r of reglas) {
    const c = gente.filter((x) => (r.sinContacto || contactable(x)) && !usadas.has(x.quien) && r(x));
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
export function muestra(lista, { entrada = false, seccion = 'todas', cuantas = LIBRE_FILAS } = {}) {
  if (entrada && seccion === 'todas') {
    const partes = Object.keys(PERFILES).map((b) => muestra(lista.filter((x) => x.seccion === b), { entrada, seccion: b, cuantas: LIBRE_TODO }));
    return Array.from({ length: LIBRE_TODO }, (_, i) => partes.map((p) => p[i])).flat().filter(Boolean);
  }
  const salida = [];
  const usadas = new Set();
  const poner = (x) => {
    usadas.add(x.quien);
    salida.push(x);
  };
  if (entrada) {
    for (const regla of PERFILES[seccion]) {
      if (salida.length >= cuantas) break;
      const x = mejor(lista, regla, usadas);
      if (x) poner(x);
    }
  }
  if (salida.length >= cuantas) return salida;
  const puesto = (x) => (contactable(x) ? 0 : 2) + (entrada && !UTIL.test(x.cargoPlano) ? 1 : 0);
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

/** filtros: { bloque (la sección), niveles, instituciones, areas, q } → { total, filas } */
export function filtrarLibre(gente, { bloque = 'todas', niveles = [], instituciones = [], areas = [], q = '' }) {
  const palabras = plano(q).split(/\s+/).filter(Boolean).slice(0, 8);
  const ni = new Set(niveles);
  const ins = new Set(instituciones);
  const ar = new Set(areas);
  const lista = gente.filter(
    (x) =>
      (bloque === 'todas' || x.seccion === bloque) &&
      (!ni.size || ni.has(x.nivel)) &&
      (!ins.size || ins.has(x.institucion)) &&
      (!ar.size || ar.has(x.area)) &&
      palabras.every((p) => x.busca.includes(p))
  );
  const entrada = !palabras.length && !ni.size && !ins.size && !ar.size;
  return { total: lista.length, filas: muestra(lista, { entrada, seccion: bloque }) };
}

/** Lo que se puede elegir en los filtros, con el número de personas. */
export function opcionesLibre(gente) {
  const bloques = Object.fromEntries(SECCIONES.map((b) => [b.value, 0]));
  const instituciones = new Map();
  const areas = new Map();
  for (const x of gente) {
    if (x.seccion) bloques[x.seccion] += 1;
    bloques.todas += 1;
    if (x.institucion) {
      const k = `${x.seccion}|${x.nivel}|${x.institucion}`;
      const ya = instituciones.get(k);
      if (ya) ya.n += 1;
      else instituciones.set(k, { v: x.institucion, b: x.seccion, l: x.nivel, n: 1 });
    }
    if (x.area) {
      const k = `${x.seccion}|${x.area}`;
      if (!areas.has(k)) areas.set(k, { v: x.area, b: x.seccion });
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
