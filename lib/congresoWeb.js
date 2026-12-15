// =====================================================================
// PETICIONES A congreso.es
// lib/congresoWeb.js
//
// Sustituye a fetch() en los lectores que usan los buscadores del
// Congreso (PNL, comparecencias, decretos, diputados y comisiones). Los
// ficheros de datos abiertos van por lib/congresoDatosAbiertos.js.
//
//   - Se identifica siempre como GovTalentBot, con su contacto. Hasta el
//     15-12-2026 se presentaba como un Chrome de Windows, y desde el
//     27-11-2026 congreso.es respondía 403. No volver a ese disfraz.
//   - Una petición cada vez y como mucho una por segundo, aunque quien
//     llama lance varias en paralelo. Es lo que promete /bot.
//   - Respeta el robots.txt.
// =====================================================================

import { HEADERS_BOT, leerRobots, permitidoPorRobots } from '@/lib/govtalentBot';

const PAUSA_MS = 1000;
const TIMEOUT_MS = 30000;

let cola = Promise.resolve();
let ultima = 0;
let reglas = null;

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function enTurno(url, opciones) {
  const falta = PAUSA_MS - (Date.now() - ultima);
  if (falta > 0) await espera(falta);
  try {
    return await fetch(url, {
      ...opciones,
      headers: { ...opciones.headers, 'User-Agent': HEADERS_BOT['User-Agent'], From: HEADERS_BOT.From },
      cache: 'no-store',
      signal: opciones.signal || AbortSignal.timeout(TIMEOUT_MS),
    });
  } finally {
    ultima = Date.now();
  }
}

async function pedir(url, opciones) {
  const u = new URL(url);
  if (!reglas) {
    const r = await enTurno(`${u.origin}/robots.txt`, {});
    // Sin robots.txt legible no hay reglas que aplicar; se relee la próxima vez.
    if (r.ok) reglas = leerRobots(await r.text()).reglas;
  }
  if (reglas && !permitidoPorRobots(reglas, u.pathname + u.search)) throw new Error(`robots.txt no permite ${u.pathname}`);
  return enTurno(url, opciones);
}

export function pedirCongreso(url, opciones = {}) {
  const turno = cola.then(() => pedir(url, opciones));
  cola = turno.catch(() => {});
  return turno;
}
