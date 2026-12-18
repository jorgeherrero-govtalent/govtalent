// El logo de una empresa, sacado de su propia web: apple-touch-icon, icono
// declarado o /favicon.ico. No se guarda: lo recuerda el navegador.
// Nunca SVG (puede llevar código). Solo servidor.
import { safeFetchText, comprobarDominio } from '@/lib/safeFetch';

const MAX = 600 * 1024;
const TIPOS = [
  ['image/png', (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47],
  ['image/jpeg', (b) => b[0] === 0xff && b[1] === 0xd8],
  ['image/webp', (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP'],
  ['image/gif', (b) => b.toString('latin1', 0, 3) === 'GIF'],
  ['image/x-icon', (b) => b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0],
];

/** «https://www.acme.es/es?x» → «www.acme.es». null si no es un dominio. */
export function dominioDeWeb(web) {
  const host = String(web || '').trim().toLowerCase().replace(/^https?:\/\//, '').split(/[/?#]/)[0];
  return host.length <= 120 && /^([a-z0-9-]+\.)+[a-z]{2,24}$/.test(host) && !/\.(local|internal|localhost)$/.test(host) ? host : null;
}

async function imagen(url) {
  let actual = url;
  for (let salto = 0; salto < 4; salto++) {
    const u = new URL(actual);
    if (u.protocol !== 'https:' || u.port) return null;
    await comprobarDominio(u.hostname);
    const res = await fetch(u, { redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GovTalentBot/1.0; +https://govtalent.app/bot)' }, signal: AbortSignal.timeout(6000), cache: 'no-store' });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      actual = new URL(res.headers.get('location'), u).toString();
      continue;
    }
    if (!res.ok || !res.body) return null;
    const trozos = [];
    let total = 0;
    for await (const t of res.body) {
      total += t.length;
      if (total > MAX) return null;
      trozos.push(Buffer.from(t));
    }
    const cuerpo = Buffer.concat(trozos);
    const tipo = cuerpo.length > 60 && TIPOS.find(([, es]) => es(cuerpo))?.[0];
    return tipo ? { cuerpo, tipo } : null;
  }
  return null;
}

/** Iconos que declara la página, el mejor primero. */
export function iconosDe(html, base) {
  const salida = [];
  for (const [etiqueta] of String(html).slice(0, 400000).matchAll(/<link\b[^>]*>/gi)) {
    const at = (n) => etiqueta.match(new RegExp(`\\b${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))?.slice(1).find((x) => x != null) || '';
    const rel = at('rel').toLowerCase();
    const href = at('href').replace(/&amp;/g, '&');
    if (!/icon/.test(rel) || /mask/.test(rel) || !href || /^data:|\.svg(\?|$)/i.test(href) || /svg/.test(at('type'))) continue;
    let url;
    try {
      url = new URL(href, base).toString();
    } catch {
      continue;
    }
    const lado = Math.max(0, ...[...at('sizes').matchAll(/(\d+)x/gi)].map((m) => Number(m[1])));
    salida.push({ url, nota: /apple/.test(rel) ? 180 : lado > 300 ? 100 : lado || 16 });
  }
  return salida.sort((a, b) => b.nota - a.nota).map((x) => x.url);
}

export async function logoDe(dominio) {
  const base = `https://${dominio}/`;
  const html = await safeFetchText(base, { timeoutMs: 6000, maxBytes: 600 * 1024, truncar: true, navegador: true }).catch(() => '');
  for (const url of [...iconosDe(html, base).slice(0, 2), `${base}apple-touch-icon.png`, `${base}favicon.ico`]) {
    const r = await imagen(url).catch(() => null);
    if (r) return r;
  }
  return null;
}
