// =====================================================================
// Conector de una cuenta de LinkedIn conectada con Unipile. Solo servidor.
// UNIPILE_API_KEY y UNIPILE_ACCOUNT_ID.
//
// La cuenta la conecta su titular en Unipile: GovTalent nunca ve ni guarda
// su contraseña ni su sesión. Solo búsquedas pequeñas y a petición; ante
// cualquier límite o aviso de LinkedIn se para, no se reintenta.
//
// La búsqueda de Sales Navigator va por palabras clave: los demás filtros
// piden identificadores que hay que resolver antes.
// =====================================================================

import { ErrorFuente } from './coresignal.js';

const API = 'https://api.unipile.com/v2';
export const id = 'linkedin';
export const COSTE_FICHA = 0;
export const MAX_POR_BUSQUEDA = 25;

export const hay = () => !!(process.env.UNIPILE_API_KEY && process.env.UNIPILE_ACCOUNT_ID);

/** Los nombres de los campos de la respuesta no están en la guía: se prueban los probables
 *  y el banco devuelve las claves recibidas para confirmarlos con la primera llamada. */
export function normalizar(r) {
  const puesto = (r.current_positions || r.positions || [])[0] || {};
  return {
    fuente: id,
    id: r.id ?? r.member_urn ?? null,
    nombre: r.name || r.full_name || [r.first_name, r.last_name].filter(Boolean).join(' ') || null,
    titular: r.headline || null,
    cargo: puesto.role || puesto.title || puesto.position || null,
    organizacion: puesto.company || puesto.company_name || null,
    ubicacion: r.location || null,
    linkedin: r.public_profile_url || r.profile_url || null,
    foto: r.profile_picture_url || r.picture_url || null,
    completa: false,
  };
}

export const palabrasClave = ({ cargos = [], sectores = [], palabrasEmpresa = [] } = {}) =>
  [cargos, [...sectores, ...palabrasEmpresa]]
    .filter((g) => g.length)
    .map((g) => `(${g.map((x) => `"${x}"`).join(' OR ')})`)
    .join(' AND ');

export async function buscarPersonas(filtros, { limite = 20 } = {}) {
  const res = await fetch(`${API}/${encodeURIComponent(process.env.UNIPILE_ACCOUNT_ID)}/linkedin/sales-navigator/search/people`, {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json', 'X-API-KEY': process.env.UNIPILE_API_KEY || '' },
    body: JSON.stringify({ keywords: palabrasClave(filtros) }),
    cache: 'no-store',
    signal: AbortSignal.timeout(45000),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) throw new ErrorFuente(`Unipile respondió ${res.status}: ${JSON.stringify(json || {}).slice(0, 200)}`, res.status);
  const items = json.items || json.data || [];
  const avisos = [];
  if (filtros.pais || filtros.empleadosMin) avisos.push('País y tamaño no se han aplicado: esta búsqueda va solo por palabras clave.');
  return {
    personas: items.slice(0, Math.min(limite, MAX_POR_BUSQUEDA)).map(normalizar),
    avisos,
    cabeceras: {},
    claves: items[0] ? Object.keys(items[0]) : [],
  };
}
