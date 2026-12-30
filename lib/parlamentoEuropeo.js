// =====================================================================
// PARLAMENTO EUROPEO — sync de procedimientos, sin rutas
// lib/parlamentoEuropeo.js
//
// Dos trabajos, cada uno con su ruta y su cron:
//
//   sincronizarFichas()   → /api/sync/parlamento-procedimientos
//     Descubre los COD nuevos y refresca la ficha de cada procedimiento
//     vivo: fase, cierre, actos y ponentes, y añade a la cronología los
//     actos nuevos. Es lo que vigila el motor de avisos.
//
//   sincronizarEventos()  → /api/sync/parlamento-procedimientos/eventos
//     Trabajo de fondo: completa por turnos la cronología de los vivos
//     y va vaciando el atraso de cerrados. Ver "DE DÓNDE SALE LA
//     CRONOLOGÍA", más abajo.
//
// -------------------------------------------------------------------
// POR QUÉ DOS CRONES, septiembre de 2026
//
// Hasta el 19 de septiembre un procedimiento se cargaba una vez y se
// congelaba para siempre. Al pasar a refrescarlo todo cada noche, las
// dos primeras ejecuciones reales agotaron el tiempo: fichas completas,
// pero solo 75 y 100 cronologías de 228.
//
// La API del PE, medida esas dos noches, da unas 0,46-0,49 peticiones
// por segundo, y DOBLAR el paralelismo no lo mejoró. Con ese ritmo las
// dos fases juntas necesitan unos 17 minutos y una ejecución tiene 13.
// Por separado caben con margen. Es la misma solución que arregló la
// actividad del Congreso.
//
// DE DÓNDE SALE LA CRONOLOGÍA, desde el 20 de septiembre de 2026.
// Pedir la cronología de cada vivo cada noche no cabe: cada una tarda
// 11-20 s en llegar y ni con 6 a la vez se pasó de 0,30 por segundo
// (230 vivos en 783 s, a 17 s del límite de la ruta). Pero la FICHA, que
// ya se pide cada noche y llega rápido, trae la lista de actos
// (consists_of): comprobado ese día, los 1.646 actos de las fichas de
// los vivos estaban todos en la cronología, con el mismo id y los mismos
// campos. Solo 47 eventos de la cronología no estaban en la ficha, casi
// todos PLENARY_ACTIVITY de 2019-2023. Así que:
//
//   - Las FICHAS añaden cada noche los actos nuevos de cada procedimiento.
//     Solo inserta los que no existen: nunca pisa lo que trajo la
//     cronología completa.
//   - Las CRONOLOGÍAS pasan a ser trabajo de fondo: repasan por turnos los
//     vivos —cada uno, al menos cada dos días— y vacían el atraso de
//     cerrados, con lo que quepa. Solo cuenta como "dejó trabajo" si algún
//     vivo pasa de 75 horas sin cronología completa.
//
// POR QUÉ UNA PISCINA Y NO LOTES. La primera versión mandaba lotes y
// esperaba al más lento antes del siguiente, más una pausa fija: el
// servidor pasaba tiempo parado. Ahora siempre hay 3 peticiones en
// marcha y en cuanto termina una sale la siguiente, con un tope de 1,2
// por segundo para no rozar nunca el límite de la API.
//
// -------------------------------------------------------------------
// LÍMITE DE LA API: 500 peticiones cada 5 minutos, 1,67 por segundo. La
// primera versión del sync, en 2025, iba dieciocho veces por encima y
// cosechó 101 respuestas HTTP 429 en una pasada. Si llega un 429 se
// espera un minuto; si se repite, se para.
//
// CRONOLOGÍAS, desde el 15-12-2026. Desde finales de noviembre la API
// corta las cronologías a los 90 segundos, con unas 30 hechas y muy por
// debajo de su límite publicado: no sabemos por qué. Con una pasada al
// día no se llegaba (hacían falta 120 y salían 30). Ahora hay cuatro
// pasadas, y al primer 429 se espera lo que diga Retry-After o cinco
// minutos, que es la ventana del límite, y se sigue con una sola petición
// a la vez. Lo que responde la API queda en `corte_429` del informe.
//
// SOLO COD —procedimiento legislativo ordinario—, por decisión de
// producto. Ampliar tipos multiplicaría los vivos y habría que revisar
// los tiempos.
//
// LECCIONES del sync de la Comisión, que siguen valiendo:
//   - Cliente de Supabase SIN caché de Next.js: su fetch parcheado
//     devolvía respuestas idénticas al byte y el sync daba vueltas.
//   - Las escrituras se verifican con .select(): contar llamadas sin
//     error no es contar filas modificadas.
// =====================================================================

import { createClient } from '@supabase/supabase-js';

const EP = 'https://data.europarl.europa.eu/api/v2';
const TIPO = 'COD';
const FORMATO = 'format=application%2Fld%2Bjson';

// 30 s de espera. Una cronología tarda unos 11 s con 3 en vuelo. Antes
// eran 15 y, con 6 en vuelo, algunas llegaban a cortarse.
const TIMEOUT_MS = 30_000;

// La ruta tiene 800 s. A partir de aquí no sale ninguna petición nueva;
// quedan 80 s para las que están en vuelo —como mucho 30 s— y para
// guardar la última tanda. Con 740 s, el 20 de septiembre una ejecución
// cerró en 777 s: 23 s de margen es poco.
export const PRESUPUESTO_MS = 720_000;

// Con 3 en vuelo no hubo ni un corte por tiempo de espera en toda una
// noche. Con 6, las cronologías pasaron de tardar 11 s a 20 s cada una:
// la API no da más, solo reparte más despacio.
const EN_VUELO = 3;

// Las cronologías tienen menos tiempo: ya no hace falta apurar y así la
// ejecución cierra con 2-3 minutos de margen sobre los 800 s.
const PRESUPUESTO_EVENTOS_MS = 600_000;

// Rotación de cronologías de los vivos. Cada noche van primero los que
// llevan más de ROTACION_H horas sin cronología completa: así cada vivo
// pasa como mucho cada dos días. Es 36 y no 48 a propósito: uno repasado
// hace dos noches tiene 47 h y pico, no "más de 48", y esperaría una
// tercera. Si al terminar algún vivo pasa de ALERTA_H —tres noches y
// algo de holgura—, la ejecución sale como "dejó trabajo" y se ve en la
// pantalla de syncs: significa que la API no da para el ritmo previsto.
const ROTACION_H = 36;
const ALERTA_H = 75;

// Fichas, desde el 27-12-2026. Desde el 17-12 la API corta también las
// fichas, con 120-165 hechas de unas 236, y cada vivo se refrescaba un día
// sí y otro no. Ahora hay tres pasadas al día (5, 9 y 17 UTC) y cada una
// empieza por las más antiguas. Que la API corte una pasada ya no es un
// problema por sí solo: lo es si alguna ficha pasa de estas horas.
const ALERTA_FICHAS_H = 26;
const TASA_MAX = 1.2; // peticiones por segundo; el límite de la API es 1,67
const INTERVALO_MS = Math.ceil(1000 / TASA_MAX);
const ESPERA_429_MS = 60_000;
// En las cronologías se espera la ventana entera del límite de la API.
const ESPERA_429_EVENTOS_MS = 300_000;

// El año con más COD ronda los 134. Si un listado llega al tope, se
// avisa: podría haber procedimientos sin descubrir.
const LIMITE_LISTADO = 200;

// Cada cuántos resultados se escribe lo acumulado: si algo corta la
// ejecución, lo ya procesado queda guardado.
const LOTE_ESCRITURA = 30;

// Tope de filas al leer procedimientos de la base. Si una lectura llega a
// él, se avisa: podría haberse quedado corta.
const LIMITE_CONSULTA = 5000;

function admin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      // Sin esto, Next.js cachea las consultas GET y el sync lee siempre
      // el mismo resultado. Costó media sesión descubrirlo.
      fetch: (url, options = {}) => fetch(url, { ...options, cache: 'no-store' }),
    },
  });
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// Segundos o fecha HTTP. Devuelve milisegundos, o null si no viene.
export function leerRetryAfter(valor, ahora = Date.now()) {
  if (!valor) return null;
  const seg = Number(valor);
  const ms = Number.isFinite(seg) ? seg * 1000 : Date.parse(valor) - ahora;
  return ms > 0 ? ms : null;
}

// Lo que cuenta la API al cortar: sirve para saber si es su límite
// publicado u otra cosa.
async function leerCorte(res) {
  const cabeceras = {};
  for (const [k, v] of res.headers) {
    if (/retry|limit|^server$|^via$|cache/i.test(k)) cabeceras[k] = String(v).slice(0, 120);
  }
  const texto = await res.text().catch(() => '');
  return { espera_ms: leerRetryAfter(res.headers.get('retry-after')), cabeceras, texto: texto.replace(/\s+/g, ' ').slice(0, 200) };
}

async function pedir(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/ld+json',
        // La API pide identificarse; sin User-Agent puede limitar antes.
        'User-Agent': 'GovTalent/1.0 (govtalent.app)',
      },
      cache: 'no-store',
    });
    if (res.status === 204) return { ok: true, vacio: true, data: [] };
    // 429 es "demasiadas peticiones": no es un fallo del dato, así que se
    // marca aparte para poder frenar en vez de darlo por perdido.
    if (res.status === 429) return { ok: false, motivo: 'HTTP 429', limitado: true, corte: await leerCorte(res) };
    if (res.status !== 200) return { ok: false, motivo: `HTTP ${res.status}` };
    const d = await res.json();
    return { ok: true, data: d?.data || (Array.isArray(d) ? d : [d]) };
  } catch (e) {
    return { ok: false, motivo: e.name === 'AbortError' ? 'timeout' : e.message };
  } finally {
    clearTimeout(timer);
  }
}

function slugify(t) {
  return (t || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 80);
}

// "def/ep-activities/PLENARY_VOTE" -> "PLENARY_VOTE"
const ultimoTramo = (uri) => (uri ? String(uri).split('/').pop() : null);

// "person/96852" -> "96852", que es eu_meps.id
const idPersona = (uri) => {
  const m = String(uri || '').match(/person\/(\d+)/);
  return m ? m[1] : null;
};

// Los ocho roles observados en had_participation, medidos sobre los 35
// procedimientos de 2026: 130 de 171 participaciones son personas y 41
// son comisiones.
const ROLES = {
  RAPPORTEUR: 'Ponente',
  RAPPORTEUR_CO: 'Coponente',
  RAPPORTEUR_SHADOW: 'Ponente en la sombra',
  RAPPORTEUR_OPINION: 'Ponente de opinión',
  RAPPORTEUR_SHADOW_OPINION: 'Ponente en la sombra (opinión)',
  COMMITTEE_LEAD: 'Comisión competente',
  COMMITTEE_OPINION: 'Comisión de opinión',
  COMMITTEE_BUDGETARY_ASSESSMENT: 'Evaluación presupuestaria',
};

function legibleRol(code) {
  const l = code.replace(/_/g, ' ').toLowerCase();
  return l.charAt(0).toUpperCase() + l.slice(1);
}

// Extrae el código de comisión del identificador de participación.
// Formato observado: "2026-0010-MAIN-BUDG", "2026-0011-AVI-IMCO".
// Solo se acepta si es un código de comisión plausible (2-6 letras en
// mayúsculas), para no capturar fragmentos de otros formatos como
// "2026-0011-NMSR-96833-2026-03-19".
function comisionDelId(id) {
  const ultimo = String(id || '').split('/').pop().split('-').pop();
  return /^[A-Z]{2,6}$/.test(ultimo) ? ultimo : null;
}

// Las fases vienen como URI del vocabulario de la UE. Se traducen las
// conocidas; el resto se muestra legible en vez de como URI cruda.
const FASES = {
  RDG1: 'Primera lectura',
  RDG2: 'Segunda lectura',
  RDG3: 'Tercera lectura',
  AWAITING_SIGNATURE: 'Pendiente de firma',
  SIGNED: 'Firmado',
  PUBLISHED: 'Publicado',
  PROCEDURE_COMPLETED: 'Procedimiento concluido',
  PROCEDURE_LAPSED: 'Procedimiento caducado',
  PROCEDURE_REJECTED: 'Procedimiento rechazado',
};

function faseLabel(uri) {
  const cod = ultimoTramo(uri);
  if (!cod) return null;
  if (FASES[cod]) return FASES[cod];
  const l = cod.replace(/_/g, ' ').toLowerCase();
  return l.charAt(0).toUpperCase() + l.slice(1);
}

// Un procedimiento está cerrado si entre sus actividades hay firma o
// publicación en el Diario Oficial.
//
// La primera versión miraba current_stage buscando PROCEDURE_COMPLETED y
// similares. Estaba mal: comprobado sobre 378 procedimientos de 2017 a
// 2026, current_stage solo toma dos valores, RDG1 y RDG2 — dice en qué
// lectura va, no si terminó. Daba 0 cerrados, lo cual es imposible.
const ACTIVIDADES_DE_CIERRE = new Set([
  'PUBLICATION_OFFICIAL_JOURNAL',
  'SIGNATURE',
  'FINAL_ACT_SIGNED',
  'PROCEDURE_COMPLETED',
  'PROCEDURE_LAPSED',
  'PROCEDURE_REJECTED',
]);

function transformarProcedimiento(p) {
  const processId = p.process_id || String(p.id || '').split('/').pop();
  if (!processId) return null;

  const titulos = typeof p.process_title === 'object' && p.process_title ? p.process_title : {};
  const titleEn = titulos.en?.trim() || null;
  const titleEs = titulos.es?.trim() || null;

  const actividades = Array.isArray(p.consists_of) ? p.consists_of : [];
  const fechas = actividades.map((a) => a.activity_date).filter(Boolean).sort();
  const tiposActividad = actividades.map((a) => ultimoTramo(a.had_activity_type)).filter(Boolean);
  const cerrado = tiposActividad.some((t) => ACTIVIDADES_DE_CIERRE.has(t));

  return {
    process_id: processId,
    label: p.label || processId,
    slug: `${slugify(titleEs || titleEn || processId)}-${processId}`,
    process_type: ultimoTramo(p.process_type) || p.process_type || null,
    year: parseInt(String(processId).slice(0, 4), 10) || null,
    title_es: titleEs,
    title_en: titleEn,
    current_stage: p.current_stage || null,
    current_stage_label: faseLabel(p.current_stage),
    started_at: fechas[0] || null,
    last_activity_at: fechas[fechas.length - 1] || null,
    is_closed: cerrado,
    n_events: actividades.length,
    raw: p,
    synced_at: new Date().toISOString(),
  };
}

function transformarParticipaciones(p, processId) {
  const lista = Array.isArray(p.had_participation) ? p.had_participation : [];
  const out = [];
  for (const x of lista) {
    const mep = Array.isArray(x.had_participant_person) ? idPersona(x.had_participant_person[0]) : idPersona(x.had_participant_person);
    const rol = ultimoTramo(x.participation_role);
    out.push({
      id: String(x.id || `${processId}-${mep}-${x.activity_date}`).split('/').pop(),
      process_id: processId,
      mep_id: mep,
      role: rol,
      role_label: ROLES[rol] || (rol ? legibleRol(rol) : null),
      // La comisión viene en participation_in_name_of cuando el
      // participante es una persona. Cuando el participante ES la comisión
      // (COMMITTEE_LEAD, COMMITTEE_OPINION), ese campo no existe y el
      // código está al final del identificador: "2026-0010-MAIN-BUDG".
      // Son 41 de 171 participaciones: la comisión competente de cada
      // expediente, que es dato de primer nivel para asuntos públicos.
      body_code: ultimoTramo(x.participation_in_name_of) || comisionDelId(x.id),
      political_group: ultimoTramo(x.politicalGroup),
      activity_date: x.activity_date || null,
      stage: x.occured_at_stage || null,
    });
  }
  // Deduplicar: la misma persona puede aparecer varias veces
  const vistos = new Set();
  return out.filter((x) => {
    if (!x.id || vistos.has(x.id)) return false;
    vistos.add(x.id);
    return true;
  });
}

// Escritura verificada: .select() hace que PostgREST devuelva las filas
// afectadas. Contar llamadas sin error no es contar filas modificadas.
//
// SIN CLAVES REPETIDAS. Si en un mismo upsert va dos veces la misma
// clave, Postgres rechaza el grupo entero ("ON CONFLICT DO UPDATE command
// cannot affect row a second time"). Pasó el 20 de septiembre con los
// eventos: un mismo acto del PE venía repetido y se perdió la escritura
// de todo su grupo. Se queda la última aparición, que es lo que habría
// quedado en la base de haberse escrito una detrás de otra.
function sinClavesRepetidas(filas, conflicto) {
  const porClave = new Map();
  for (const f of filas) {
    const k = f?.[conflicto];
    porClave.delete(k); // para que conserve el orden de la última
    porClave.set(k, f);
  }
  return [...porClave.values()];
}

async function escribir(supabase, tabla, todas, conflicto, { soloNuevos = false } = {}) {
  const filas = sinClavesRepetidas(todas, conflicto);
  if (filas.length === 0) return { escritas: 0, errores: [], repetidas: 0, claves: new Set() };
  let escritas = 0;
  const errores = [];
  // Las claves que la base confirma haber escrito: quien llama puede así
  // actuar solo sobre lo que de verdad se guardó.
  const escritasClaves = new Set();
  const LOTE = 50;
  for (let i = 0; i < filas.length; i += LOTE) {
    const grupo = filas.slice(i, i + LOTE);
    // soloNuevos: ON CONFLICT DO NOTHING. Devuelve solo las insertadas.
    const { data, error } = await supabase
      .from(tabla)
      .upsert(grupo, { onConflict: conflicto, ignoreDuplicates: soloNuevos })
      .select(conflicto);
    if (error) errores.push(error.message);
    else if (Array.isArray(data)) {
      escritas += data.length;
      for (const x of data) escritasClaves.add(x?.[conflicto]);
    }
  }
  return { escritas, errores, repetidas: todas.length - filas.length, claves: escritasClaves };
}

// Una actividad del PE como fila de ep_procedure_events. La usan las dos
// fuentes: la cronología y la lista de actos de la ficha, que traen los
// mismos campos.
function filaEvento(ev, pid) {
  const aid = ev?.activity_id || String(ev?.id || '').split('/').pop();
  if (!aid) return null;
  return {
    id: aid,
    process_id: pid,
    activity_date: ev.activity_date || null,
    activity_type: ultimoTramo(ev.had_activity_type),
    stage: ev.occured_at_stage || null,
    raw: ev,
  };
}

export { admin as clienteSupabase };

// Lista para un filtro `in` de PostgREST. Las comillas protegen los
// identificadores con guiones.
function listaIn(valores) {
  return `(${valores.map((v) => `"${String(v).replace(/"/g, '')}"`).join(',')})`;
}

/**
 * Pide `pedirUno(item)` para cada elemento con `enVuelo` peticiones
 * siempre en marcha y sin pasar de TASA_MAX por segundo.
 *
 * `tratar(item, r)` recibe cada resultado. Cada LOTE_ESCRITURA
 * resultados se llama a `volcar()`; si devuelve false —la base rechaza
 * lo que se escribe—, se para.
 *
 * Los que se cortan por tiempo de espera se reintentan una vez al final.
 * Si se para antes de reintentarlos, se entregan como fallidos.
 *
 * Con un 429 se para todo `esperaMs` (o lo que pida la API, si es más) y
 * se reintenta; un 429 posterior a esa pausa termina con 'limite'. Si la
 * pausa no cabe en el presupuesto, se termina ya en vez de esperar en
 * balde. Con `aUnaTrasCorte`, después de la pausa sigue un solo trabajador.
 *
 * Devuelve { parado, reintentados, cortes, corte }; parado es null si
 * terminó, o 'tiempo', 'limite' o 'escritura'. `corte` es lo que contestó
 * la API en el primer 429.
 */
export async function enPiscina(items, pedirUno, { t0, tratar, volcar, enVuelo = EN_VUELO, presupuestoMs = PRESUPUESTO_MS, esperaMs = ESPERA_429_MS, aUnaTrasCorte = false }) {
  const e = { parado: null, ultimaSalida: 0, pausaHasta: 0, sinVolcar: 0, cortes: 0, corte: null, unico: null };
  const cortados = [];
  let reintentados = 0;

  // Cada salida espera su turno: al menos INTERVALO_MS desde la anterior,
  // y nunca antes de que acabe una pausa por 429.
  async function pedirConTurno(item) {
    const ahora = Date.now();
    const salida = Math.max(ahora, e.ultimaSalida + INTERVALO_MS, e.pausaHasta);
    e.ultimaSalida = salida;
    if (salida > ahora) await espera(salida - ahora);
    return pedirUno(item);
  }

  // Anota un 429. Los que llegan con la pausa ya en marcha salieron antes
  // de ella: son el mismo corte, no otro.
  function anotarCorte(corte, n) {
    const ahora = Date.now();
    if (e.parado || ahora < e.pausaHasta) return;
    e.cortes += 1;
    if (!e.corte) e.corte = { a_los_ms: ahora - t0, ...corte };
    const pausa = Math.max(esperaMs, corte?.espera_ms || 0);
    if (e.cortes > 1 || ahora + pausa - t0 > presupuestoMs) {
      e.parado = e.parado || 'limite';
      return;
    }
    e.pausaHasta = ahora + pausa;
    if (aUnaTrasCorte) e.unico = n;
  }

  const sobra = (n) => e.unico !== null && e.unico !== n;

  async function procesar(item, segundaVez, n, cola) {
    let r = await pedirConTurno(item);
    while (r.limitado) {
      anotarCorte(r.corte, n);
      if (e.parado) return;
      // Este trabajador se retira: su elemento vuelve a la cola.
      if (sobra(n)) {
        cola.items.push(item);
        return;
      }
      r = await pedirConTurno(item);
    }
    if (!r.ok && r.motivo === 'timeout' && !segundaVez) {
      cortados.push(item);
      return;
    }
    tratar(item, r);
    e.sinVolcar += 1;
    if (e.sinVolcar >= LOTE_ESCRITURA) {
      e.sinVolcar = 0;
      if ((await volcar()) === false) e.parado = 'escritura';
    }
  }

  async function trabajador(cola, segundaVez, n) {
    while (!e.parado && !sobra(n)) {
      // No sale ninguna petición nueva pasado el presupuesto.
      if (Date.now() - t0 > presupuestoMs) {
        e.parado = 'tiempo';
        break;
      }
      const k = cola.siguiente++;
      if (k >= cola.items.length) break;
      await procesar(cola.items[k], segundaVez, n, cola);
    }
  }

  const principal = { items: [...items], siguiente: 0 };
  await Promise.all(Array.from({ length: enVuelo }, (_, n) => trabajador(principal, false, n)));

  if (!e.parado && cortados.length) {
    const segunda = { items: cortados.splice(0), siguiente: 0 };
    reintentados = segunda.items.length;
    await Promise.all(Array.from({ length: enVuelo }, (_, n) => trabajador(segunda, true, n)));
  }
  for (const item of cortados) tratar(item, { ok: false, motivo: 'timeout' });

  return { parado: e.parado, reintentados, cortes: e.cortes, corte: e.corte };
}

// =====================================================================
// FICHAS
// =====================================================================

/**
 * Descubre los COD nuevos y refresca la ficha de todos los vivos.
 * Devuelve el informe; si trae `error`, la ejecución falló.
 */
export async function sincronizarFichas({ supabase, dry = false, desde = 2014, hasta, t0 = Date.now() }) {
  hasta = hasta || new Date().getUTCFullYear();
  const informe = { inicio: new Date(t0).toISOString(), dry_run: dry, tipo: TIPO, fase: 'fichas' };
  const fallidos = [];
  const erroresEscritura = [];
  const escritura = { procedimientos: { escritas: 0 }, participaciones: { escritas: 0 }, actos_nuevos: { escritas: 0 } };

  // --- 1. Descubrir -------------------------------------------------
  const anos = [];
  for (let a = hasta; a >= desde; a--) anos.push(a);
  const porAno = {};
  const anosAlTope = [];
  const idsCatalogo = [];

  const r1 = await enPiscina(
    anos,
    (ano) => pedir(`${EP}/procedures?process-type=${TIPO}&year=${ano}&limit=${LIMITE_LISTADO}&${FORMATO}`),
    {
      t0,
      tratar: (ano, r) => {
        if (!r.ok) {
          fallidos.push({ ano, motivo: r.motivo });
          return;
        }
        const ids = (r.data || []).map((x) => x.process_id).filter(Boolean);
        porAno[ano] = ids.length;
        if (ids.length >= LIMITE_LISTADO) anosAlTope.push(ano);
        idsCatalogo.push(...ids);
      },
      volcar: () => true,
    }
  );
  let parado = r1.parado;
  informe.anos_recorridos = porAno;
  if (anosAlTope.length) {
    informe.aviso = `El listado de ${anosAlTope.join(', ')} llegó al tope de ${LIMITE_LISTADO}: puede haber procedimientos sin descubrir.`;
  }

  const conocidos = new Set();
  for (let i = 0; i < idsCatalogo.length; i += 200) {
    const { data, error } = await supabase
      .from('ep_procedures')
      .select('process_id')
      .in('process_id', idsCatalogo.slice(i, i + 200));
    if (error) return { ...informe, error: `No se pudo leer ep_procedures: ${error.message}`, ms_total: Date.now() - t0 };
    for (const x of data || []) conocidos.add(x.process_id);
  }
  const nuevos = [...new Set(idsCatalogo.filter((id) => !conocidos.has(id)))];

  // Los vivos salen de la base, no del listado: si el listado de un año
  // falla, sus vivos se siguen refrescando. Primero los que más tiempo
  // llevan sin mirarse: si una noche no diera tiempo, la siguiente
  // empieza por los que quedaron fuera.
  const { data: filasVivos, error: eVivos } = await supabase
    .from('ep_procedures')
    .select('process_id, synced_at')
    .eq('is_closed', false)
    .order('synced_at', { ascending: true, nullsFirst: true })
    .order('process_id', { ascending: true })
    .limit(LIMITE_CONSULTA);
  if (eVivos) return { ...informe, error: `No se pudieron leer los vivos: ${eVivos.message}`, ms_total: Date.now() - t0 };
  const vivos = (filasVivos || []).map((x) => x.process_id);
  const estabaAbierto = new Set(vivos);
  if (vivos.length >= LIMITE_CONSULTA) {
    informe.aviso = [informe.aviso, `Hay ${vivos.length} vivos o más: la consulta pudo quedarse corta.`].filter(Boolean).join(' ');
  }

  const aPedir = [...new Set([...nuevos, ...vivos])];
  informe.nuevos = nuevos.length;
  informe.vivos = vivos.length;

  // --- 2. Fichas ----------------------------------------------------
  let bufProc = [];
  let bufPart = [];
  let bufActos = [];
  const idsPartDe = new Map();
  const fichasOk = [];
  const sinFicha = [];
  let cerradosHoy = 0;
  let retiradas = 0;
  let repetidas = 0;
  let muestra = null;

  async function volcarFichas() {
    if (bufProc.length === 0) return true;
    const procs = bufProc;
    const parts = bufPart;
    const actos = bufActos;
    bufProc = [];
    bufPart = [];
    bufActos = [];
    if (dry) return true;

    const wP = await escribir(supabase, 'ep_procedures', procs, 'process_id');
    const wPa = await escribir(supabase, 'ep_procedure_participants', parts, 'id');
    escritura.procedimientos.escritas += wP.escritas;
    escritura.participaciones.escritas += wPa.escritas;
    repetidas += wP.repetidas + wPa.repetidas;
    erroresEscritura.push(...wP.errores, ...wPa.errores);
    if (procs.length > 0 && wP.escritas === 0) return false;

    // Los actos nuevos de cada ficha, a la cronología. Solo los que no
    // existen: los que ya están los trajo la cronología completa y no se
    // tocan. Y solo de los procedimientos que se guardaron.
    const actosGuardados = actos.filter((a) => wP.claves.has(a.process_id));
    const wA = await escribir(supabase, 'ep_procedure_events', actosGuardados, 'id', { soloNuevos: true });
    escritura.actos_nuevos.escritas += wA.escritas;
    erroresEscritura.push(...wA.errores);

    // Un procedimiento que se cierra hoy tiene su cronología final —la
    // firma, la publicación— sin descargar, y el cron de cronologías ya no
    // mira los cerrados. Se le borra la fecha de su última cronología para
    // que la pida una vez más, con prioridad. Va aparte y no en la fila
    // del upsert: en un upsert de varias filas, una columna que falte en
    // alguna se escribe como NULL en todas.
    const recienCerrados = procs
      .filter((p) => p.is_closed && estabaAbierto.has(p.process_id) && wP.claves.has(p.process_id))
      .map((p) => p.process_id);
    if (recienCerrados.length) {
      const { error: eC } = await supabase.from('ep_procedures').update({ events_synced_at: null }).in('process_id', recienCerrados);
      if (eC) erroresEscritura.push(eC.message);
    }

    // Los ponentes que ya no están en la ficha se retiran; si no, un
    // ponente sustituido seguiría figurando. SOLO si la ficha trae
    // ponentes: una ficha que llegara sin ninguno podría ser un fallo
    // puntual de la API, y borrarlos todos sería peor que dejar uno de
    // más. Y SOLO si los nuevos se guardaron: si no, se retirarían los
    // viejos sin haber puesto los nuevos.
    if (wPa.errores.length) return true;
    for (const p of procs) {
      if (!wP.claves.has(p.process_id)) continue;
      const ids = idsPartDe.get(p.process_id) || [];
      if (ids.length === 0) continue;
      const { data, error } = await supabase
        .from('ep_procedure_participants')
        .delete()
        .eq('process_id', p.process_id)
        .not('id', 'in', listaIn(ids))
        .select('id');
      if (error) erroresEscritura.push(error.message);
      else retiradas += Array.isArray(data) ? data.length : 0;
    }
    return true;
  }

  let reintentados = 0;
  let corte = r1.corte;
  // Si se corta ya al descubrir, no se llega a pedir ninguna ficha.
  const sinDescubrir = !!parado;
  if (!parado) {
    const r2 = await enPiscina(aPedir, (pid) => pedir(`${EP}/procedures/${pid}?${FORMATO}`), {
      t0,
      tratar: (pid, r) => {
        if (!r.ok) {
          // Un 404 es que la API ya no reconoce el procedimiento. No se
          // cuenta como fallo —dejaría la ejecución en "dejó trabajo"
          // cada noche— y tampoco se cierra: eso sería inventarse un
          // dato. Se lista para revisarlo. El 20 de septiembre dos
          // procedimientos dieron 404 una noche y no la siguiente, así
          // que puede ser pasajero.
          if (r.motivo === 'HTTP 404') sinFicha.push(pid);
          else fallidos.push({ id: pid, motivo: r.motivo });
          return;
        }
        const p = r.data?.[0];
        if (!p) {
          sinFicha.push(pid);
          return;
        }
        const fila = transformarProcedimiento(p);
        if (!fila) return;
        const parts = transformarParticipaciones(p, fila.process_id);
        bufProc.push(fila);
        bufPart.push(...parts);
        for (const a of Array.isArray(p.consists_of) ? p.consists_of : []) {
          const ev = filaEvento(a, fila.process_id);
          if (ev) bufActos.push(ev);
        }
        idsPartDe.set(fila.process_id, parts.map((x) => x.id));
        fichasOk.push(fila.process_id);
        if (estabaAbierto.has(fila.process_id) && fila.is_closed) cerradosHoy += 1;
        if (!muestra) muestra = { ...fila, raw: '[...recortado]' };
      },
      volcar: volcarFichas,
    });
    parado = r2.parado;
    reintentados = r2.reintentados;
    corte = corte || r2.corte;
  }
  if (parado !== 'escritura' && !(await volcarFichas())) parado = 'escritura';

  informe.procedimientos = fichasOk.length;
  informe.cerrados_hoy = cerradosHoy;
  informe.ponentes_retirados = retiradas;
  if (repetidas) informe.repetidas_descartadas = repetidas;
  informe.escritura = escritura;
  informe.reintentados = reintentados;
  if (sinFicha.length) informe.sin_ficha = sinFicha.slice(0, 10);
  informe.fallidos = fallidos.length;
  informe.limitados_429 = parado === 'limite' ? 1 : 0;
  if (corte) informe.corte_429 = corte;
  informe.detalle_fallos = fallidos.slice(0, 5);
  if (dry) informe.muestra = muestra;

  // ¿Se está quedando atrás alguna? Cuentan las nuevas sin cargar y las
  // vivas que nadie ha refrescado en ALERTA_FICHAS_H horas.
  const vistas = new Set([...fichasOk, ...sinFicha]);
  const limiteFicha = t0 - ALERTA_FICHAS_H * 3600_000;
  const nuevasPendientes = nuevos.filter((id) => !vistas.has(id)).length;
  const atrasadas = (filasVivos || []).filter((x) => !vistas.has(x.process_id) && !(Date.parse(x.synced_at) >= limiteFicha)).length;
  informe.fichas_atrasadas = nuevasPendientes + atrasadas;
  const alDia = (parado === 'limite' || parado === 'tiempo') && !sinDescubrir && informe.fichas_atrasadas === 0;

  return veredicto(informe, {
    parado: alDia ? null : parado,
    erroresEscritura,
    fallidos,
    t0,
    hechos: fichasOk.length,
    total: aPedir.length,
    que: 'fichas',
    sinFicha,
    restoEnOtraPasada: alDia,
    corteApi: parado === 'limite',
  });
}

// =====================================================================
// EVENTOS
// =====================================================================

/**
 * Trabajo de fondo: la cronología completa, por turnos.
 *
 * Los actos nuevos de los vivos ya los añade cada noche el sync de fichas.
 * Esto completa lo que la ficha no trae —sobre todo PLENARY_ACTIVITY— y
 * vacía el atraso de cerrados. ORDEN, con lo que quepa en el tiempo:
 *
 *   1. Vivos que llevan más de ROTACION_H horas sin cronología completa,
 *      el más antiguo primero. Así cada vivo pasa al menos cada dos días.
 *   2. Cerrados pendientes, los cerrados más recientemente primero: les
 *      falta la cronología final y es lo que alguien puede estar mirando.
 *      El 20 de septiembre había unos 890, de antes de existir esta fase.
 *   3. El resto de vivos, el más antiguo primero.
 *
 * Solo cuenta como "dejó trabajo" si al terminar algún vivo lleva más de
 * ALERTA_H horas sin cronología completa. Quedarse sin tiempo con el
 * atraso de cerrados o con vivos recientes es lo normal y sale como ok.
 */
export async function sincronizarEventos({ supabase, dry = false, t0 = Date.now() }) {
  const informe = { inicio: new Date(t0).toISOString(), dry_run: dry, tipo: TIPO, fase: 'eventos' };
  const fallidos = [];
  const erroresEscritura = [];
  const escritura = { eventos: { escritas: 0 } };

  const { data: filas, error } = await supabase
    .from('ep_procedures')
    .select('process_id, is_closed, synced_at, events_synced_at')
    .or('is_closed.eq.false,events_synced_at.is.null')
    .limit(LIMITE_CONSULTA);
  if (error) return { ...informe, error: `No se pudo leer ep_procedures: ${error.message}`, ms_total: Date.now() - t0 };

  // El orden se hace aquí y no en la consulta: son tres grupos con
  // criterios distintos, que una sola ORDER BY no expresa.
  const txt = (v) => (v ? String(v) : '');
  const ms = (v) => (v ? Date.parse(v) : NaN);
  const hace = (h) => t0 - h * 3600_000;
  // Sin fecha, o con una que no se entiende, cuenta como "nunca".
  const anteriorA = (x, h) => !(ms(x.events_synced_at) >= hace(h));
  const porAntiguedad = (x, y) => txt(x.events_synced_at).localeCompare(txt(y.events_synced_at)) || txt(x.process_id).localeCompare(txt(y.process_id));

  const vivosF = (filas || []).filter((x) => !x.is_closed);
  const cerradosF = (filas || []).filter((x) => x.is_closed);
  const vivosViejos = vivosF.filter((x) => anteriorA(x, ROTACION_H)).sort(porAntiguedad);
  const vivosRecientes = vivosF.filter((x) => !anteriorA(x, ROTACION_H)).sort(porAntiguedad);
  cerradosF.sort((x, y) => txt(y.synced_at).localeCompare(txt(x.synced_at)) || txt(x.process_id).localeCompare(txt(y.process_id)));

  const vivos = new Set(vivosF.map((x) => x.process_id));
  const pendientes = [...vivosViejos, ...cerradosF, ...vivosRecientes].map((x) => x.process_id);

  informe.vivos = vivosF.length;
  informe.vivos_a_repasar = vivosViejos.length;
  informe.cerrados_pendientes = cerradosF.length;
  if ((filas || []).length >= LIMITE_CONSULTA) informe.aviso = `Hay ${filas.length} o más: la consulta pudo quedarse corta.`;

  let bufEv = [];
  let bufHechos = [];
  const hechos = [];
  let repetidas = 0;
  let sinMarcar = 0;
  const marcados = new Set();
  let muestra = null;

  async function volcarEventos() {
    if (bufHechos.length === 0) return true;
    const evs = bufEv;
    const listos = bufHechos;
    bufEv = [];
    bufHechos = [];
    if (dry) {
      for (const pid of listos) marcados.add(pid);
      return true;
    }

    const w = await escribir(supabase, 'ep_procedure_events', evs, 'id');
    escritura.eventos.escritas += w.escritas;
    repetidas += w.repetidas;
    erroresEscritura.push(...w.errores);
    if (evs.length > 0 && w.escritas === 0) return false;

    // Si algún grupo falló, NO se marca ninguno de esta tanda: marcarlos
    // diría que su cronología está al día cuando parte no se guardó. Sin
    // marcar, mañana van los primeros. Es lo que habría evitado el
    // agujero del 20 de septiembre.
    if (w.errores.length) {
      sinMarcar += listos.length;
      return true;
    }

    // La fecha se marca aunque no tuviera eventos: dice cuándo se miró
    // por última vez, no si había algo.
    const { error: eU } = await supabase
      .from('ep_procedures')
      .update({ events_synced_at: new Date().toISOString() })
      .in('process_id', listos);
    if (eU) erroresEscritura.push(eU.message);
    else for (const pid of listos) marcados.add(pid);
    return true;
  }

  const r = await enPiscina(pendientes, (pid) => pedir(`${EP}/procedures/${pid}/events?${FORMATO}`), {
    t0,
    tratar: (pid, res) => {
      if (!res.ok) {
        fallidos.push({ id: pid, motivo: res.motivo });
        return;
      }
      for (const ev of res.data || []) {
        const fila = filaEvento(ev, pid);
        if (!fila) continue;
        bufEv.push(fila);
        if (!muestra) muestra = { ...fila, raw: '[...recortado]' };
      }
      bufHechos.push(pid);
      hechos.push(pid);
    },
    volcar: volcarEventos,
    presupuestoMs: PRESUPUESTO_EVENTOS_MS,
    esperaMs: ESPERA_429_EVENTOS_MS,
    aUnaTrasCorte: true,
  });
  let parado = r.parado;
  if (parado !== 'escritura' && !(await volcarEventos())) parado = 'escritura';

  const hechosVivos = hechos.filter((pid) => vivos.has(pid)).length;
  const hechosCerrados = hechos.length - hechosVivos;

  informe.procedimientos = hechos.length;
  informe.vivos_hechos = hechosVivos;
  informe.escritura = escritura;
  if (repetidas) informe.repetidas_descartadas = repetidas;
  if (sinMarcar) informe.sin_marcar_por_error = sinMarcar;
  informe.reintentados = r.reintentados;
  informe.fallidos = fallidos.length;
  informe.limitados_429 = r.cortes;
  if (r.corte) informe.corte_429 = r.corte;
  informe.detalle_fallos = fallidos.slice(0, 5);
  if (dry) informe.muestra = muestra;

  // Lo que de verdad importa: ¿queda algún vivo con la cronología
  // completa demasiado vieja? Da igual el motivo —tiempo, fallos de la
  // API, escritura rechazada—: si pasa de ALERTA_H, se tiene que ver.
  const rezagados = vivosF.filter((x) => !marcados.has(x.process_id) && anteriorA(x, ALERTA_H)).map((x) => x.process_id);
  if (rezagados.length) informe.vivos_rezagados = rezagados.slice(0, 10);
  const restanCerrados = cerradosF.length - hechosCerrados;
  if (restanCerrados > 0) informe.atraso_cerrados = restanCerrados;
  const vivosSinRepasar = vivosF.length - hechosVivos;

  // Que la API corte no es grave por sí solo: hay otra pasada en seis
  // horas. Lo es si algún vivo se está quedando atrás.
  const grave = parado === 'escritura' || (parado === 'limite' && rezagados.length > 0);
  return veredicto(informe, {
    parado: grave ? parado : rezagados.length ? 'rezagados' : null,
    erroresEscritura,
    fallidos: [],
    t0,
    hechos: hechos.length,
    total: pendientes.length,
    que: 'cronologías',
    sinFicha: [],
    rezagados: rezagados.length,
    corteApi: parado === 'limite',
    cortadoPorTiempo: (parado === 'tiempo' || parado === 'limite') && (restanCerrados > 0 || vivosSinRepasar > 0),
    resumen: `${hechosVivos} de ${vivosF.length} vivos, ${vivosViejos.length} tocaban; ${hechosCerrados} de ${cerradosF.length} cerrados pendientes`,
  });
}

// El cierre del informe, igual para las dos fases.
//
// El error y el progreso se informan POR SEPARADO. Antes, si había error,
// la nota del corte por tiempo desaparecía: el 20 de septiembre el
// informe decía solo "la base rechazó la escritura" y ocultaba que
// además se había quedado sin tiempo en 193 de 1.121.
function veredicto(informe, { parado, erroresEscritura, fallidos, t0, hechos, total, que, sinFicha, cortadoPorTiempo = false, resumen = null, rezagados = 0, restoEnOtraPasada = false, corteApi = false }) {
  if (parado === 'escritura' || erroresEscritura.length > 0) {
    informe.error = `La base rechazó la escritura: ${erroresEscritura.slice(0, 2).join(' | ') || 'sin detalle'}`;
  }
  // Si no se pudo leer nada, es un error y no un «completo». Del 28 al
  // 30-12-2026 la API estuvo cerrada por vacaciones y las cronologías
  // constaron como «Completo: 0» con sus 236 peticiones fallidas. El corte
  // por exceso de peticiones (429) ya tiene su propio aviso.
  const fallaTodo = hechos === 0 && informe.fallidos > 0 && !corteApi;
  if (fallaTodo && !informe.error) {
    informe.error = `La API no respondió a ninguna petición: ${informe.fallidos} fallida(s), ${informe.detalle_fallos?.[0]?.motivo || 'sin detalle'}`;
  }
  const partes = [];
  if (fallaTodo) {
    informe.quedan = true;
    partes.push(`No se pudo leer ninguna de las ${total} ${que}. Van primero en la próxima pasada.${rezagados ? ` ${rezagados} vivo(s) llevan más de ${ALERTA_H} h sin cronología completa.` : ''}`);
  } else if (parado === 'limite') {
    informe.quedan = true;
    partes.push(`La API cortó por exceso de peticiones (429) y se paró en ${hechos} de ${total} ${que}. La próxima pasada empieza por lo pendiente.${rezagados ? ` ${rezagados} vivo(s) llevan más de ${ALERTA_H} h sin cronología completa.` : ''}`);
  } else if (parado === 'tiempo') {
    informe.quedan = true;
    partes.push(`Se acabó el tiempo: ${hechos} de ${total} ${que}. Mañana empieza por las que faltan.`);
  } else if (parado === 'rezagados') {
    informe.quedan = true;
    partes.push(`${rezagados} vivo(s) llevan más de ${ALERTA_H} h sin cronología completa. Van primero en la próxima pasada.`);
  } else if (parado === 'escritura') {
    informe.quedan = true;
    partes.push(`Parado al fallar la escritura: ${hechos} de ${total} ${que}.`);
  } else if (fallidos.length > 0) {
    informe.quedan = true;
    partes.push(`Terminado con ${fallidos.length} petición(es) fallida(s) tras reintentar; van primero mañana.`);
  } else if (restoEnOtraPasada) {
    // Fichas: la API cortó, pero ninguna lleva más de un día sin mirarse.
    partes.push(`Al día. Esta pasada refrescó ${hechos} de ${total} ${que}; el resto va en la siguiente.`);
  } else if (cortadoPorTiempo) {
    // Solo llega aquí la fase de cronologías: ningún vivo va con retraso y
    // lo que no dio tiempo sigue por turnos mañana.
    partes.push(`Vivos al día. La pasada paró antes de terminar: lo que falta sigue en la próxima (${informe.atraso_cerrados ?? 0} cerrados de atraso).`);
  } else if (informe.atraso_cerrados) {
    partes.push(`Vivos al día. Quedan ${informe.atraso_cerrados} cerrados pendientes para mañana.`);
  } else if (informe.error) {
    partes.push(`Recorrido completo, pero con fallos al escribir: ${hechos} de ${total} ${que}.`);
  } else {
    partes.push(informe.fallidos > 0 ? `Terminado: ${hechos} ${que}, con ${informe.fallidos} petición(es) fallida(s).` : `Completo: ${hechos} ${que}.`);
  }
  if (resumen) partes.push(`(${resumen})`);
  if (sinFicha.length) partes.push(`${sinFicha.length} sin ficha en la API: ${sinFicha.slice(0, 5).join(', ')}.`);
  informe.nota = partes.join(' ');
  informe.ms_total = Date.now() - t0;
  // El error va delante: el correo de avisos solo enseña el principio.
  return informe.error ? { error: informe.error, ...informe } : informe;
}
