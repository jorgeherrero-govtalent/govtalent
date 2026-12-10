import { createAdminClient } from '@/lib/supabase/admin';
import { checkAndLogAiUsage } from '@/lib/aiRateLimit';
import { perfilesEnTexto, puntuar } from '@/lib/careers/matching';
import { enTandas } from '@/lib/careers/datos';
import { cuerpo, error, ok, accesoOferta } from '@/lib/careers/api';

export const maxDuration = 300;

/**
 * Matching con IA desde el ATS.
 * - ambito 'inscritos': puntúa las candidaturas de la oferta. La empresa
 *   (con permiso) solo puntúa las que tiene compartidas.
 * - ambito 'comunidad': solo el administrador. Busca entre los miembros
 *   del tipo de la oferta (alumni para empleo, alumnos para prácticas)
 *   que no se han inscrito y guarda los que mejor encajan.
 */
const MAX_COMUNIDAD = 100;

export async function POST(request) {
  const { ofertaId, ambito = 'inscritos' } = await cuerpo(request);
  const { ctx, oferta, comoEmpresa, fallo } = await accesoOferta(ofertaId);
  if (fallo) return fallo;
  if (comoEmpresa && !oferta.puede_matching) return error('No tienes permiso para lanzar el matching.', 403);
  if (comoEmpresa && ambito !== 'inscritos') return error('Solo puedes ordenar los candidatos compartidos.', 403);

  const uso = await checkAndLogAiUsage(ctx.user.id, 'careers-matching');
  if (!uso.allowed) return error(uso.reason, 429);

  const admin = createAdminClient();
  try {
    if (ambito === 'comunidad') {
      const rol = oferta.tipo === 'practicas' ? 'alumno' : 'alumni';
      const [{ data: miembros }, { data: inscritos }] = await Promise.all([
        admin.from('careers_miembros').select('user_id').eq('rol', rol).limit(2000),
        admin.from('careers_candidaturas').select('user_id').eq('oferta_id', oferta.id),
      ]);
      const ya = new Set((inscritos || []).map((i) => i.user_id));
      const ids = (miembros || []).map((m) => m.user_id).filter((id) => !ya.has(id));
      if (!ids.length) return ok({ resultados: [], aviso: 'No hay miembros de la comunidad sin inscribirse.' });
      // Primero los perfiles con más contenido: sin experiencia ni formación
      // la IA no tiene nada que valorar.
      const conExp = await enTandas((t) => admin.from('experiences').select('user_id').in('user_id', t), ids.slice(0, 1000), 100);
      const peso = new Map();
      for (const e of conExp) peso.set(e.user_id, (peso.get(e.user_id) || 0) + 1);
      const elegidos = ids.filter((id) => peso.get(id)).sort((a, b) => peso.get(b) - peso.get(a)).slice(0, MAX_COMUNIDAD);
      if (!elegidos.length) return ok({ resultados: [], aviso: 'Ningún miembro sin inscribirse tiene experiencia en su perfil todavía.' });
      const textos = await perfilesEnTexto(elegidos);
      const res = await puntuar(oferta, elegidos.map((id) => ({ id, texto: textos.get(id) })));
      const filas = res.map((r) => ({ oferta_id: oferta.id, user_id: r.id, puntuacion: r.puntuacion, motivo: r.motivo, created_at: new Date().toISOString() }));
      await admin.from('careers_sugerencias').delete().eq('oferta_id', oferta.id).is('invitado_en', null);
      if (filas.length) await admin.from('careers_sugerencias').upsert(filas, { onConflict: 'oferta_id,user_id' });
      return ok({ resultados: res.length });
    }

    let consulta = admin.from('careers_candidaturas').select('id, user_id, carta, compartida').eq('oferta_id', oferta.id);
    if (comoEmpresa && oferta.compartir_modo !== 'todos') consulta = consulta.eq('compartida', true);
    const { data: candidaturas } = await consulta;
    if (!candidaturas?.length) return error('No hay candidaturas que ordenar todavía.');
    const textos = await perfilesEnTexto(candidaturas.map((c) => c.user_id));
    const res = await puntuar(
      oferta,
      candidaturas.map((c) => ({ id: c.id, texto: textos.get(c.user_id), carta: c.carta }))
    );
    const ahora = new Date().toISOString();
    await Promise.all(
      res.map((r) =>
        admin.from('careers_candidaturas').update({ match_puntuacion: r.puntuacion, match_motivo: r.motivo, match_en: ahora }).eq('id', r.id)
      )
    );
    return ok({ resultados: res.length });
  } catch (e) {
    console.error('[careers] matching', e);
    return error('No se ha podido hacer el matching. Inténtalo de nuevo en unos minutos.', 502);
  }
}
