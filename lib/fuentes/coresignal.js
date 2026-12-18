// =====================================================================
// Conector de Coresignal (API de personas, varias fuentes). Solo servidor.
// Clave en CORESIGNAL_API_KEY.
//
// Contrato común de los conectores de lib/fuentes:
//   hay()                               ¿está configurado?
//   buscarPersonas(filtros, { limite }) → { personas, avisos, cabeceras }
//   localizar({ nombre, organizacion }) → { id, motivo }  (gratis)
//   verCandidatas(cuerpo)               → { personas }  (una vista previa)
//   consultasPlan(plan), contar(cuerpo) → las del buscador unificado (contar es gratis)
//   ficha(id)                           → persona completa
// Créditos: la vista previa cuesta 20 por página de 20; la ficha, 20; la
// búsqueda que solo devuelve identificadores (/search/es_dsl) es gratis.
// Filtros: { cargos, sectores, pais, empleadosMin, palabrasEmpresa }
// =====================================================================

import { palabras, nombreNatural } from './comparar.js';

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

// La prueba gratuita admite 5 llamadas por segundo; aquí van como mucho 3.
const ENTRE_LLAMADAS = 340;
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
let turno = 0;

async function pedir(ruta, opciones = {}, intento = 0) {
  const ahora = Date.now();
  turno = Math.max(ahora, turno + ENTRE_LLAMADAS);
  if (turno > ahora) await dormir(turno - ahora);
  const res = await fetch(`${API}${ruta}`, {
    ...opciones,
    headers: { accept: 'application/json', 'Content-Type': 'application/json', apikey: process.env.CORESIGNAL_API_KEY || '' },
    cache: 'no-store',
    signal: AbortSignal.timeout(30000),
  });
  // Demasiado deprisa: se espera y se repite (una respuesta 429 no gasta créditos).
  if (res.status === 429 && intento < 3) {
    await dormir(1500 * (intento + 1));
    return pedir(ruta, opciones, intento + 1);
  }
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

// Fuera los perfiles borrados y los repetidos de una misma persona.
const SOBRAN = [{ term: { is_deleted: 1 } }, { term: { is_parent: 0 } }];

/** Consulta de Elasticsearch: el cargo, el sector y el tamaño tienen que ser del puesto actual. */
export function consulta({ cargos = [], sectores = [], palabrasEmpresa = [], empleadosMin = null, pais = null } = {}) {
  const puesto = [{ term: { 'experience.active_experience': 1 } }];
  if (cargos.length) puesto.push(alguna('experience.position_title', cargos));
  if (sectores.length) puesto.push(alguna('experience.company_industry', sectores));
  if (palabrasEmpresa.length) puesto.push(alguna('experience.company_categories_and_keywords', palabrasEmpresa));
  if (empleadosMin) puesto.push({ range: { 'experience.company_employees_count': { gte: empleadosMin } } });
  const must = [{ nested: { path: 'experience', query: { bool: { must: puesto } } } }];
  if (pais) must.push({ match: { location_country: pais } });
  return { query: { bool: { must, must_not: SOBRAN } } };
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
    linkedin: enlace(r),
    web: r.company_website || null,
    completa: false,
  };
}

// El enlace puede venir entero o solo como nombre corto.
function enlace(r) {
  const corto = r.professional_network_canonical_shorthand_name || (r.professional_network_shorthand_names || [])[0];
  return r.professional_network_url || r.linkedin_url || (corto ? `https://www.linkedin.com/in/${encodeURIComponent(corto)}` : null);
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
  const correos = [r.primary_professional_email, r.professional_email, ...(r.professional_emails_collection || []).map((c) => c.professional_email)];
  return {
    fuente: id,
    id: r.id ?? null,
    nombre: r.full_name || null,
    titular: r.headline || null,
    cargo: r.active_experience_title || actual?.position_title || null,
    organizacion: actual?.company_name || null,
    sector: actual?.company_industry || null,
    ubicacion: [r.location_city, r.location_country].filter(Boolean).join(', ') || null,
    linkedin: enlace(r),
    web: r.active_experience_company_website || actual?.company_website || null,
    foto: r.picture_url || null,
    puestos,
    formacion: (r.education || []).map((e) => ({ centro: e.institution_name || null, titulo: e.degree || null, hasta: e.date_to_year || null })),
    idiomas: (r.languages || []).map((l) => l.language).filter(Boolean),
    correos: [...new Set(correos.filter(Boolean).map((c) => String(c).trim().toLowerCase()))],
    actualizado: r.checked_at || r.updated_at || null,
    claves: Object.keys(r).filter((k) => r[k] !== null && r[k] !== '' && !(Array.isArray(r[k]) && !r[k].length)),
    completa: true,
  };
}

export async function buscarPersonas(filtros, { limite = 20 } = {}) {
  const { json, cabeceras } = await pedir('/search/es_dsl/preview', { method: 'POST', body: JSON.stringify(consulta(filtros)) });
  const filas = lista(json);
  // Solo los nombres de los campos: para ver qué trae la vista previa.
  return { personas: filas.slice(0, limite).map(normalizarPrevia), avisos: [], cabeceras, claves: Object.keys(filas[0] || {}) };
}

const TITULO_DIRECTIVO = [
  'director', 'directora', 'directivo', 'directiva', 'head', 'chief', 'gerente', 'responsable', 'jefe', 'jefa', 'manager', 'vp', 'vice president',
  'socio', 'socia', 'partner', 'presidente', 'presidenta', 'secretario general', 'secretaria general', 'ceo', 'lead',
];
// En una administración local mandan otros cargos. Los primeros pesan más para
// que entren en la página que se paga; negociado y grupo no son dirección.
const ALTOS_LOCALES = ['diputado', 'diputada', 'diputat', 'concejal', 'concejala', 'regidor', 'regidora', 'director', 'directora', 'secretario general', 'secretaria general', 'interventor', 'interventora', 'tesorero', 'tesorera', 'gerente', 'coordinador general', 'coordinadora general', 'jefe de gabinete', 'jefa de gabinete', 'cap de gabinet'];
const JEFES_LOCALES = ['jefe de servicio', 'jefa de servicio', 'jefe del servicio', 'jefa del servicio', 'jefe servicio', 'jefa servicio', 'cap de servei', 'cap del servei', 'jefe de área', 'jefa de área', "cap d'àrea"];
const NO_DIRECTIVOS_LOCALES = ['negociado', 'jefe de grupo', 'jefa de grupo', 'cap de negociat'];
const TITULO_SOCIO = ['socio', 'socia', 'partner', 'fundador', 'fundadora', 'founder', 'owner', 'managing director', 'ceo', 'consejero delegado', 'consejera delegada', 'director general', 'directora general'];
// «Business partner» y parecidos son puestos, no socios.
const TITULO_FALSO_SOCIO = ['business partner', 'hr partner', 'people partner', 'partner manager', 'partner success'];
const TITULO_EN_PRACTICAS = ['becario', 'becaria', 'intern', 'internship', 'trainee', 'prácticas', 'practicas', 'estudiante', 'student'];
// De los cargos públicos responden las fuentes oficiales, no el proveedor.
const SECTOR_PUBLICO = ['Government Administration', 'Legislative Offices', 'Administration of Justice', 'Public Safety', 'Armed Forces', 'Executive Offices'];

/**
 * Consulta del buscador unificado (lib/buscador). El cargo tiene que estar en
 * el puesto principal y en el puesto de la empresa que cumple el sector: así
 * no sale quien es «secretario general» de una cosa y trabaja en otra.
 * Con varias formas se escriben con y sin tildes.
 *
 * `socios`: vale además quien es socio o dirige una empresa que se dedica a
 * eso (palabrasEmpresa), aunque su cargo no lo diga («Managing Partner»).
 * Si pide socios Y directores son dos consultas: en una sola, los socios
 * ocupaban toda la página. Cada una se paga aparte.
 */
export function consultasPlan({ funciones = [], cargos = [], especialidad = [], directivos = false, socios = false, palabrasEmpresa = [], sectores = [], empresas = [], local = [], zonas = [], pais = null, empleadosMin = null }) {
  const formas = (l) => [...new Set(l.flatMap((w) => [w, w.normalize('NFD').replace(/\p{M}/gu, '')]))];
  const temas = formas(especialidad);
  // Quien lleva el tema en el cargo vale aunque no diga la profesión
  // («Director de Información Parlamentaria» al pedir periodistas).
  const conTema = temas.length > 0 && (sectores.length > 0 || empresas.length > 0);
  const titulos = [...formas([...funciones, ...cargos]), ...(conTema ? temas : [])];
  const puesto = [{ term: { 'experience.active_experience': 1 } }];
  if (titulos.length) puesto.push(alguna('experience.position_title', titulos));
  if (sectores.length) puesto.push(alguna('experience.company_industry', sectores));
  if (empresas.length) puesto.push(alguna('experience.company_name', formas(empresas)));
  if (empleadosMin) puesto.push({ range: { 'experience.company_employees_count': { gte: empleadosMin } } });
  const porCargo = [{ nested: { path: 'experience', query: { bool: { must: puesto } } } }];
  if (titulos.length) porCargo.push(alguna('active_experience_title', titulos));
  const dirigeLocal = directivos && local.length > 0;
  if (directivos) porCargo.push(alguna('active_experience_title', dirigeLocal ? [...TITULO_DIRECTIVO, ...ALTOS_LOCALES, 'cap'] : TITULO_DIRECTIVO));
  const porEmpresa = [
    { nested: { path: 'experience', query: { bool: { must: [
      { term: { 'experience.active_experience': 1 } },
      alguna('experience.position_title', TITULO_SOCIO),
      alguna('experience.company_categories_and_keywords', formas(palabrasEmpresa)),
    ] } } } },
    alguna('active_experience_title', TITULO_SOCIO),
  ];
  const comunes = [];
  // El tema, en el cargo, en el titular, en la descripción del puesto o en la
  // presentación: muchos periodistas solo ponen «Redactor» en el cargo.
  const CON_TEMA = [['active_experience_title', 10], ['headline', 6], ['active_experience_description', 2], ['summary', 1]];
  if (temas.length) comunes.push({ bool: { should: CON_TEMA.flatMap(([campo, boost]) => temas.map((t) => ({ match_phrase: { [campo]: { query: t, boost } } }))), minimum_should_match: 1 } });
  if (zonas.length) comunes.push(alguna('location_full', formas(zonas)));
  if (pais) comunes.push({ match: { location_country: { query: pais, operator: 'and' } } });
  const armar = (must, sobran = []) => ({
    query: {
      bool: {
        must: [...must, ...comunes],
        must_not: [
          ...SOBRAN,
          ...sobran,
          alguna('active_experience_title', TITULO_EN_PRACTICAS),
          // Salvo si se pide una administración local por su nombre.
          ...(local.length ? [] : [{ nested: { path: 'experience', query: { bool: { must: [{ term: { 'experience.active_experience': 1 } }, alguna('experience.company_industry', SECTOR_PUBLICO)] } } } }]),
        ],
      },
    },
  });
  if (dirigeLocal) {
    const cuerpo = armar(porCargo, [alguna('active_experience_title', NO_DIRECTIVOS_LOCALES)]);
    const pesa = (titulo, boost) => ({ match_phrase: { active_experience_title: { query: titulo, boost } } });
    cuerpo.query.bool.should = [...ALTOS_LOCALES.map((t) => pesa(t, 10)), ...JEFES_LOCALES.map((t) => pesa(t, 5))];
    return [cuerpo];
  }
  if (!socios || !palabrasEmpresa.length) return [armar(porCargo)];
  const deSocios = armar(porEmpresa, [alguna('active_experience_title', TITULO_FALSO_SOCIO)]);
  return directivos && titulos.length ? [armar(porCargo), deSocios] : [deSocios];
}

/** Cuántas personas cumplen una consulta (hasta 1.000). Gratis. */
export async function contar(cuerpo) {
  const { json } = await pedir('/search/es_dsl', { method: 'POST', body: JSON.stringify(cuerpo) });
  return lista(json).length;
}

/** Alguna de estas palabras en el nombre, escrita con sus tildes o sin ellas. */
function conYSinTilde(lista) {
  const formas = [...new Set(lista.flatMap((w) => [w, w.normalize('NFD').replace(/\p{M}/gu, '')]))];
  return { bool: { should: formas.map((w) => ({ match: { full_name: w } })), minimum_should_match: 1 } };
}

/** Consultas para localizar a una persona, de más a menos segura. */
export function consultasPorNombre({ nombre, organizacion = null, matriz = null }) {
  const [pila, ...resto] = nombreNatural(nombre).split(/\s+/).filter(Boolean);
  const entero = [pila, ...resto].map((w) => conYSinTilde([w]));
  // En LinkedIn casi nadie pone los dos apellidos: basta con uno. Solo los dos
  // últimos, para que «Carmen» en «María Carmen» no cuente como apellido.
  const apellidos = resto.filter((w) => palabras(w).length).slice(-2);
  const unApellido = [conYSinTilde([pila]), conYSinTilde(apellidos)];
  // Con sus tildes: no sabemos si el buscador las ignora.
  const organizaciones = [organizacion, matriz].map((o) => String(o || '').split(/[^\p{L}\p{N}]+/u).filter((w) => palabras(w).length)).filter((o) => o.length);
  const en = (org) => ({
    nested: {
      path: 'experience',
      query: {
        bool: {
          must: [
            { term: { 'experience.active_experience': 1 } },
            { match: { 'experience.company_name': { query: org.join(' '), minimum_should_match: org.length > 2 ? '75%' : '100%' } } },
          ],
        },
      },
    },
  });
  const armar = (must) => ({ query: { bool: { must, must_not: SOBRAN } } });
  return [
    // Nombre entero en su organización: si salen dos o tres, es la misma persona repetida.
    ...organizaciones.map((o) => ({ maximo: 3, cuerpo: armar([...entero, en(o)]) })),
    ...organizaciones.map((o) => ({ maximo: 1, cuerpo: armar([...unApellido, en(o)]) })),
    { maximo: 1, cuerpo: armar(entero) },
  ];
}

/** Identificador de la persona, sin gastar créditos. Si hay varias, no se adivina. */
export async function localizar(persona) {
  for (const { maximo, cuerpo } of consultasPorNombre(persona)) {
    const { json } = await pedir('/search/es_dsl', { method: 'POST', body: JSON.stringify(cuerpo) });
    const ids = lista(json);
    if (ids.length && ids.length <= maximo) return { id: ids[0], posibles: ids.length, cuerpo };
    if (ids.length) return { id: null, motivo: `${ids.length} posibles`, posibles: ids.length, cuerpo };
  }
  return { id: null, motivo: 'sin coincidencia' };
}

/** Quiénes son los candidatos de una consulta de `localizar`: una página, hasta 20 personas. */
export async function verCandidatas(cuerpo, pagina = 1) {
  const { json, cabeceras } = await pedir(`/search/es_dsl/preview${pagina > 1 ? `?page=${pagina}` : ''}`, { method: 'POST', body: JSON.stringify(cuerpo) });
  return { personas: lista(json).map(normalizarPrevia), cabeceras };
}

export async function ficha(idPersona) {
  const { json, cabeceras } = await pedir(`/collect/${encodeURIComponent(idPersona)}`);
  return { persona: normalizarFicha(json), cabeceras };
}
