'use client';

import { createContext, useContext } from 'react';

/**
 * Prefijo de las rutas de AP Careers en el navegador: '' en
 * careers.apinstitute.com y '/careers' en local o en los despliegues de
 * prueba. Lo fija el layout a partir del host.
 */
const BaseCtx = createContext('');

export function CareersBase({ base, children }) {
  return <BaseCtx.Provider value={base}>{children}</BaseCtx.Provider>;
}

export function useBase() {
  return useContext(BaseCtx);
}

/** Llamada JSON a /api/careers/...; lanza Error con el mensaje del servidor. */
export async function api(ruta, { method = 'GET', body } = {}) {
  const res = await fetch(`/api/careers${ruta}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (!res.ok) throw new Error(data.error || 'No se ha podido completar.');
  return data;
}

export function iniciales(nombre) {
  return String(nombre || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export function fecha(d, opciones = { day: 'numeric', month: 'long' }) {
  if (!d) return '';
  try {
    return new Date(d).toLocaleDateString('es-ES', opciones);
  } catch {
    return '';
  }
}

export function hace(d) {
  if (!d) return '';
  const dias = Math.floor((Date.now() - new Date(d).getTime()) / 86400000);
  if (dias <= 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  if (dias < 7) return `Hace ${dias} días`;
  if (dias < 14) return 'Hace 1 semana';
  if (dias < 31) return `Hace ${Math.floor(dias / 7)} semanas`;
  return fecha(d);
}
