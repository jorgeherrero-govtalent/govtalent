import { cookies } from 'next/headers';
import { contextoCareers, VISTAS } from '@/lib/careers/sesion';
import { cuerpo, error, ok } from '@/lib/careers/api';

/**
 * «Ver como»: el administrador ve AP Careers como alumni, alumno o
 * empresa con su propia cuenta. { vista: null } vuelve a administrador.
 */
export async function POST(request) {
  const ctx = await contextoCareers();
  if (!ctx.user) return error('Tienes que entrar en AP Careers.', 401);
  if (!ctx.adminReal) return error('Solo para el administrador.', 403);
  const { vista } = await cuerpo(request);
  if (vista && !VISTAS.includes(vista)) return error('Vista no válida.');
  if (vista) {
    cookies().set('apc_vista', vista, { httpOnly: true, sameSite: 'lax', secure: true, path: '/', maxAge: 60 * 60 * 8 });
  } else {
    cookies().delete('apc_vista');
  }
  return ok();
}
