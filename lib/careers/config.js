/**
 * AP Careers (careers.apinstitute.com): la plataforma de empleo y
 * prácticas de AP institute, «Powered by GovTalent».
 *
 * Vive en este mismo proyecto de Next.js, bajo app/careers. En su
 * dominio, el middleware reescribe cada dirección a /careers/...: el
 * usuario ve careers.apinstitute.com/perfil y Next sirve /careers/perfil.
 * En los despliegues de prueba de Vercel (*.vercel.app) y en local se
 * entra por /careers directamente. En govtalent.app, /careers redirige
 * al dominio de AP.
 */

export const CAREERS_HOSTS = (process.env.CAREERS_HOSTS || 'careers.apinstitute.com')
  .split(',')
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);

export const CAREERS_URL = process.env.CAREERS_URL || 'https://careers.apinstitute.com';

export function limpiarHost(host) {
  return String(host || '').split(':')[0].toLowerCase();
}

export function esHostCareers(host) {
  return CAREERS_HOSTS.includes(limpiarHost(host));
}

/** Hosts donde /careers se sirve tal cual, para probar antes del DNS. */
export function esHostDePrueba(host) {
  const h = limpiarHost(host);
  return h === 'localhost' || h === '127.0.0.1' || h.endsWith('.vercel.app');
}

/** Prefijo de las rutas internas según el host: '' en el dominio de AP. */
export function baseDesdeHost(host) {
  return esHostCareers(host) ? '' : '/careers';
}

/** Dirección pública completa (para los enlaces de los correos). */
export function origenCareers(host) {
  if (esHostCareers(host)) return `https://${limpiarHost(host)}`;
  const h = String(host || '');
  if (!h) return CAREERS_URL;
  const proto = limpiarHost(h) === 'localhost' ? 'http' : 'https';
  return `${proto}://${h}/careers`;
}

export const TIPOS = { empleo: 'Empleo alumni', practicas: 'Prácticas' };
export const ROL_TIPO = { alumni: 'empleo', alumno: 'practicas' };
export const ROL_ETIQUETA = { alumni: 'Alumni', alumno: 'Alumno', admin: 'Administrador' };
export const MODALIDADES = { presencial: 'Presencial', hibrido: 'Híbrido', remoto: 'Remoto' };

export const FASES = [
  ['enviada', 'Enviada'],
  ['en_revision', 'En revisión'],
  ['entrevista', 'Entrevista'],
  ['oferta', 'Oferta'],
  ['descartada', 'Descartada'],
];
export const FASE_ETIQUETA = Object.fromEntries(FASES);
