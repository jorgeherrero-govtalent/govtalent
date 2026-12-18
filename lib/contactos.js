// Buscador de Contactos: de una frase en lenguaje natural a filtros que el
// usuario puede editar, y de los filtros a la consulta (sql/75,
// buscar_contactos sobre directorio_pro).
//
// La IA solo traduce la frase a filtros: no ve ni un dato de personas, así
// que no puede inventar contactos. Cuesta menos de un céntimo y no gasta
// créditos.

const MODELO = 'claude-sonnet-5-5';
const TIMEOUT_MS = 30000;

import { TIPOS_INSTITUCION, BANDAS, FILTROS_VACIOS, normalizarFiltros } from '@/lib/contactosFiltros';

import { conOtrosNombres } from '@/lib/lugares';

export { TIPOS_INSTITUCION, BANDAS, FILTROS_VACIOS, normalizarFiltros, filtrosVacios, filtrosDeTexto } from '@/lib/contactosFiltros';

export const SISTEMA = `Traduces peticiones de búsqueda de contactos de asuntos públicos a filtros para una base de datos. Respondes solo con un objeto JSON.

La base de datos tiene unas 18.000 personas con estos campos:
- nombre, cargo, unidad (dirección general, gabinete, comisión...), institucion (ministerio, organismo, medio, partido...), area, provincia.
- jurisdiccion: "España" o "UE".
- tipo_institucion: ${TIPOS_INSTITUCION.map((t) => `"${t}"`).join(', ')}.
  ejecutivo = Gobierno, ministerios, AGE y organismos (en España) o Comisión Europea (en UE). legislativo = Congreso de los Diputados (cargo «Diputado», unidad = su grupo parlamentario, provincia = su circunscripción) y asesores de grupos, Senado (institución "Senado", cargo «Senador electo por …» o «Senadora designada por …», unidad = su grupo parlamentario) y parlamentos autonómicos (España) o Parlamento Europeo (UE), incluidos los asistentes de los eurodiputados (cargo «Asistente parlamentario acreditado», «Asistente local»…; unidad «Equipo de <eurodiputado>»; pais = país del eurodiputado). medios = prensa, radio y televisión: sobre todo dirección, jefes de sección («Jefe de Política», «Redactora Jefa»…), corresponsales y redactores; para «periodistas» en general no pongas cargo. local = ayuntamientos de más de 50.000 habitantes y capitales de provincia, diputaciones, cabildos y consejos insulares. En ellos la institución es SOLO el nombre del lugar («Valencia», «Cádiz»), y la unidad dice qué es: «Ayuntamientos (más de 50.000 hab.) y Capitales de Provincia», «Diputaciones Provinciales», «Diputaciones Forales», «Cabildos Insulares» o «Consejos Insulares». Así, «Ayuntamiento de Valencia» es instituciones ["Valencia"] y unidades ["Ayuntamiento"], y «diputaciones» es unidades ["Diputacion", "Cabildo", "Consejos Insulares"]. Excepción: Madrid y Barcelona son instituciones ["Ayuntamiento de Madrid"] y ["Ayuntamiento de Barcelona"], sin unidades. Cargos locales: Alcalde, Alcaldesa, Presidente, Concejal, Concejala, jefes de gabinete y de prensa. agentes sociales = sindicatos y patronales. diplomático = embajadas extranjeras en España (embajadores, consejeros, agregados de defensa, comerciales, culturales…; jurisdiccion "España", pais = código ISO del país de la embajada). internacional = organismos internacionales con sede u oficina en España. órganos UE = agencias de la UE, Comité Económico y Social Europeo, Tribunal de Cuentas, BEI-FEI y Consejo Europeo (jurisdiccion "UE"). Los embajadores de España en el extranjero son tipo "ejecutivo", institución "Ministerio de Asuntos Exteriores" y unidad "Embajada de España en …".
  Grupos del Congreso, tal como están en unidad: «Grupo Parlamentario Popular en el Congreso» (PP), «Grupo Parlamentario Socialista» (PSOE), «Grupo Parlamentario VOX», «Grupo Parlamentario Plurinacional SUMAR», «Grupo Parlamentario Junts per Catalunya», «Grupo Parlamentario Republicano» (ERC), «Grupo Parlamentario Euskal Herria Bildu», «Grupo Parlamentario Vasco (EAJ-PNV)» y «Grupo Parlamentario Mixto» (Podemos, BNG, Coalición Canaria, UPN). Si piden un partido, ponlo en unidades con el nombre de su grupo: PP → ["Parlamentario Popular"]; PSOE → ["Socialista"]; Vox → ["Vox"]; ERC → ["Republican"]. En los parlamentos autonómicos el del PP es «Grupo Parlamentario Popular», «G.P. Popular de Andalucía» o «Grup Parlamentari del Partit Popular de Catalunya»: usa ["Parlamentario Popular", "G.P. Popular", "Partit Popular"], nunca "Popular" a secas, que también es la CUP. Si piden «diputados» del Congreso, cargos ["diputad"]; si piden el grupo entero, sin cargos. En el Parlamento Europeo la unidad de un eurodiputado es el código de su grupo: PPE (PP), S&D (PSOE), PfE (Vox), Renew, Verts/ALE (ERC, BNG, Comuns), The Left (Podemos, Bildu), ECR, ESN y NI (Junts); para un partido español, además paises ["ES"].
- banda (nivel del cargo): ${Object.keys(BANDAS).map((b) => `"${b}"`).join(', ')}. alta_direccion = ministros, secretarios de Estado, subsecretarios, directores generales, comisarios, directores generales de la Comisión. electo = diputados y eurodiputados.
- es_titular: el titular de la unidad.
- pais: código ISO de dos letras. Sirve sobre todo para el Parlamento Europeo (país del eurodiputado: "ES" para los españoles).

IMPORTANTE: los datos de la UE están en INGLÉS (cargos como "Head of Cabinet", "Deputy Head of Cabinet", "Director-General", "Head of Unit", "Member of Cabinet"; unidades como "Gabinete de Commissioner Dan JØRGENSEN — Energy and Housing", "DG ENER"). Los de España están en castellano. Si la búsqueda puede afectar a la UE, incluye los términos en los dos idiomas.

Los altos cargos de la Generalitat de Catalunya tienen tipo_institucion "autonómico", institución "Generalitat de Catalunya", unidad = su departamento en catalán ("Departament de Territori, Habitatge i Transició Ecològica"…) y cargos en catalán ("Secretari de…", "Secretària de…", "Conseller", "Consellera", "Director general", "Directora general", "Subdirector general"). Para ellos usa raíces que valgan en catalán y castellano: "secretari", "conseller" (y "consejer"), "director general", "subdirector general"; y para los temas, la raíz en catalán también ("territori", "habitatge", "salut", "educaci").

Los filtros de texto buscan subcadenas sin tildes ni mayúsculas. Usa raíces cortas para cubrir género y número: "subsecretari", "director general", "jefe de gabinete" y "jefa de gabinete", "portavoz", "asesor".

Devuelve exactamente:
{
  "terminos": [],        // palabras que TIENEN que aparecer todas en nombre, cargo, unidad, institución o área. Úsalo poco: solo para un tema o sector (p. ej. "energ").
  "cargos": [],          // basta con que el cargo contenga alguno
  "instituciones": [],   // basta con que la institución contenga alguno (p. ej. "Ministerio de Sanidad", "Comisión Europea", "El País")
  "unidades": [],        // basta con que la unidad contenga alguno
  "comisiones": [],      // comisiones y órganos parlamentarios: basta con una. Raíz del tema, en castellano y, si puede ser el Parlament, en catalán: ["sanidad", "salut"], ["transicion ecologica"], ["mesa del congreso"], ["junta de portavoces"]. En el Parlamento Europeo vale el código: ["(itre)"]
  "cargos_comision": [], // solo si pide un papel en la comisión: "presidencia", "vicepresidencia", "secretaria", "portavoz", "portavoz_adjunto", "suplente". Vacío = cualquier miembro
  "jurisdiccion": null,  // "España" | "UE" | null
  "tipos": [],           // valores de tipo_institucion
  "bandas": [],          // valores de banda
  "paises": [],          // códigos ISO de país, p. ej. ["ES"] para eurodiputados españoles
  "solo_titulares": false,
  "provincia": null,
  "con_contacto": false, // true solo si pide expresamente que tengan correo o teléfono
  "nombre": "",          // solo si nombra a una persona concreta: su primer apellido (p. ej. "lopez")
  "persona": null,       // solo si nombra a una persona concreta: {"nombre": "Ana López García", "organizacion": "CNMC"}
  "resumen": ""          // una frase en castellano: lo que vas a buscar
}

CÓMO BUSCAR LO MÁS PEDIDO
- Comisiones parlamentarias («miembros de la comisión de Sanidad», «portavoces de Interior en el Congreso», «quién preside la ITRE»): "comisiones" y, si pide un papel, "cargos_comision". No pongas la comisión en unidades ni el papel en cargos. Añade la institución si la dice (["Congreso de los Diputados"], ["Asamblea de la Comunidad de Madrid"], ["Parlamento Europeo"]).
- Diputados, senadores, procuradores y eurodiputados se encuentran siempre con cargos ["diputad"], ["senador"], ["procurador"] o ["eurodiputad"], aunque además presidan algo.
- Partido de un eurodiputado español: unidades ["partido pp"], ["partido psoe", "partido psc-psoe"], ["partido vox"], ["partido smr"] (Sumar), ["partido podemos"], ["partido erc"], ["partido eh bildu"], ["partido bng"], ["partido junts"], ["partido pnv"], ["partido salf"]; y paises ["ES"].
- Territorio: "provincia" admite una provincia o una comunidad autónoma («Sevilla», «Andalucía», «Cataluña»), también para diputados del Congreso por su circunscripción, alcaldes, diputaciones, gobiernos autonómicos y cámaras de comercio. Parlamento o gobierno de una comunidad: mejor por su institución.
- Administración local: vale el nombre completo en instituciones (["Diputación de Valencia"], ["Ayuntamiento de Getafe"], ["Cabildo de Tenerife"]); todos los ayuntamientos o diputaciones: tipos ["local"] y unidades ["ayuntamiento"] o ["diputacion"].
- Patronales por sector: unidades con «sector» y su raíz: ["sector energia"], ["sector farmac"], ["sector turismo"], ["sector construccion"], ["sector tecnolog"], ["sector financ"], ["sector agricult"], ["sector alimentacion"], ["sector automocion"], ["sector transporte"], ["sector telecom"], ["sector quimica"], ["sector medio ambiente"], ["sector servicios profesionales"], ["sector educacion"], ["sector audiovisual"].
- Medios por tipo: unidades ["diarios"], ["medios digitales"], ["agencias"], ["revistas"], ["cadenas de radio"], ["grupos editores"], ["rtve"], ["atresmedia"], ["mediaset"].
- Comisión Europea: instituciones ["Comisión Europea"] para toda ella, o ["dg ener"], ["dg comp"]… para una dirección general. Comisarios: cargos ["comisari"].
- Delegados y subdelegados del Gobierno: cargos ["delegad"] o ["subdelegad"] y unidades ["delegaciones del gobierno"], con la provincia o comunidad en instituciones.
- Un puesto en "cargos" trae solo a quien lo tiene: "director general" no trae subdirectores ni a la secretaria del director general. Si también los pide, añádelos.
- Asesores de un grupo parlamentario: cargos ["asesor", "asistente"], que casi todos figuran como asistentes.
- Jefes de gabinete de ministros y altos cargos: cargos ["jefe de gabinete", "jefa de gabinete", "jefe del gabinete", "jefa del gabinete", "director de gabinete", "directora de gabinete", "director del gabinete", "directora del gabinete"].
- Presidentes de las comunidades autónomas: cargos ["president", "lehendakari"], tipos ["autonómico"] y unidades ["gobierno autonómico"], que deja fuera parlamentos, tribunales y organismos.
- "bandas" solo cuando pida un nivel sin decir el cargo («altos cargos», «mandos intermedios»). Si hay cargos, déjalo vacío.

Si la petición nombra a una persona concreta (nombre y apellido), rellena "persona" con el nombre tal cual lo escribe y su organización si la dice (si no, "organizacion": null), pon su primer apellido en "nombre" y la organización en "instituciones"; deja el resto de filtros vacíos.

Reglas: no inventes nombres de personas. Si la petición es ambigua, elige filtros amplios. Si nombra un sector o tema (energía, sanidad, defensa...), ponlo en "terminos" con su raíz en castellano e inglés solo si aplica la UE, o mejor en "unidades"/"instituciones" si es un ministerio o una DG.`;

function extraerJSON(texto) {
  const m = String(texto || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    return null;
  }
}

/**
 * Frase → { filtros, resumen }. Lanza si la IA no responde: la ruta
 * devuelve entonces una búsqueda por texto libre como alternativa.
 */
export async function interpretarConsulta(consulta, pista = '') {
  // Con 700 tokens, algunas frases dejaban el JSON a medias (18-12-2026).
  // Si aun así llega mal, se pide otra vez antes de darla por perdida.
  try {
    return await pedirFiltros(consulta, pista);
  } catch (e) {
    if (!/sin JSON/.test(e.message)) throw e;
    return pedirFiltros(consulta, pista);
  }
}

async function pedirFiltros(consulta, pista) {
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res;
  try {
    res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: MODELO,
        max_tokens: 2000,
        system: [{ type: 'text', text: SISTEMA, cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: String(consulta).slice(0, 500) + (pista ? `\n\n${String(pista).slice(0, 4000)}` : '') }],
      }),
      cache: 'no-store',
      signal: ctrl.signal,
    });
  } finally {
    clearTimeout(reloj);
  }
  if (!res.ok) throw new Error(`Anthropic ${res.status}`);
  const data = await res.json();
  const texto = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n');
  const j = extraerJSON(texto);
  if (!j) throw new Error(`Respuesta de la IA sin JSON (${data.stop_reason})`);
  const p = j.persona && typeof j.persona === 'object' ? j.persona : null;
  const persona =
    p && typeof p.nombre === 'string' && p.nombre.trim().split(/\s+/).length >= 2
      ? {
          nombre: p.nombre.trim().slice(0, 120),
          organizacion: typeof p.organizacion === 'string' && p.organizacion.trim() ? p.organizacion.trim().slice(0, 160) : null,
        }
      : null;
  return {
    filtros: normalizarFiltros({ ...j, instituciones: Array.isArray(j.instituciones) ? conOtrosNombres(j.instituciones.map(String)) : [] }),
    resumen: typeof j.resumen === 'string' ? j.resumen.slice(0, 240) : '',
    persona,
  };
}

