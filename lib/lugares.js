// Lugares con dos nombres oficiales o habituales. En el directorio suele estar
// solo uno («Bizkaia»), y el usuario escribe el otro («Vizcaya»). Sin
// servidor: se puede usar en cualquier sitio.

const NOMBRES = [
  ['Vizcaya', 'Bizkaia'], ['Guipúzcoa', 'Gipuzkoa'], ['Álava', 'Araba'], ['La Coruña', 'A Coruña', 'Coruña'], ['Orense', 'Ourense'],
  ['Gerona', 'Girona'], ['Lérida', 'Lleida'], ['Ibiza', 'Eivissa'], ['Castellón', 'Castelló'], ['Alicante', 'Alacant'], ['Elche', 'Elx'],
  ['San Sebastián', 'Donostia'], ['Pamplona', 'Iruña'], ['Vitoria', 'Gasteiz'], ['Menorca', 'Minorca'], ['Játiva', 'Xàtiva'], ['Alcoy', 'Alcoi'], ['Sagunto', 'Sagunt'],
];

const limpio = (t) => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const comoPalabra = (texto, nombre) => new RegExp(`(^|[^a-z])${limpio(nombre)}([^a-z]|$)`).test(limpio(texto));

/** ['Vizcaya'] → ['Vizcaya', 'Bizkaia']. Deja igual lo que no conoce. */
export function conOtrosNombres(lista) {
  const salida = new Set(lista);
  for (const t of lista) {
    const grupo = NOMBRES.find((g) => g.some((n) => limpio(n) === limpio(t)));
    if (grupo) grupo.forEach((n) => salida.add(n));
  }
  return [...salida];
}

/** Nombre único del lugar que aparece en un texto, para comparar: «bizkaia» para los dos. */
export function unificarLugares(texto) {
  let t = limpio(texto);
  for (const g of NOMBRES) {
    const unico = limpio(g[g.length - 1]);
    for (const n of g) if (comoPalabra(t, n)) t = t.replace(new RegExp(`(^|[^a-z])${limpio(n)}(?=[^a-z]|$)`, 'g'), `$1${unico}`);
  }
  return t;
}

// Comunidades y provincias, con cómo se reconocen en una frase.
const TERRITORIOS = [
  ['Andalucía', 'andaluci|andaluz|andaluces'], ['Aragón', 'aragon'], ['Asturias', 'asturia'], ['Baleares', 'balear'], ['Canarias', 'canari[ao]s?\\b'], ['Cantabria', 'cantabr'],
  ['Castilla y León', 'castilla y leon|castellanoleon'], ['Castilla-La Mancha', 'castilla[- ]la mancha|manche'], ['Cataluña', 'catalu|catala'], ['Comunidad Valenciana', 'comuni(dad|tat) valenciana|valencian[ao]s?\\b'],
  ['Extremadura', 'extremadura|extreme[nñ]'], ['Galicia', 'galicia|galleg'], ['Navarra', 'navarr'], ['País Vasco', 'pais vasco|euskadi|vasc[ao]s?\\b'], ['La Rioja', 'la rioja|riojan'], ['Murcia', 'murcia'],
  ...['Almería', 'Cádiz', 'Córdoba', 'Granada', 'Huelva', 'Jaén', 'Málaga', 'Sevilla', 'Huesca', 'Teruel', 'Zaragoza', 'Ávila', 'Burgos', 'Palencia', 'Salamanca', 'Segovia', 'Soria', 'Valladolid', 'Zamora',
    'Albacete', 'Ciudad Real', 'Cuenca', 'Guadalajara', 'Toledo', 'Barcelona', 'Girona', 'Lleida', 'Tarragona', 'Alicante', 'Castellón', 'Badajoz', 'Cáceres', 'Lugo', 'Ourense', 'Pontevedra',
    'Bizkaia', 'Gipuzkoa', 'Álava', 'Ceuta', 'Melilla', 'Madrid', 'Valencia'].map((n) => [n, `${n.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()}\\b`]),
];

/** El territorio que dice una frase, o null si no dice ninguno o dice varios. */
export function territorioDe(frase) {
  const t = limpio(frase);
  const dichos = TERRITORIOS.filter(([, r]) => new RegExp(`\\b(${r})`).test(t));
  return dichos.length === 1 ? { nombre: dichos[0][0], en: (texto) => new RegExp(`\\b(${dichos[0][1]})`).test(limpio(texto)) } : null;
}

const TIPOS_LOCALES = [
  [/^ayuntamientos/i, 'Ayuntamiento de'], [/^diputaciones provinciales/i, 'Diputación de'], [/^diputaciones forales/i, 'Diputación Foral de'],
  [/^cabildos/i, 'Cabildo de'], [/^consejos insulares/i, 'Consejo Insular de'],
];

/** En el directorio, un ayuntamiento puede estar como «Valencia» a secas, con
 *  el tipo en la unidad. Su nombre completo: «Ayuntamiento de Valencia». */
export function nombreInstitucion({ institucion, unidad }) {
  const tipo = TIPOS_LOCALES.find(([r]) => r.test(String(unidad || '')));
  return tipo && institucion && !/ayuntamiento|diputaci|cabildo|consell|consejo/i.test(institucion) ? `${tipo[1]} ${institucion}` : institucion || null;
}
