import { createAdminClient } from '@/lib/supabase/admin';
import { cuerpo, error, ok, exigirAdmin } from '@/lib/careers/api';
import { filaOferta } from '@/lib/careers/ofertas';

export async function POST(request) {
  const { ctx, fallo } = await exigirAdmin();
  if (fallo) return fallo;
  const b = await cuerpo(request);
  const { fila, falta } = filaOferta(b);
  if (falta) return error(falta);
  const publicar = b.estado === 'publicada';
  const admin = createAdminClient();
  const { data, error: err } = await admin
    .from('careers_ofertas')
    .insert({ ...fila, estado: publicar ? 'publicada' : 'borrador', publicada_en: publicar ? new Date().toISOString() : null, created_by: ctx.user.id })
    .select('id')
    .single();
  if (err) {
    console.error('[careers] crear oferta', err);
    return error('No se ha podido guardar la oferta.', 500);
  }
  return ok({ id: data.id });
}
