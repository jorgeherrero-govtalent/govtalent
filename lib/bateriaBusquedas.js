// =====================================================================
// Batería de búsquedas (18-12-2026): lo que cualquier usuario puede pedir y
// ya tenemos. Cada una dice cuántas personas tienen que salir, contado en las
// tablas, y cómo tiene que ser cada persona. La pasa /api/cron/bateria-busquedas
// cada vez que cambian las instrucciones de la IA o esta lista, y una vez por
// semana, y deja el resultado en busquedas_bateria. Si se añade una fuente o
// un cliente encuentra un fallo, se añade aquí su frase.
//
// [frase, mínimo, máximo, { campo: expresión que deben cumplir todas }]
// =====================================================================

const CONGRESO = { institucion: /congreso/i };
const EUROPA = { institucion: /parlamento europeo/i };

export const BATERIA = [
  // Congreso
  ['diputados del congreso del grupo parlamentario popular', 130, 145, { ...CONGRESO, unidad: /popular/i }],
  ['diputados del PSOE en el Congreso', 115, 130, { ...CONGRESO, unidad: /socialista/i }],
  ['Diputados de Vox en el Congreso', 30, 35, { ...CONGRESO, unidad: /vox/i }],
  ['diputados de Sumar', 24, 30, { unidad: /sumar/i }],
  ['diputados de Junts en el Congreso', 7, 8, { ...CONGRESO, unidad: /junts/i }],
  ['diputados de ERC en el Congreso', 7, 8, { ...CONGRESO, unidad: /republican/i }],
  ['diputados del Congreso por Sevilla', 10, 14, { ...CONGRESO, provincia: /sevilla/i }],
  ['diputados andaluces del PP en el Congreso', 20, 40, { ...CONGRESO, unidad: /popular/i }],
  ['Diputados en el Congreso por Andalucía', 61, 61, { ...CONGRESO, provincia: /almer|c[aá]diz|c[oó]rdoba|granada|huelva|ja[eé]n|m[aá]laga|sevilla/i }],
  ['diputados catalanes en el Congreso', 46, 50, { ...CONGRESO, provincia: /barcelona|girona|lleida|tarragona/i }],
  ['senadores por Galicia', 1, 30, { institucion: /senado/i }],
  ['diputados nacionales por Barcelona', 30, 34, { ...CONGRESO, provincia: /barcelona/i }],
  ['miembros de la comisión de Sanidad del Congreso', 40, 50, CONGRESO],
  ['portavoces de la comisión de Sanidad del Congreso', 8, 14, CONGRESO],
  ['presidente de la comisión de Industria del Congreso', 1, 2, CONGRESO],
  ['Mesa del Congreso', 8, 12, CONGRESO],
  ['presidentes de las comisiones del Congreso', 30, 45, CONGRESO],
  ['diputados en la comisión de Transición Ecológica', 35, 120, { tipo_institucion: /legislativo/ }],
  ['asesores del grupo socialista en el Congreso', 70, 100, { unidad: /socialista/i }],
  // Senado
  ['senadores', 65, 80, { institucion: /senado/i }],
  ['senadores del PP', 36, 42, { institucion: /senado/i, unidad: /popular/i }],
  ['senadores socialistas', 10, 30, { institucion: /senado/i, unidad: /socialista/i }],
  // Parlamentos autonómicos
  ['Diputados del grupo socialista en Andalucía', 26, 60, { unidad: /socialista/i }],
  ['diputados del PP en la Asamblea de Madrid', 60, 75, { institucion: /asamblea/i, unidad: /popular/i }],
  ['diputados de Vox en el parlamento andaluz', 10, 20, { institucion: /andaluc/i, unidad: /vox/i }],
  ['diputados del Parlament de Catalunya de Junts', 30, 40, { institucion: /parlament/i, unidad: /junts/i }],
  ['diputados de Compromís en las Cortes Valencianas', 12, 18, { institucion: /corts|cortes/i, unidad: /comprom/i }],
  ['procuradores de las Cortes de Castilla y León', 78, 85, { institucion: /castilla y le/i }],
  ['comisión de sanidad de la Asamblea de Madrid', 14, 20, { institucion: /madrid/i }],
  ['portavoces de economía en el Parlamento de Andalucía', 3, 14, { institucion: /andaluc/i }],
  // Europa
  ['eurodiputados españoles', 58, 62, { ...EUROPA, pais: /^ES$/ }],
  ['eurodiputados del PP español', 20, 24, { ...EUROPA, pais: /^ES$/ }],
  ['eurodiputados del PSOE', 18, 22, { ...EUROPA, pais: /^ES$/ }],
  ['eurodiputados de Vox', 6, 6, { ...EUROPA, pais: /^ES$/ }],
  ['españoles en la comisión ITRE', 9, 13, { ...EUROPA, pais: /^ES$/ }],
  ['miembros de la comisión de Agricultura del Parlamento Europeo', 80, 140, EUROPA],
  ['comisarios europeos', 25, 30, { cargo: /comisari|presidenta|representante/i }],
  ['DG Energía de la Comisión Europea', 40, 60, {}],
  ['directores generales de la Comisión Europea', 20, 90, { jurisdiccion: /UE/ }],
  ['asistentes de los eurodiputados españoles', 200, 300, EUROPA],
  // Gobierno de España
  ['ministros del Gobierno', 20, 50, { cargo: /ministr/i }],
  ['Directores generales de los 22 ministerios de España', 180, 260, { tipo_institucion: /ejecutivo/, cargo: /^director/i }],
  ['secretarios de Estado', 60, 100, { cargo: /secretari[oa] de estado/i }],
  ['subsecretarios de los ministerios', 20, 60, { cargo: /subsecretari/i }],
  ['Subdirectores del Ministerio de Industria', 20, 60, { institucion: /industria/i }],
  ['jefes de gabinete de los ministerios', 60, 160, { tipo_institucion: /ejecutivo/ }],
  ['directores generales del Ministerio de Sanidad', 4, 20, { institucion: /sanidad/i }],
  ['delegados del Gobierno', 17, 40, { cargo: /delegad/i }],
  ['subdelegada del Gobierno en Cádiz', 1, 4, {}],
  ['Embajadores de España', 105, 125, { cargo: /embajador/i }],
  ['embajadores extranjeros en España', 80, 140, { tipo_institucion: /diplom/ }],
  // Comunidades autónomas
  ['presidentes de las comunidades autónomas', 17, 22, { cargo: /president|lehendakari/i }],
  ['consejeros de Sanidad de las comunidades autónomas', 10, 30, { cargo: /consej|consell/i }],
  ['altos cargos de la Junta de Andalucía', 30, 400, { institucion: /andaluc/i }],
  ['directores generales de la Generalitat de Catalunya', 40, 200, { institucion: /catalunya|generalitat/i, cargo: /^director/i }],
  // Administración local
  ['alcaldes de Andalucía', 27, 32, { cargo: /alcald/i }],
  ['alcaldes de la provincia de Madrid', 20, 26, { cargo: /alcald/i }],
  ['alcaldes de ciudades catalanas', 20, 28, { cargo: /alcald/i }],
  ['Alcaldesa de getafe', 1, 2, { cargo: /alcald/i }],
  ['Diputación de Valencia', 2, 3, { tipo_institucion: /local/ }],
  ['presidentes de diputaciones provinciales', 35, 60, { cargo: /president/i }],
  ['concejales del Ayuntamiento de Madrid', 30, 120, { institucion: /madrid/i }],
  ['responsables de comunicación de ayuntamientos', 40, 260, { tipo_institucion: /local/ }],
  // Medios, patronales y demás
  ['patronales del sector de la energía', 33, 60, { tipo_institucion: /agentes|sector/ }],
  ['patronales farmacéuticas', 12, 30, {}],
  ['directores de periódicos', 100, 900, { tipo_institucion: /medios/ }],
  ['directores de medios digitales', 70, 200, { tipo_institucion: /medios/ }],
  ['corresponsales', 50, 120, {}],
  ['Periodistas de economía en medios nacionales', 40, 140, { tipo_institucion: /medios/ }],
  ['Colegios Profesionales en España', 20, 1500, {}],
  ['Presidentes y secretarios de las Cámaras de Comercio de España', 100, 200, { cargo: /president|secretari/i }],
  ['director general de FIAB', 1, 2, {}],
  ['dirección de comunicación de los partidos políticos', 5, 60, { tipo_institucion: /partidos/ }],
];

const sinTildes = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '');

/** Cuántas de las personas no son lo que se ha pedido. */
export function ajenas(filas, reglas = {}) {
  return (filas || []).filter((f) => Object.entries(reglas).some(([campo, re]) => !(re.test(String(f[campo] ?? '')) || re.test(sinTildes(f[campo]))))).length;
}

/** Bien: entre el mínimo y el máximo, y como mucho un 5 % de personas que no tocan. */
export function valorar([, minimo, maximo, reglas], { total, filas }) {
  const n = ajenas(filas, reglas);
  const detalle = total < minimo ? 'faltan' : maximo && total > maximo ? 'sobran' : n > filas.length * 0.05 ? 'ajenas' : null;
  return { bien: !detalle, ajenas: n, detalle };
}
