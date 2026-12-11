import { createAdminClient } from '@/lib/supabase/admin';
import { ROL_TIPO } from '@/lib/careers/config';
import { hoyMadrid } from '@/lib/careers/datos';
import { cuerpo, error, ok, exigirSesion } from '@/lib/careers/api';
import { avisarInscripcion } from '@/lib/careers/avisos';

/** Inscribirse en una oferta con inscripción dentro de la plataforma. */
export async function POST(request) {
  const { ctx, fallo } = await exigirSesion();
  if (fallo) return fallo;
  const tipo = ROL_TIPO[ctx.rol];
  if (!tipo) return error('Solo pueden inscribirse alumni y alumnos.', 403);

  const { ofertaId, carta } = await cuerpo(request);
  const admin = createAdminClient();
  const { data: oferta } = await admin
    .from('careers_ofertas')
    .select('id, tipo, estado, inscripcion, cierra_el')
    .eq('id', ofertaId)
    .maybeSingle();
  if (!oferta || oferta.estado !== 'publicada') return error('Esta oferta ya no está disponible.', 404);
  if (oferta.tipo !== tipo) return error('Esta oferta no es para tu perfil.', 403);
  if (oferta.inscripcion !== 'plataforma') return error('En esta oferta la inscripción se hace en la web de la empresa.');
  if (oferta.cierra_el && oferta.cierra_el < hoyMadrid()) return error('El plazo de esta oferta ya ha terminado.');

  const { data: cp } = await admin.from('candidate_profiles').select('cv_url').eq('user_id', ctx.user.id).maybeSingle();
  if (!cp?.cv_url) return error('Sube tu CV en PDF para enviar la candidatura.');
  const { error: err } = await admin.from('careers_candidaturas').insert({
    oferta_id: oferta.id,
    user_id: ctx.user.id,
    carta: String(carta || '').trim().slice(0, 5000) || null,
    cv_path: cp?.cv_url || null,
  });
  if (err) {
    if (err.code === '23505') return error('Ya te habías inscrito en esta oferta.', 409);
    console.error('[careers] inscribir', err);
    return error('No se ha podido enviar la candidatura.', 500);
  }
  await avisarInscripcion({ ofertaId: oferta.id, userId: ctx.user.id });
  return ok();
}
