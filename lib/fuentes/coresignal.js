// =====================================================================
// Conector de Coresignal (API de personas, varias fuentes). Solo servidor.
// Clave en CORESIGNAL_API_KEY.
//
// Contrato común de los conectores de lib/fuentes:
//   hay()                               ¿está configurado?
//   buscarPersonas(filtros, { limite }) → { personas, avisos, cabeceras }
//   buscarPorNombre({ nombre, organizacion }) → { personas }
//   ficha(id)                           → persona completa
// Filtros: { cargos, sectores, pais, empleadosMin, palabrasEmpresa }
// =====================================================================

const API = 'https://api.coresignal.com/cdapi/v2/employee_multi_source';
export const id = 'coresignal';
export const COSTE_FICHA = 20; // créditos por ficha completa, según su página de precios

export const hay = () => !!process.env.CORESIGNAL_API_KEY;

export class ErrorFuente extends Error {
  constructor(mensaje, status) {
    super(mensaje);
    this.status = status;
  }
}

async function pedir(ruta, opciones = {}) {
  const res = await fetch(`${API}${ruta}`, {
    ...opciones,
    headers: { accept: 'application/json', 'Content-Type': 'application/json', apikey: process.env.CORESIGNAL_API_KEY || '' },
    cache: 'no-store',
    signal: AbortSignal.timeout(30000),
  });
  const texto = await res.text();
  let json = null;
  try {
    json = JSON.parse(texto);
  } catch {
    // Se trata abajo: o es un error, o la respuesta no era JSON.
  }
  if (!res.ok) throw new ErrorFuente(`Coresignal respondió ${res.status}: ${texto.slice(0, 200)}`, res.status);
  if (json === null) throw new ErrorFuente('Coresignal no devolvió JSON', res.status);
  const cabeceras = Object.fromEntries([...res.headers].filter(([k]) => /credit|total|rate/i.test(k)));
  return { json, cabeceras };
}

const alguna = (campo, valores) => ({ bool: { should: valores.map((v) => ({ match_phrase: { [campo]: v } })), minimum_should_match: 1 } });

/** Consulta de Elasticsearch: el cargo, el sector y el tamaño tienen que ser del puesto actual. */
export function consulta({ cargos = [], sectores = [], palabrasEmpresa = [], empleadosMin = null, pais = null } = {}) {
  const puesto = [{ term: { 'experience.active_experience': 1 } }];
  if (cargos.length) puesto.push(alguna('experience.position_title', cargos));
  if (sectores.length) puesto.push(alguna('experience.company_industry', sectores));
  if (palabrasEmpresa.length) puesto.push(alguna('experience.company_categories_and_keywords', palabrasEmpresa));
  if (empleadosMin) puesto.push({ range: { 'experience.company_employees_count': { gte: empleadosMin } } });
  const must = [{ nested: { path: 'experience', query: { bool: { must: puesto } } } }];
  if (pais) must.push({ match: { location_country: pais } });
  return { query: { bool: { must } } };
}

const lista = (json) => (Array.isArray(json) ? json : json?.data || json?.results || []);

/** Fila de la vista previa → forma común. La vista previa no trae foto, trayectoria ni correo. */
export function normalizarPrevia(r) {
  return {
    fuente: id,
    id: r.id ?? null,
    nombre: r.full_name || null,
    titular: r.headline || null,
    cargo: r.active_experience_title || null,
    organizacion: r.company_name || null,
    sector: r.company_industry || null,
    ubicacion: r.location_full || r.location_country || null,
    linkedin: r.professional_network_url || null,
    completa: false,
  };
}

export function normalizarFicha(r) {
  const puestos = (r.experience || []).map((e) => ({
    cargo: e.position_title || null,
    organizacion: e.company_name || null,
    desde: e.date_from || null,
    hasta: e.date_to || null,
    actual: e.active_experience === 1 || e.active_experience === true,
  }));
  const actual =
    (r.experience || []).find((e) => e.company_id && e.company_id === r.active_experience_company_id) ||
    (r.experience || []).find((e) => e.active_experience === 1 || e.active_experience === true);
  const correos = [r.primary_professional_email, ...(r.professional_emails_collection || []).map((c) => c.professional_email)];
  return {
    fuente: id,
    id: r.id ?? null,
    nombre: r.full_name || null,
    titular: r.headline || null,
    cargo: r.active_experience_title || actual?.position_title || null,
    organizacion: actual?.company_name || null,
    sector: actual?.company_industry || null,
    ubicacion: [r.location_city, r.location_country].filter(Boolean).join(', ') || null,
    linkedin: r.professional_network_url || null,
    foto: r.picture_url || null,
    puestos,
    formacion: (r.education || []).map((e) => ({ centro: e.institution_name || null, titulo: e.degree || null, hasta: e.date_to_year || null })),
    idiomas: (r.languages || []).map((l) => l.language).filter(Boolean),
    correos: [...new Set(correos.filter(Boolean).map((c) => String(c).trim().toLowerCase()))],
    actualizado: r.checked_at || r.updated_at || null,
    completa: true,
  };
}

export async function buscarPersonas(filtros, { limite = 20 } = {}) {
  const { json, cabeceras } = await pedir('/search/es_dsl/preview', { method: 'POST', body: JSON.stringify(consulta(filtros)) });
  return { personas: lista(json).slice(0, limite).map(normalizarPrevia), avisos: [], cabeceras };
}

/** En LinkedIn casi nadie pone los dos apellidos: se exige el nombre de pila
 *  y uno de los apellidos, y puntúan más los demás y la organización. */
export function consultaPorNombre({ nombre, organizacion = null }) {
  const [pila, ...resto] = nombre.split(/\s+/).filter(Boolean);
  const should = [{ match: { full_name: { query: nombre, operator: 'and' } } }];
  if (organizacion) should.push({ nested: { path: 'experience', query: { match: { 'experience.company_name': organizacion } } } });
  return {
    query: {
      bool: {
        must: [{ match: { full_name: pila } }, { match: { full_name: { query: resto.join(' '), minimum_should_match: 1 } } }],
        should,
      },
    },
  };
}

export async function buscarPorNombre(persona) {
  const { json, cabeceras } = await pedir('/search/es_dsl/preview', { method: 'POST', body: JSON.stringify(consultaPorNombre(persona)) });
  return { personas: lista(json).map(normalizarPrevia), cabeceras };
}

export async function ficha(idPersona) {
  const { json, cabeceras } = await pedir(`/collect/${encodeURIComponent(idPersona)}`);
  return { persona: normalizarFicha(json), cabeceras };
}
