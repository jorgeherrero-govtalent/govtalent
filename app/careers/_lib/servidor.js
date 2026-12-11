import { redirect } from 'next/navigation';
import { contextoCareers, rutasCareers, nombreDe } from '@/lib/careers/sesion';

/**
 * Guarda de las páginas con sesión. tipo:
 * - 'candidato': alumni o alumno.
 * - 'admin': administrador de AP Careers.
 * - 'empresa': persona de una empresa (el administrador también entra,
 *   para ver lo mismo que la empresa).
 * Si no le corresponde, lo manda a su sitio. Quien entró con la contraseña
 * temporal va antes a elegir la suya.
 */
export async function exigir(tipo) {
  const { base, origen } = rutasCareers();
  const ctx = await contextoCareers();
  if (!ctx.user) redirect(`${base}/login`);
  if (ctx.debeCambiar) redirect(`${base}/nueva-contrasena?primera=1`);

  const esCandidato = ctx.rol === 'alumni' || ctx.rol === 'alumno';
  const esEmpresa = ctx.rol === 'empresa';
  const casa = ctx.rol === 'admin' ? '/admin' : esCandidato ? '/' : esEmpresa ? '/empresa' : '/sin-acceso';

  const vale =
    (tipo === 'candidato' && esCandidato) ||
    (tipo === 'admin' && ctx.rol === 'admin') ||
    (tipo === 'empresa' && (esEmpresa || ctx.rol === 'admin')) ||
    (tipo === 'ninguno' && !esCandidato && !esEmpresa && ctx.rol !== 'admin');
  if (!vale) redirect(`${base}${casa}`);

  return { ...ctx, base, origen, nombre: nombreDe(ctx.perfil), esEmpresa };
}

/** Propiedades comunes de la cabecera a partir del contexto. */
export function datosCabecera(ctx, modo) {
  return {
    modo,
    chip: modo === 'empresa' ? 'empresa' : ctx.rol,
    nombre: ctx.nombre,
    email: ctx.email,
    foto: ctx.perfil?.avatar_url || null,
    tambienEmpresa: false,
    vista: ctx.vista || null,
    adminReal: Boolean(ctx.adminReal),
  };
}
