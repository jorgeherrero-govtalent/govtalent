// =====================================================================
// LinkedIn con la cuenta de cada usuario, conectada con Unipile (API v2).
// Solo servidor. UNIPILE_API_KEY.
//
// Cada usuario conecta la suya en la página de Unipile: GovTalent no ve ni
// guarda su contraseña, solo el identificador de la conexión. Sirve una
// cuenta normal, sin Sales Navigator (decisión de Jorge, 18-12-2026).
//
// Solo se busca, y a petición. Ante cualquier límite o aviso de LinkedIn se
// para: no se reintenta.
// =====================================================================

import { ErrorFuente } from './coresignal.js';

const API = 'https://api.unipile.com/v2';
const ESPANA = '105646813'; // identificador de España en LinkedIn
export const id = 'linkedin';

export const hay = () => !!process.env.UNIPILE_API_KEY;
export const esCuenta = (v) => /^acc_[\w-]{6,80}$/.test(String(v || ''));

async function pedir(ruta, cuerpo) {
  const res = await fetch(`${API}${ruta}`, {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json', 'X-API-KEY': process.env.UNIPILE_API_KEY || '' },
    body: JSON.stringify(cuerpo),
    cache: 'no-store',
    signal: AbortSignal.timeout(60000),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) throw new ErrorFuente(`Unipile respondió ${res.status}: ${JSON.stringify(json || {}).slice(0, 300)}`, res.status);
  return json;
}

/** La página de Unipile donde el usuario conecta su cuenta. Caduca en 15 minutos. */
export async function enlaceParaConectar(vuelta) {
  const r = await pedir('/auth/link', {
    providers: 'linkedin',
    redirect_uri: vuelta,
    expires_on: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    config: { linkedin: { products: ['classic'], allow_product_selection: false } },
  });
  const enlace = r.link || r.url;
  const u = URL.canParse(enlace) ? new URL(enlace) : null;
  if (u?.protocol !== 'https:' || !/(^|\.)unipile\.com$/.test(u.hostname)) throw new ErrorFuente('Unipile no ha devuelto el enlace para conectar', 502);
  return enlace;
}

const entre = (l) => `(${l.map((x) => (/\s/.test(x) ? `"${x}"` : x)).join(' OR ')})`;

/**
 * Plan del buscador → dos formas de pedírselo a LinkedIn. No sabemos cuál
 * acierta más con una cuenta normal: la prueba compara las dos.
 */
export function formas(plan) {
  const oficio = [...plan.cargos, ...plan.funciones];
  const tema = plan.especialidad || [];
  const palabras = [oficio.length && entre(oficio.slice(0, 4)), tema.length && entre(tema.slice(0, 4))].filter(Boolean).join(' AND ');
  const titulos = (tema.filter((t) => /\s/.test(t)).length ? tema.filter((t) => /\s/.test(t)) : oficio).slice(0, 6);
  const url = new URL('https://www.linkedin.com/search/results/people/');
  url.searchParams.set('geoUrn', JSON.stringify([ESPANA]));
  url.searchParams.set('titleFreeText', entre(titulos));
  url.searchParams.set('origin', 'FACETED_SEARCH');
  return [
    { forma: 'palabras clave', pedido: palabras, cuerpo: { keywords: palabras, location: [ESPANA] }, ruta: 'linkedin/search/people' },
    { forma: 'por cargo', pedido: entre(titulos), cuerpo: { url: url.toString() }, ruta: 'linkedin/search' },
  ];
}

/** Los nombres de algunos campos no están en su guía para cuentas normales: se aceptan los probables. */
export function normalizar(r) {
  const puesto = (r.current_positions || r.positions || [])[0] || {};
  return {
    nombre: r.name || r.full_name || r.display_name || [r.first_name, r.last_name].filter(Boolean).join(' ') || null,
    titular: r.headline || null,
    cargo: puesto.role || puesto.title || puesto.position || null,
    organizacion: puesto.company || puesto.company_name || null,
    ubicacion: r.location || null,
    linkedin: r.public_profile_url || r.profile_url || null,
    foto: r.profile_picture_url || r.profile_picture_url_large || r.picture_url || null,
  };
}

/** Una página de resultados. */
export async function buscar(cuenta, { ruta, cuerpo }) {
  if (!esCuenta(cuenta)) throw new ErrorFuente('Cuenta de LinkedIn no válida', 400);
  const json = await pedir(`/${encodeURIComponent(cuenta)}/${ruta}`, cuerpo);
  const items = json.items || json.data || json.results || [];
  return {
    personas: items.map(normalizar),
    total: json.total_count ?? json.paging?.total_count ?? json.total ?? null,
    // Solo nombres de campos, para saber qué trae una cuenta normal.
    claves: [...new Set([...Object.keys(json), ...Object.keys(items[0] || {}).map((k) => `persona.${k}`)])],
  };
}
