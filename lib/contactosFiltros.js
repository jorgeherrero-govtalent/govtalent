// Filtros del buscador de Contactos: constantes y normalización. Sin nada
// de servidor, para poder usarlo también en el navegador (la página de
// Contactos). La parte de IA está en lib/contactos.js.

export const TIPOS_INSTITUCION = [
  'ejecutivo', 'legislativo', 'autonómico', 'local', 'institucional', 'sector público',
  'medios', 'partidos', 'agentes sociales', 'tercer sector', 'internacional', 'diplomático', 'órganos UE',
];

export const TIPO_LABEL = {
  ejecutivo: 'Gobierno y administración',
  legislativo: 'Parlamentos',
  autonómico: 'Comunidades autónomas',
  local: 'Administración local',
  institucional: 'Altas instituciones',
  'sector público': 'Sector público',
  medios: 'Medios',
  partidos: 'Partidos',
  'agentes sociales': 'Sindicatos y patronales',
  'tercer sector': 'Tercer sector',
  internacional: 'Organismos internacionales',
  diplomático: 'Embajadas en España',
  'órganos UE': 'Agencias y órganos de la UE',
};

export const BANDAS = {
  electo: 'Electo',
  alta_direccion: 'Alta dirección',
  direccion: 'Dirección',
  subdireccion: 'Subdirección',
  mando_intermedio: 'Mando intermedio',
  tecnico: 'Técnico',
  otro: 'Otros',
};

// Lo que alguien puede ser en una comisión u órgano parlamentario (sql/151).
export const PAPELES = {
  presidencia: 'Presidencia',
  vicepresidencia: 'Vicepresidencia',
  secretaria: 'Secretaría',
  portavoz: 'Portavoz',
  portavoz_adjunto: 'Portavoz adjunto',
  suplente: 'Suplente',
  miembro: 'Miembro',
};

export const FILTROS_VACIOS = {
  terminos: [],
  cargos: [],
  instituciones: [],
  unidades: [],
  comisiones: [], // comisiones y órganos parlamentarios, nacionales, autonómicos y europeos
  cargos_comision: [], // claves de PAPELES
  jurisdiccion: null,
  tipos: [],
  bandas: [],
  paises: [],
  solo_titulares: false,
  provincia: null,
  con_contacto: false,
  // Desde las cabeceras de la tabla (sql/81).
  nombre: '',
  grupos: [], // grupos del Parlamento Europeo (PPE, S&D…)
  cargos_exactos: [],
  correo: null, // 'con' | 'sin'
  con_telefono: false,
  orden: null, // nombre_asc, nombre_desc, cargo_asc…
};

export const ORDENES = ['nombre_asc', 'nombre_desc', 'cargo_asc', 'cargo_desc', 'institucion_asc', 'institucion_desc'];

const lista = (v, max = 12) =>
  Array.isArray(v)
    ? [...new Set(v.map((x) => String(x || '').trim().slice(0, 80)).filter(Boolean))].slice(0, max)
    : [];

/** Limpia y acota unos filtros (vengan de la IA o del navegador). */
export function normalizarFiltros(f = {}) {
  return {
    terminos: lista(f.terminos, 6),
    cargos: lista(f.cargos),
    instituciones: lista(f.instituciones),
    unidades: lista(f.unidades),
    comisiones: lista(f.comisiones),
    cargos_comision: lista(f.cargos_comision).filter((p) => p in PAPELES),
    jurisdiccion: ['España', 'UE'].includes(f.jurisdiccion) ? f.jurisdiccion : null,
    tipos: lista(f.tipos).filter((t) => TIPOS_INSTITUCION.includes(t)),
    bandas: lista(f.bandas).filter((b) => b in BANDAS),
    paises: lista(f.paises, 30).map((x) => x.toUpperCase()).filter((x) => /^[A-Z]{2}$/.test(x)),
    solo_titulares: f.solo_titulares === true,
    provincia: f.provincia ? String(f.provincia).trim().slice(0, 60) || null : null,
    con_contacto: f.con_contacto === true,
    nombre: typeof f.nombre === 'string' ? f.nombre.trim().slice(0, 80) : '',
    grupos: lista(f.grupos, 20),
    cargos_exactos: lista(f.cargos_exactos, 30),
    correo: ['con', 'sin'].includes(f.correo) ? f.correo : null,
    con_telefono: f.con_telefono === true,
    orden: ORDENES.includes(f.orden) ? f.orden : null,
  };
}

export function filtrosVacios(f) {
  const n = normalizarFiltros(f);
  return (
    !n.terminos.length && !n.cargos.length && !n.instituciones.length && !n.unidades.length && !n.comisiones.length && !n.cargos_comision.length &&
    !n.jurisdiccion && !n.tipos.length && !n.bandas.length && !n.paises.length && !n.solo_titulares && !n.provincia && !n.con_contacto &&
    !n.nombre && !n.correo && !n.con_telefono && !n.grupos.length && !n.cargos_exactos.length
  );
}

/** Búsqueda de reserva cuando la IA no está: la frase como términos. */
export function filtrosDeTexto(consulta) {
  const palabras = String(consulta || '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 3)
    .slice(0, 4);
  return { ...FILTROS_VACIOS, terminos: palabras };
}
