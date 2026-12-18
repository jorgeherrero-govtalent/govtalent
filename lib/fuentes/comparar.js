// =====================================================================
// Banco de fuentes: comparar lo que devuelve un proveedor con lo que ya
// sabemos. Todo aquí es puro: sin base de datos ni red.
// =====================================================================

import { limpiar } from '../patronesCorreo.js';

const VACIAS = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'en', 'para', 'the', 'of', 'and', 'i', 'da', 'do']);
export const palabras = (t) => limpiar(t).split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !VACIAS.has(w));

/** «Almodóvar Sánchez, Emilia» → «Emilia Almodóvar Sánchez» */
export function nombreNatural(n) {
  const t = String(n || '').replace(/(^|\s)M\.?ª\.?(?=\s)/g, '$1María').replace(/\s+/g, ' ').trim();
  if (!t.includes(',')) return t;
  const [apellidos, nombre] = t.split(',').map((x) => x.trim());
  return `${nombre} ${apellidos}`.trim();
}

/** Palabras del nombre, con el de pila delante aunque venga «Taillemite Susanne». */
function alineadas(referencia, otro) {
  const x = palabras(nombreNatural(referencia));
  const y = palabras(nombreNatural(otro));
  return y.length > 1 && x[0] !== y[0] && y[y.length - 1] === x[0] ? [x, [y[y.length - 1], ...y.slice(0, -1)]] : [x, y];
}

/** Misma persona: mismo nombre de pila y al menos un apellido en común,
 *  sin que sobren apellidos distintos en los dos lados. */
export function mismoNombre(a, b) {
  const [x, y] = alineadas(a, b);
  if (x.length < 2 || y.length < 2 || x[0] !== y[0]) return false;
  const restoX = x.slice(1);
  const restoY = y.slice(1);
  const comunes = restoX.filter((w) => restoY.includes(w)).length;
  return comunes > 0 && comunes >= Math.min(restoX.length, restoY.length);
}

/** Parte de las palabras del texto más corto que aparecen en el otro (0 a 1). */
export function parecido(a, b) {
  const x = new Set(palabras(a));
  const y = new Set(palabras(b));
  if (!x.size || !y.size) return 0;
  const [corto, largo] = x.size <= y.size ? [x, y] : [y, x];
  return [...corto].filter((w) => largo.has(w)).length / corto.size;
}

/** Dominio propio de una web o un correo: «www.ec.europa.eu/x» → «europa.eu». */
export function dominioPropio(t) {
  const host = String(t || '').toLowerCase().replace(/^[a-z]+:\/\//, '').split('@').pop().split(/[/?#:]/)[0];
  const partes = host.split('.').filter(Boolean);
  if (partes.length < 2) return '';
  return partes.slice(/^(com|org|gob|edu|nom|co|gov)$/.test(partes[partes.length - 2]) && partes.length > 2 ? -3 : -2).join('.');
}

/** ¿Es su organización? Por el nombre o, si está en otro idioma o en siglas, por su web. */
export function mismaOrganizacion({ institucion, esperado }, { organizacion, web }) {
  // Sin la terminación: eitb.com y eitb.eus son de la misma casa.
  const marca = (t) => dominioPropio(t).split('.')[0];
  return parecido(institucion, organizacion) >= 0.5 || (marca(web).length > 2 && marca(web) === marca(esperado));
}

/** Lista pegada: «nombre | organización | cargo» por línea (o separada por
 *  tabuladores). «A / B» en la organización son dos nombres de la misma. */
export function leerLista(texto) {
  const buenas = [];
  const malas = [];
  for (const linea of String(texto || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
    const [nombre, org, cargo] = linea.split(/\s*[|\t]\s*/);
    if (!org || linea.includes('@') || palabras(nombreNatural(nombre)).length < 2) {
      malas.push(linea);
      continue;
    }
    const [institucion, matriz = null] = org.split(/\s+\/\s+/);
    buenas.push({ nombre: nombreNatural(nombre), institucion, matriz, cargo: cargo || null });
  }
  return { buenas, malas };
}

/** Entre los candidatos, la persona que trabaja hoy en esa organización. Si no, nadie. */
export function elegirPorOrganizacion(persona, candidatas) {
  const mismas = candidatas.filter((c) => mismoNombre(persona.nombre, c.nombre));
  const elegida = mismas
    .filter((c) => [persona.institucion, persona.matriz].some((o) => o && mismaOrganizacion({ institucion: o }, c)))
    .sort((a, b) => apellidosComunes(persona.nombre, b.nombre) - apellidosComunes(persona.nombre, a.nombre))[0] || null;
  return { elegida, mismas };
}

/** ¿Sirve como persona de prueba? Fuera los buzones de departamento, los
 *  nombres con paréntesis o barras y los apellidos abreviados («Rosa C.»). */
export function sirveParaLaMuestra({ nombre, cargo }) {
  if (/^buz[oó]n\b/i.test(String(cargo || '').trim())) return false;
  if (/[()/\d@]/.test(nombre) || /(^|\s)\p{L}\.(\s|$)/u.test(nombre)) return false;
  return palabras(nombreNatural(nombre)).length >= 2;
}

/** Apellidos (y segundos nombres) que comparten los dos nombres. */
export function apellidosComunes(a, b) {
  const [x, y] = alineadas(a, b).map((l) => new Set(l.slice(1)));
  return [...x].filter((w) => y.has(w)).length;
}

/** Elige entre los resultados de buscar a una persona por su nombre.
 *  Vale quien sigue en su organización. Si ninguno, solo quien coincide en
 *  dos apellidos y no tiene homónimos: con uno solo podría ser otra persona. */
export function elegirCandidata(persona, candidatas) {
  const iguales = candidatas
    .filter((c) => mismoNombre(persona.nombre, c.nombre))
    .map((c) => ({ ...c, org: mismaOrganizacion(persona, c) ? 1 : 0, comunes: apellidosComunes(persona.nombre, c.nombre) }))
    .sort((a, b) => b.org - a.org || b.comunes - a.comunes);
  if (!iguales.length) return { elegida: null, motivo: 'sin coincidencia' };
  if (iguales[0].org) return { elegida: iguales[0] };
  const firmes = iguales.filter((c) => c.comunes >= 2);
  if (firmes.length === 1) return { elegida: firmes[0] };
  return { elegida: null, motivo: firmes.length ? `${firmes.length} homónimos` : 'dudosa: coincide el nombre, no la organización' };
}

export function compararCorreo(esperado, devueltos) {
  const lista = (devueltos || []).map((e) => String(e || '').trim().toLowerCase()).filter(Boolean);
  if (!lista.length) return 'sin correo';
  if (lista[0] === esperado) return 'acierto';
  if (lista.includes(esperado)) return 'acierto, no es el primero';
  // Un correo de otro dominio suele ser de un trabajo anterior.
  return lista[0].split('@')[1] === esperado.split('@')[1] ? 'distinto' : 'de otra organización';
}

const pct = (a, b) => (b ? Math.round((a / b) * 100) : null);

export function resumirPersonas(filas) {
  const n = filas.length;
  const encontradas = filas.filter((f) => f.encontrada);
  const conCorreo = encontradas.filter((f) => f.correo !== 'sin correo');
  const aciertos = conCorreo.filter((f) => f.correo.startsWith('acierto'));
  return {
    personas: n,
    encontradas: encontradas.length,
    cobertura_pct: pct(encontradas.length, n),
    con_foto_pct: pct(encontradas.filter((f) => f.foto).length, encontradas.length),
    con_trayectoria_pct: pct(encontradas.filter((f) => f.puestos > 0).length, encontradas.length),
    // La organización se compara sola; si el cargo es el mismo lo decide una persona.
    misma_organizacion_pct: pct(encontradas.filter((f) => f.misma_organizacion).length, encontradas.length),
    correo_cobertura_pct: pct(conCorreo.length, n),
    correo_acierto_pct: pct(aciertos.length, conCorreo.length),
  };
}

/** Lista para probar correos: «Apellidos, Nombre | organización | enlace de
 *  LinkedIn o nada | correo conocido». La coma separa bien los nombres compuestos. */
export function leerListaCorreos(texto) {
  const buenas = [];
  const malas = [];
  for (const linea of String(texto || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
    const [nombre = '', institucion = '', linkedin = '', esperado = ''] = linea.split('|').map((x) => x.trim());
    const conComa = nombre.split(',').map((x) => x.trim());
    const [pila, apellidos] = conComa.length === 2 ? [conComa[1], conComa[0]] : [nombre.split(/\s+/)[0], nombre.split(/\s+/).slice(1).join(' ')];
    const enlaceBien = !linkedin || /^https:\/\/www\.linkedin\.com\/in\/[^/\s?]+$/.test(linkedin);
    if (!pila || !apellidos || !institucion || institucion.includes('@') || !enlaceBien || !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(esperado)) {
      malas.push(linea);
      continue;
    }
    buenas.push({ pila, apellidos, institucion, linkedin: linkedin || null, esperado: esperado.toLowerCase() });
  }
  return { buenas, malas };
}

export function resumirCorreos(filas) {
  const con = filas.filter((f) => f.correo !== 'sin correo');
  const cuenta = (v) => filas.filter((f) => f.correo === v).length;
  return {
    personas: filas.length,
    con_correo: con.length,
    cobertura_pct: pct(con.length, filas.length),
    aciertos: con.filter((f) => f.correo.startsWith('acierto')).length,
    acierto_pct: pct(con.filter((f) => f.correo.startsWith('acierto')).length, con.length),
    distintos: cuenta('distinto'),
    de_otra_organizacion: cuenta('de otra organización'),
  };
}
