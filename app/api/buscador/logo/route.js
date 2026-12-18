import { usuarioBuscador } from '@/lib/buscador/acceso';
import { dominioDeWeb, logoDe } from '@/lib/buscador/logo';

// GET /api/buscador/logo?web=acme.es → la imagen, o 404 (salen las iniciales).

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const nada = (status, segundos = 0) => new Response(null, { status, headers: { 'Cache-Control': segundos ? `private, max-age=${segundos}` : 'no-store' } });

export async function GET(request) {
  if (!(await usuarioBuscador())) return nada(403);
  const dominio = dominioDeWeb(new URL(request.url).searchParams.get('web'));
  if (!dominio) return nada(400);
  const logo = await logoDe(dominio).catch(() => null);
  if (!logo) return nada(404, 86400);
  return new Response(logo.cuerpo, {
    headers: { 'Content-Type': logo.tipo, 'Cache-Control': 'private, max-age=604800', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" },
  });
}
