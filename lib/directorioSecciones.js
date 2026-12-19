// Las secciones de la Base de datos en la cuenta gratuita (Jorge,
// 19-12-2026): lo mejor que tenemos, cada cosa en su pestaña. Comunidades
// autónomas, administración local, medios y cuerpo diplomático no tienen
// pestaña: salen en «Todo» y al buscar. Las usan la pantalla y el servidor.

export const SECCIONES = [
  { value: 'cortes', label: 'Congreso y Senado', entidad: 'Cámara' },
  { value: 'ue', label: 'Unión Europea', nivel: 'Institución europea', entidad: 'Institución' },
  { value: 'gobierno', label: 'Moncloa y ministerios', entidad: 'Institución' },
  { value: 'reguladores', label: 'Reguladores', entidad: 'Organismo' },
  { value: 'organizaciones', label: 'Patronales y asociaciones', nivel: 'Tipo de organización', entidad: 'Organización' },
  { value: 'todas', label: 'Todo', entidad: 'Institución u organización' },
];

export const NIVELES_SECCION = {
  cortes: ['Congreso de los Diputados', 'Senado'],
  ue: ['Comisión Europea', 'Parlamento Europeo', 'Agencias y órganos de la UE'],
  organizaciones: ['Patronales', 'Corporaciones de Derecho Público', 'Sociedades estatales'],
};

const DE_NIVEL = new Map(Object.entries(NIVELES_SECCION).flatMap(([s, l]) => l.map((n) => [n, s])));

/** La sección de una persona, o null. `regulador`: si su institución lo es. */
export function seccionDe(nivel, regulador) {
  if (regulador) return 'reguladores';
  if (nivel === 'Administración General del Estado') return 'gobierno';
  return DE_NIVEL.get(nivel) || null;
}
