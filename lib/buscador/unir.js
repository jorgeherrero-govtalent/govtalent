// =====================================================================
// Buscador unificado, paso 3: una sola lista con lo de dentro y lo de
// fuera, sin repetidos. Todo aquí es puro: ni base de datos ni red.
//
// Regla: ante la duda, dos personas NO son la misma. Un repetido molesta;
// juntar a dos personas distintas da un dato falso.
// =====================================================================

import { palabras, nombreNatural, dominioPropio } from '../fuentes/comparar.js';
import { unificarLugares, nombreInstitucion } from '../lugares.js';

// Palabras que no distinguen a una organización de otra.
const GENERICAS = new Set([
  'grupo', 'group', 'espana', 'spain', 'iberia', 'sa', 'sl', 'slu', 'sau', 'inc', 'ltd', 'corporation', 'company', 'holding', 'global', 'international', 'internacional',
  'banco', 'bank', 'fundacion', 'asociacion', 'confederacion', 'federacion', 'ministerio', 'instituto', 'camara', 'comercio', 'consejo', 'general', 'nacional', 'espanola', 'espanol', 'provincial', 'foral', 'insular', 'excmo', 'excelentisimo',
]);

/**
 * ¿La misma persona, solo por el nombre? Mismo nombre de pila y apellidos
 * compatibles. Si uno de los dos trae un solo apellido, no vale que coincida
 * con el SEGUNDO del otro: «Óscar Díaz» no es «Óscar Hernández Díaz».
 */
export function mismaPersona(a, b) {
  const x = palabras(nombreNatural(a));
  const y = palabras(nombreNatural(b));
  if (x.length < 2 || y.length < 2 || x[0] !== y[0]) return false;
  const [corto, largo] = x.length <= y.length ? [x.slice(1), y.slice(1)] : [y.slice(1), x.slice(1)];
  if (!corto.every((w) => largo.includes(w))) return false;
  return !(corto.length === 1 && largo.length >= 2 && largo.indexOf(corto[0]) === largo.length - 1);
}

// «Ajuntament de València» y «Ayuntamiento de Valencia» son el mismo sitio.
const TIPO_LOCAL = { ajuntament: 'ayuntamiento', concello: 'ayuntamiento', udala: 'ayuntamiento', ayto: 'ayuntamiento', diputacio: 'diputacion', deputacion: 'diputacion', aldundia: 'diputacion', consell: 'consejo' };

/** ¿La misma organización? Las palabras que la distinguen, todas las de la más corta. */
export function mismaCasa(a, b) {
  const propias = (t) => {
    const todas = [...new Set(palabras(unificarLugares(t)).map((w) => TIPO_LOCAL[w] || w))];
    const buenas = todas.filter((w) => !GENERICAS.has(w));
    return buenas.length ? buenas : todas;
  };
  const x = propias(a);
  const y = propias(b);
  if (!x.length || !y.length) return false;
  // El Banco Santander no es el Ayuntamiento de Santander.
  if (['ayuntamiento', 'diputacion', 'cabildo'].some((w) => x.includes(w) !== y.includes(w))) return false;
  const [corto, largo] = x.length <= y.length ? [x, y] : [y, x];
  return corto.every((w) => largo.includes(w));
}

const enlaceLimpio = (u) => {
  const m = String(u || '').match(/linkedin\.com\/in\/([^/?#]+)/i);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]).toLowerCase();
  } catch {
    return m[1].toLowerCase();
  }
};

const esMisma = (a, b) => {
  const ea = enlaceLimpio(a.linkedin);
  if (ea && ea === enlaceLimpio(b.linkedin)) return true;
  if (a.email && b.email && a.email.toLowerCase() === b.email.toLowerCase()) return mismaPersona(a.nombre, b.nombre);
  return mismaPersona(a.nombre, b.nombre) && mismaCasa(a.organizacion, b.organizacion);
};

const PUBLICOS = new Set(['ejecutivo', 'legislativo', 'autonómico', 'local', 'sector público', 'institucional', 'diplomático', 'órganos UE', 'internacional']);

/** Fila del directorio → forma común. */
export function deDentro(f) {
  return {
    origenes: ['GovTalent'],
    id: f.id,
    nombre: nombreNatural(f.nombre),
    cargo: f.cargo || null,
    unidad: f.unidad || null,
    organizacion: nombreInstitucion(f),
    institucion: f.institucion || null,
    tipo: f.tipo_institucion || null,
    sector: null,
    ubicacion: f.localidad || f.provincia || null,
    email: f.email || null,
    telefono: f.telefono || null,
    linkedin: null,
    web: null,
    idFuera: null,
  };
}

/** Persona de un proveedor → forma común. */
export function deFuera(p) {
  return {
    origenes: ['Perfil profesional'],
    id: null,
    nombre: nombreNatural(p.nombre),
    cargo: p.cargo || null,
    titular: p.titular || null,
    unidad: null,
    organizacion: p.organizacion || null,
    tipo: null,
    sector: p.sector || null,
    ubicacion: p.ubicacion || null,
    email: null,
    telefono: null,
    linkedin: p.linkedin || null,
    web: p.web || null,
    idFuera: p.id ?? null,
  };
}

/** Junta dos fichas de la misma persona. En un cargo público manda la fuente
 *  oficial; en lo demás, el cargo del perfil, que está más al día. */
function juntar(dentro, fuera) {
  const oficial = PUBLICOS.has(dentro.tipo);
  const r = { ...dentro, origenes: [...new Set([...dentro.origenes, ...fuera.origenes])] };
  for (const k of ['sector', 'ubicacion', 'linkedin', 'web', 'idFuera', 'email', 'telefono', 'unidad', 'cargo', 'organizacion', 'titular']) r[k] = r[k] ?? fuera[k];
  if (!oficial && fuera.cargo && fuera.cargo !== dentro.cargo) {
    r.cargo = fuera.cargo;
    r.cargoEnGovTalent = dentro.cargo;
  }
  return r;
}

/** Una lista con las dos, sin repetidos ni dentro de cada una ni entre ellas. */
export function unir(dentro, fuera) {
  const salida = [];
  for (const p of [...dentro, ...fuera]) {
    if (!p.nombre) continue;
    const i = salida.findIndex((q) => esMisma(q, p));
    if (i < 0) salida.push(p);
    else if (salida[i].id && !p.id) salida[i] = juntar(salida[i], p);
    else for (const k of Object.keys(p)) if (k !== 'origenes' && salida[i][k] == null) salida[i][k] = p[k];
  }
  return salida;
}

const sinTildes = (t) => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const SOCIO = /\b(socio|socia|partner|fundador|fundadora|founder|owner|managing director|ceo|consejer[oa] delegad[oa]|director[a]? general)\b/;
const mismoSector = (p, plan) => !!p.sector && plan.sectores.some((s) => sinTildes(p.sector).includes(sinTildes(s)) || sinTildes(s).includes(sinTildes(p.sector)));

// Despachos y consultoras: donde trabaja un socio de una firma especializada.
const SERVICIOS = /consult|legal services|law practice|public relations|government relations|public policy|strategic management/;

/** ¿Socio o dueño de una empresa? «Socio» de una asociación es un afiliado, y
 *  «business partner» es un puesto. */
export function esSocio(p) {
  const cargo = sinTildes(p.cargo);
  if (!SOCIO.test(cargo) || /\b(business|hr|people) partner\b/.test(cargo)) return false;
  const afiliado = /\b(socio|socia)\b/.test(cargo) && !/fundador|director|gerente/.test(cargo);
  return !(afiliado && /\b(asociacion|associacio|association|colegio|col.legi|club|sociedad espanola|fundacion)\b/.test(sinTildes(p.organizacion)));
}

/** Web de una administración, de aquí o de fuera: gob.es, gob.ve, gov.uk… */
export function webPublica(web) {
  const host = String(web || '').toLowerCase().replace(/^[a-z]+:\/\//, '').split(/[/?#:]/)[0];
  return /(^|\.)(gob|gov|gub|gouv)(\.[a-z]{2})?$/.test(host);
}

/**
 * ¿Su puesto PRINCIPAL cumple lo pedido? El proveedor encuentra a la persona
 * por cualquiera de sus puestos actuales, pero enseña el principal: quien
 * tiene una vocalía en una asociación y trabaja en una constructora, fuera.
 */
export function encajaFuera(p, plan) {
  if (plan.persona) return !webPublica(p.web);
  if (!plan.local?.length && webPublica(p.web)) return false;
  if (plan.empresas.length) return plan.empresas.some((e) => mismaCasa(e, p.organizacion));
  if (!plan.sectores.length) return true;
  // Un «socio» de asociación cumple el sector, pero no es a quien se busca.
  if (plan.socios && SOCIO.test(sinTildes(p.cargo)) && !esSocio(p)) return false;
  return mismoSector(p, plan) || (plan.socios && esSocio(p) && SERVICIOS.test(sinTildes(p.sector)));
}

/** Cargo público según el directorio. */
export const esPublico = (p) => PUBLICOS.has(p.tipo);

const temaDe = (texto, plan) => (plan.especialidad || []).find((t) => ` ${sinTildes(texto).replace(/[^a-z0-9]+/g, ' ')} `.includes(` ${sinTildes(t).replace(/[^a-z0-9]+/g, ' ')} `));

/** Cuánto toca el tema pedido: en el cargo, en el titular o en ninguno. */
const notaTema = (p, plan) => {
  if (!plan.especialidad?.length) return 0;
  if (temaDe(`${p.cargo || ''} ${p.unidad || ''} ${p.cargoEnGovTalent || ''}`, plan)) return 14;
  return temaDe(p.titular, plan) ? 10 : 0;
};

/** Por qué encaja: solo hechos que están en los datos de la persona. */
export function porQue(p, plan) {
  const r = [];
  const pedido = [...plan.funciones, ...plan.cargos].find((f) => sinTildes(p.cargo).includes(sinTildes(f)));
  if (pedido) r.push(`En su cargo: «${pedido}»`);
  const temaEnCargo = temaDe(`${p.cargo || ''} ${p.unidad || ''} ${p.cargoEnGovTalent || ''}`, plan);
  if (temaEnCargo && !pedido?.includes(temaEnCargo)) r.push(`En su cargo: «${temaEnCargo}»`);
  else if (!temaEnCargo && temaDe(p.titular, plan)) r.push(`En su presentación: «${p.titular}»`);
  const empresa = plan.empresas.find((e) => mismaCasa(e, p.organizacion));
  if (empresa) r.push(`Trabaja en ${p.organizacion}`);
  if (!pedido && plan.socios && esSocio(p)) r.push(`Dirige o es socio de ${p.organizacion}`);
  if (mismoSector(p, plan)) r.push(`Sector: ${p.sector}`);
  const zona = plan.zonas.find((z) => sinTildes(p.ubicacion).includes(sinTildes(z)));
  if (zona) r.push(`Zona: ${p.ubicacion}`);
  if (!r.length && p.id) r.push('Cumple la búsqueda en el directorio de GovTalent');
  return r;
}

const DIRECTIVO = /\b(director|directora|directiva|directivo|head|chief|gerente|responsable|jefe|jefa|manager|vp|vice ?president|socio|socia|partner|presidente|presidenta|secretari[oa] general|ceo|cap)\b/;

/** Nivel en una administración local: 3 dirección política o superior, 2 jefe
 *  de servicio o área, 1 sección, 0 unidad y el resto. */
export function rangoLocal(cargo) {
  const c = sinTildes(cargo);
  if (/\b(secci|unidad|unitat|negociado|negociat|grupo)/.test(c)) return /\bsecci/.test(c) ? 1 : 0;
  if (/\b(alcald|president|diputad|diputat|concejal|regidor|director|directora|secretari[oa]? general|interventor|tesorer|gerente|gerencia|coordinador[a]? general)|(jef[ea]|cap) de(l)? gabinet/.test(c)) return 3;
  if (/\b(jef[ea]|cap|responsable)\b/.test(c)) return 2;
  return 0;
}

/** Primero quien más encaja; después, sin que una empresa ocupe toda la lista:
 *  a partir de la tercera persona de la misma, van detrás. */
export function ordenar(personas, plan) {
  const nota = (p) => notaTema(p, plan) + p.porQue.length * 2 + (plan.directivos && DIRECTIVO.test(sinTildes(p.cargo)) ? 2 : 0) + (p.id ? 4 : 0) + (p.email ? 1 : 0) + (p.origenes.length > 1 ? 1 : 0) + (plan.local?.length ? rangoLocal(p.cargo) * 3 : 0);
  const porNota = personas.map((p, i) => ({ p, i, n: nota(p) })).sort((a, b) => b.n - a.n || a.i - b.i);
  const cuantas = new Map();
  const delante = [];
  const detras = [];
  for (const { p } of porNota) {
    const casa = palabras(p.organizacion).filter((w) => !GENERICAS.has(w))[0] || '';
    const n = (cuantas.get(casa) || 0) + 1;
    cuantas.set(casa, n);
    (casa && n > 3 && !plan.empresas.length ? detras : delante).push(p);
  }
  return [...delante, ...detras];
}

const GENERICOS_PAIS = new Set(['es', 'eu', 'io', 'ai', 'co', 'tv', 'me', 'fm', 'cc']);

/**
 * Qué se puede decir de un correo que da el proveedor:
 *   verificado     el proveedor lo da por entregable y nuestro verificador lo confirma
 *   probable       puede ser bueno, pero nadie lo confirma: se avisa
 *   no_encontrado  no hay, no existe o es de otro sitio: no se enseña
 */
export function valorarCorreo({ email, estado, verificador, nombre, web = null, enEspana = true }) {
  if (!email) return { estado: 'no_encontrado', motivo: 'El proveedor no tiene su correo' };
  if (['invalid', 'disposable'].includes(verificador)) return { estado: 'no_encontrado', motivo: 'El correo que da el proveedor no existe' };
  const dominio = email.split('@')[1] || '';
  const tld = dominio.split('.').pop();
  if (enEspana && tld.length === 2 && !GENERICOS_PAIS.has(tld) && dominioPropio(web) !== dominioPropio(dominio)) {
    return { estado: 'no_encontrado', motivo: 'El correo que da el proveedor es de otro país' };
  }
  const local = sinTildes(email.split('@')[0]).replace(/[^a-z]/g, '');
  const suyo = palabras(nombre).slice(1).some((w) => w.length > 2 && local.includes(w));
  if (!suyo) return { estado: 'probable', email, motivo: 'La dirección no lleva su apellido' };
  if (estado === 'DELIVERABLE' && verificador === 'ok') return { estado: 'verificado', email, motivo: 'Existe en el servidor de correo' };
  return { estado: 'probable', email, motivo: verificador === 'catch_all' ? 'Su servidor acepta cualquier dirección: no se puede comprobar' : 'Sin confirmar' };
}
