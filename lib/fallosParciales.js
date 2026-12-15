// =====================================================================
// FALLOS PARCIALES DE UN SYNC
// lib/fallosParciales.js
//
// Un sync que lee varias fuentes (doce diarios, nueve parlamentos) puede
// terminar bien aunque una de ellas falle siempre. Así estuvo el boletín
// de La Rioja desde el 05-11-2026 y las Corts desde el 11-11-2026, sin
// que el correo de aviso dijera nada.
//
// La ruta añade `fallos` AL PRINCIPIO de su informe: el detalle de
// sync_log se corta a 1.800 caracteres y al final se perdería.
// lib/estadoSyncs.js los lee y avisa solo si la misma fuente falla en
// todas las ejecuciones recientes: un tiempo agotado suelto se recupera
// en la siguiente y no merece correo.
// =====================================================================

const LIMITE_MOTIVO = 90;

/**
 * { rioja: { error: 'HTTP 403…' }, madrid: {…} } → { fallos: { rioja: 'HTTP 403…' } }
 * Sin fallos devuelve {}, para poder esparcirlo en el informe.
 */
export function fallosDe(porFuente) {
  const fallos = {};
  for (const [fuente, r] of Object.entries(porFuente || {})) {
    // Sin llaves ni comillas: leerFallos() busca el cierre del objeto.
    if (r?.error) fallos[fuente] = String(r.error).replace(/[{}"\\\s]+/g, ' ').trim().slice(0, LIMITE_MOTIVO);
  }
  return Object.keys(fallos).length ? { fallos } : {};
}

/** Los fallos guardados en el detalle de una fila de sync_log. */
export function leerFallos(detalle) {
  const m = /"fallos":(\{[^{}]*\})/.exec(String(detalle || ''));
  if (!m) return {};
  try {
    return JSON.parse(m[1]);
  } catch {
    return {};
  }
}
