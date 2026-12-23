// Senado: comunidad autónoma de cada senador, con el mismo criterio para
// todos. `circunscripcion` guarda la provincia o isla de los electos y la
// comunidad de los designados; en pantalla se agrupa por comunidad y la
// circunscripción se dice en Procedencia («Electo por Bizkaia»).
const PROVINCIAS = {
  'Andalucía': ['Almería', 'Cádiz', 'Córdoba', 'Granada', 'Huelva', 'Jaén', 'Málaga', 'Sevilla'],
  'Aragón': ['Huesca', 'Teruel', 'Zaragoza'],
  'Illes Balears': ['Mallorca', 'Menorca', 'Eivissa', 'Formentera', 'Eivissa-Formentera'],
  'Canarias': ['Gran Canaria', 'Tenerife', 'Lanzarote', 'Fuerteventura', 'La Palma', 'La Gomera', 'El Hierro'],
  'Castilla y León': ['Ávila', 'Burgos', 'León', 'Palencia', 'Salamanca', 'Segovia', 'Soria', 'Valladolid', 'Zamora'],
  'Castilla-La Mancha': ['Albacete', 'Ciudad Real', 'Cuenca', 'Guadalajara', 'Toledo'],
  'Cataluña': ['Barcelona', 'Girona', 'Lleida', 'Tarragona'],
  'Comunitat Valenciana': ['Alicante/Alacant', 'Castellón/Castelló', 'Valencia/València'],
  'Extremadura': ['Badajoz', 'Cáceres'],
  'Galicia': ['A Coruña', 'Lugo', 'Ourense', 'Pontevedra'],
  'País Vasco': ['Araba/Álava', 'Bizkaia', 'Gipuzkoa'],
};
const COMUNIDAD = Object.fromEntries(Object.entries(PROVINCIAS).flatMap(([c, l]) => l.map((p) => [p, c])));

/** «Bizkaia» → «País Vasco». Las uniprovinciales, Ceuta, Melilla y las comunidades se quedan igual. */
export const regionSenado = (circunscripcion) => COMUNIDAD[circunscripcion] || circunscripcion || null;
