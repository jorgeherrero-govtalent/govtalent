import { createAdminClient } from '@/lib/supabase/admin';
import { cuerpo, error, ok, exigirSesion } from '@/lib/careers/api';
import { filaOferta } from '@/lib/careers/ofertas';
import { avisarOfertaPublicada } from '@/lib/careers/avisos';

/** La empresa crea una oferta de empleo alumni; se publica directamente. */
export async function POST(request) {
  const { ctx, fallo } = await exigirSesion();
  if (fallo) return fallo;
  if (ctx.rol !== 'empresa') return error('Solo las empresas crean ofertas desde su portal.', 403);
  if (!ctx.empresaId) return error('En «Ver como empresa» no hay una empresa a la que asignar la oferta. Créala desde el panel de AP.', 400);
  const b = await cuerpo(request);
  const { fila, falta } = filaOferta({ ...b, empresa_id: ctx.empresaId, tipo: 'empleo' });
  if (falta) return error(falta);
  const publicar = b.estado !== 'borrador';
  const admin = createAdminClient();
  const { data, error: err } = await admin
    .from('careers_ofertas')
    .insert({
      ...fila,
      estado: publicar ? 'publicada' : 'borrador',
      publicada_en: publicar ? new Date().toISOString() : null,
      // Es su oferta: ve a todos los inscritos, no solo los que comparte AP.
      compartir_modo: 'todos',
      created_by: ctx.user.id,
    })
    .select('id')
    .single();
  if (err) {
    console.error('[careers] empresa crea oferta', err);
    return error('No se ha podido guardar la oferta.', 500);
  }
  if (publicar) await avisarOfertaPublicada(data.id);
  return ok({ id: data.id });
}
