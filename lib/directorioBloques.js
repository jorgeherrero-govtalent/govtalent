// Bloques y niveles de la Base de datos: cómo se reparten las personas de
// directorio_pro. Lo usan la página (navegador) y la versión gratuita
// (lib/directorioLibre.js, servidor), para que las dos cuenten igual.

export const BLOQUES = [
  { value: 'instituciones', label: 'Instituciones', nivel: 'Nivel', entidad: 'Institución' },
  { value: 'organizaciones', label: 'Organizaciones', nivel: 'Tipo de organización', entidad: 'Organización' },
  { value: 'medios', label: 'Medios y actores sociales', nivel: 'Tipo de medio', entidad: 'Medio u organización' },
  // El último (Jorge, 19-12-2026): se entra por Instituciones, que es donde
  // más aporta GovTalent, y no por «20 minutos», que era el primero de «Todo».
  { value: 'todas', label: 'Todo', entidad: 'Institución u organización' },
];

// Orden de los niveles dentro de cada bloque en el filtro.
export const NIVELES = {
  instituciones: [
    'Administración General del Estado',
    'Congreso de los Diputados',
    'Senado',
    'Comunidades autónomas',
    'Administración local',
    'Altas instituciones del Estado',
    'Otros organismos públicos',
    'Comisión Europea',
    'Parlamento Europeo',
    'Agencias y órganos de la UE',
    'Cuerpo diplomático',
  ],
  organizaciones: ['Patronales', 'Sociedades estatales', 'Corporaciones de Derecho Público'],
  medios: ['Prensa', 'Radio y televisión', 'Partidos políticos', 'Sindicatos', 'ONG', 'Organismos internacionales'],
};

export const ORDEN_NIVELES = Object.values(NIVELES).flat();

// Las filas de la Agenda de la Comunicación (sql/69-71) traen su categoría de
// origen en categoria_unidad.
const POR_CATEGORIA = {
  ministerio: ['instituciones', 'Administración General del Estado'],
  organismo_age: ['instituciones', 'Administración General del Estado'],
  delegacion_gobierno: ['instituciones', 'Administración General del Estado'],
  ccaa: ['instituciones', 'Comunidades autónomas'],
  local: ['instituciones', 'Administración local'],
  alta_institucion: ['instituciones', 'Altas instituciones del Estado'],
  entidad_publica: ['instituciones', 'Otros organismos públicos'],
  investigacion: ['instituciones', 'Otros organismos públicos'],
  universidad: ['instituciones', 'Otros organismos públicos'],
  camara_comercio: ['organizaciones', 'Corporaciones de Derecho Público'],
  corporacion_derecho_publico: ['organizaciones', 'Corporaciones de Derecho Público'],
  consejo_audiovisual: ['instituciones', 'Otros organismos públicos'],
  patronal: ['organizaciones', 'Patronales'],
  sociedad_estatal: ['organizaciones', 'Sociedades estatales'],
  prensa: ['medios', 'Prensa'],
  radio_tv: ['medios', 'Radio y televisión'],
  partido: ['medios', 'Partidos políticos'],
  sindicato: ['medios', 'Sindicatos'],
  ong: ['medios', 'ONG'],
  religiosa: ['medios', 'ONG'],
  organismo_internacional: ['medios', 'Organismos internacionales'],
};

/** Bloque y nivel de una fila de directorio_pro. */
// Fuentes cargadas en bloque (sql/78): Lista del Cuerpo Diplomático,
// embajadores de España y EU Whoiswho. Se clasifican por su categoría.
const POR_FUENTE = {
  embajada: ['instituciones', 'Cuerpo diplomático'],
  organismo_internacional: ['medios', 'Organismos internacionales'],
  embajada_espana: ['instituciones', 'Administración General del Estado'],
  parlamento_europeo: ['instituciones', 'Parlamento Europeo'],
  comision_europea: ['instituciones', 'Comisión Europea'],
  organo_ue: ['instituciones', 'Agencias y órganos de la UE'],
};

export function clasificar(f) {
  if (String(f.id || '').startsWith('fuente:')) {
    if (POR_FUENTE[f.categoria_unidad]) return POR_FUENTE[f.categoria_unidad];
    // Altos cargos y directorios autonómicos o locales cargados como fuente
    // (Generalitat, 13-10-2026; búsquedas fuera de GovTalent): por su tipo.
    if (f.tipo_institucion === 'autonómico') return ['instituciones', 'Comunidades autónomas'];
    if (f.tipo_institucion === 'local') return ['instituciones', 'Administración local'];
    return ['instituciones', 'Otros organismos públicos'];
  }
  if (f.jurisdiccion === 'UE') {
    return ['instituciones', f.tipo_institucion === 'legislativo' ? 'Parlamento Europeo' : 'Comisión Europea'];
  }
  const id = String(f.id || '');
  if (id.startsWith('agenda:')) {
    return POR_CATEGORIA[f.categoria_unidad] || ['instituciones', 'Otros organismos públicos'];
  }
  // Parlamentos autonómicos (sql/92): diputados y técnicos de grupo.
  // El Senado comparte tablas con ellos (sql/118): sus ids son 'ccaa-legislativo:senado:…'.
  if (id.startsWith('ccaa-legislativo:senado:')) return ['instituciones', 'Senado'];
  if (id.startsWith('ccaa-legislativo')) return ['instituciones', 'Comunidades autónomas'];
  if (id.startsWith('es-legislativo')) return ['instituciones', 'Congreso de los Diputados'];
  return ['instituciones', 'Administración General del Estado'];
}
