// =====================================================================
// Buscador unificado, paso 1: de la frase al plan de búsqueda FUERA del
// directorio (empresas, asociaciones y medios, con Coresignal). Los filtros
// de dentro los sigue sacando lib/contactos.js.
//
// La IA solo traduce la frase: no ve ni un dato de personas.
// =====================================================================

const MODELO = 'claude-sonnet-5-5';
const TIMEOUT_MS = 30000;

const SISTEMA = `Traduces peticiones de búsqueda de profesionales a filtros para dos bases de datos. Respondes solo con un objeto JSON.

BASE 1, el directorio de GovTalent: cargos públicos de España y la UE (gobiernos, ministerios, organismos, parlamentos, comunidades autónomas, embajadas, agencias), partidos, medios de comunicación, sindicatos, patronales, asociaciones y tercer sector. NO tiene empresas privadas.
BASE 2, perfiles profesionales tipo LinkedIn: se usa SOLO para empresas, consultoras, despachos, asociaciones, patronales, fundaciones y medios. NO se usa para cargos públicos, con una excepción: un ayuntamiento, diputación, cabildo o consejo insular CONCRETO.

Decide en qué bases hay que buscar:
- Solo cargos públicos, políticos, administraciones o embajadas: dentro true, fuera false.
- Empresas o consultoras: dentro false, fuera true.
- Asociaciones, patronales, sindicatos, fundaciones o medios (también periodistas, redactores y corresponsales): las dos true.
- Administración local en general («alcaldes de Andalucía», «presidentes de diputaciones»): dentro true, fuera false.
- Uno o varios ayuntamientos, diputaciones, cabildos o consejos insulares nombrados («Diputación de Barcelona», «cultura en el Ayuntamiento de Málaga»): las dos true, y rellena "entidades_locales". En "funciones" pon el área si la dice (["cultura","cultural"]); si no dice cargo ni área, "directivos" true.
- Petición mezclada o ambigua: las dos true.

Los textos de la base 2 están escritos por cada persona, en castellano, inglés o catalán. Se comparan frases seguidas dentro del cargo, sin raíces: escribe las formas completas, en masculino y femenino, y en los idiomas habituales.

Devuelve exactamente:
{
  "dentro": true,
  "fuera": true,
  "funciones": [],         // a qué se dedica la persona, como saldría en su cargo, sin el nivel. P. ej. ["asuntos públicos","public affairs","relaciones institucionales","institutional relations","institutional affairs","government affairs","government relations","public policy","corporate affairs","afers públics","relacions institucionals"]. Vacío si solo pide un nivel («secretarios generales de patronales»: entonces va en "cargos").
  "cargos": [],            // cargos exactos cuando la petición es de un cargo concreto: ["secretario general","secretaria general","secretary general"]. Vacío si ya está en funciones. SOLO los que pide: si pide secretarios generales, no añadas directores generales. Para periodistas: ["periodista","redactor","redactora","redactor jefe","redactora jefa","jefe de sección","jefa de sección","corresponsal","reportero","reportera","journalist","reporter","correspondent"]; si piden una sección (política, economía), no la pongas en el cargo: casi nadie la escribe.
  "directivos": false,     // true si pide directores, responsables, jefes o directivos de esas funciones. Si SOLO pide socios o fundadores, false
  "socios": false,         // true si pide socios, partners, fundadores, consejeros delegados o dueños de empresas dedicadas a algo. Quien lo es casi nunca escribe la especialidad en su cargo: se busca por lo que hace su empresa
  "palabras_empresa": [],  // a qué se dedica la empresa, en castellano y en inglés. Obligatorio si "socios" es true. P. ej. ["public affairs","asuntos públicos","lobbying","government relations"]
  "sectores": [],          // sectores de la empresa con los nombres de LinkedIn EN INGLÉS. Incluye los nombres nuevos y los antiguos: ["Electric Power Generation","Utilities","Oil and Gas","Renewable Energy"], ["Pharmaceutical Manufacturing","Biotechnology Research"], ["Banking","Financial Services"], ["Industry Associations"] (patronales y asociaciones empresariales: solo ese; añade ["Civic and Social Organizations","Non-profit Organizations"] únicamente si pide ONG, fundaciones o asociaciones sociales), ["Defense and Space Manufacturing","Aviation and Aerospace Component Manufacturing"], ["Government Relations","Public Policy Offices","Public Relations and Communications Services"] (consultoras de asuntos públicos), ["Broadcast Media Production and Distribution","Newspaper Publishing","Newspapers","Online Audio and Video Media","Broadcast Media","Book and Periodical Publishing","Media Production"]
  "empresas": [],          // solo si nombra empresas concretas: ["Iberdrola","Repsol"]
  "entidades_locales": [], // solo administraciones locales nombradas, con TODAS las formas en que la gente las escribe, en castellano y en la lengua propia, y siempre con el tipo delante: ["Diputación de Barcelona","Diputación Provincial de Barcelona","Diputació de Barcelona"], ["Ayuntamiento de Valencia","Ajuntament de València"], ["Diputación Foral de Bizkaia","Bizkaiko Foru Aldundia"], ["Cabildo de Tenerife","Cabildo Insular de Tenerife"]
  "zonas": [],             // ciudad, provincia o comunidad, en castellano y en inglés si cambia: ["Madrid"], ["Catalonia","Cataluña","Barcelona"], ["Basque Country","País Vasco","Bilbao"]. Vacío si es toda España
  "pais": "Spain",         // en inglés. "Spain" salvo que pida otro país
  "empleados_min": null,   // número, solo si pide un tamaño mínimo
  "persona": null,         // solo si nombra a una persona concreta: {"nombre":"Ana López García","organizacion":"Repsol"}
  "resumen": ""            // una frase en castellano: lo que vas a buscar
}

No inventes empresas ni personas. Si la petición no dice sector, deja "sectores" vacío.`;

const lista = (v, max = 16) =>
  Array.isArray(v) ? [...new Set(v.map((x) => String(x || '').trim().slice(0, 80)).filter((x) => x.length > 1))].slice(0, max) : [];

/** Limpia y acota el plan (venga de la IA o de una prueba). */
export function normalizarPlan(j = {}) {
  const p = j.persona && typeof j.persona === 'object' ? j.persona : null;
  const nombre = typeof p?.nombre === 'string' ? p.nombre.trim().slice(0, 120) : '';
  const plan = {
    dentro: j.dentro !== false,
    fuera: j.fuera === true,
    funciones: lista(j.funciones),
    cargos: lista(j.cargos),
    directivos: j.directivos === true,
    socios: j.socios === true && lista(j.palabras_empresa).length > 0,
    palabrasEmpresa: lista(j.palabras_empresa),
    sectores: lista(j.sectores),
    empresas: lista(j.empresas, 20),
    zonas: lista(j.zonas, 10),
    pais: typeof j.pais === 'string' && j.pais.trim() ? j.pais.trim().slice(0, 60) : 'Spain',
    empleadosMin: Number(j.empleados_min) > 0 ? Math.floor(Number(j.empleados_min)) : null,
    persona: nombre.split(/\s+/).length >= 2 ? { nombre, organizacion: typeof p.organizacion === 'string' && p.organizacion.trim() ? p.organizacion.trim().slice(0, 160) : null } : null,
    resumen: typeof j.resumen === 'string' ? j.resumen.slice(0, 240) : '',
  };
  // Una administración local nombrada: manda su nombre. Ni sector ni zona, que
  // dejarían fuera a quien vive en otro sitio.
  plan.local = lista(j.entidades_locales).filter((n) => /ayuntamiento|ajuntament|concello|udal|diputaci|deputaci|aldundi|cabildo|consell|consejo insular/i.test(n));
  if (plan.local.length && !plan.persona) {
    Object.assign(plan, { dentro: true, fuera: true, empresas: plan.local, sectores: [], zonas: [], socios: false, empleadosMin: null });
    if (!plan.funciones.length && !plan.cargos.length) plan.directivos = true;
    return plan;
  }
  // Sin nada concreto que pedir fuera, no se gasta: saldría cualquiera.
  if (!plan.persona && !plan.socios && !plan.funciones.length && !plan.cargos.length && !(plan.directivos && (plan.empresas.length || plan.sectores.length))) plan.fuera = false;
  return plan;
}

function extraerJSON(texto) {
  const m = String(texto || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    return null;
  }
}

export async function planificar(frase) {
  try {
    return await pedirPlan(frase);
  } catch (e) {
    if (!/sin JSON/.test(e.message)) throw e;
    return pedirPlan(frase);
  }
}

async function pedirPlan(frase) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: MODELO,
      max_tokens: 2000,
      system: [{ type: 'text', text: SISTEMA, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: String(frase).slice(0, 500) }],
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Anthropic ${res.status}`);
  const data = await res.json();
  const j = extraerJSON((data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n'));
  if (!j) throw new Error(`Respuesta de la IA sin JSON (${data.stop_reason})`);
  return normalizarPlan(j);
}
