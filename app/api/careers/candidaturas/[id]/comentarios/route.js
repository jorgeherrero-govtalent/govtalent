import { createAdminClient } from '@/lib/supabase/admin';
import { cuerpo, error, ok, accesoCandidatura } from '@/lib/careers/api';

/** Comentarios entre la empresa y AP institute sobre una candidatura. */
export async function POST(request, { params }) {
  const { ctx, comoEmpresa, oferta, fallo } = await accesoCandidatura(params.id);
  if (fallo) return fallo;
  if (comoEmpresa && !oferta.puede_comentar) return error('No tienes permiso para comentar.', 403);
  const { texto } = await cuerpo(request);
  const limpio = String(texto || '').trim().slice(0, 3000);
  if (!limpio) return error('Escribe el comentario.');
  const admin = createAdminClient();
  const { error: err } = await admin.from('careers_comentarios').insert({
    candidatura_id: params.id,
    autor_id: ctx.user.id,
    autor_tipo: comoEmpresa ? 'empresa' : 'admin',
    texto: limpio,
  });
  if (err) return error('No se ha podido guardar.', 500);
  return ok();
}
