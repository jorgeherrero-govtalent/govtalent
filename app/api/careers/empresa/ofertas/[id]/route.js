import { createAdminClient } from '@/lib/supabase/admin';
import { cuerpo, error, ok, exigirSesion } from '@/lib/careers/api';
import { filaOferta } from '@/lib/careers/ofertas';
import { ofertaGestionable, puedeTodas } from '@/lib/careers/empresaOfertas';
import { avisarOfertaPublicada } from '@/lib/careers/avisos';

async function sesionEmpresa() {
  const { ctx, fallo } = await exigirSesion();
  if (fallo) return { fallo };
  if (ctx.rol !== 'empresa' && !puedeTodas(ctx)) return { fallo: error('No tienes acceso.', 403) };
  return { ctx };
}

/**
 * Editar la oferta ({ titulo, ... }) o cambiar su estado ({ estado }).
 * El tipo no cambia. Publicar o reabrir solo vale en empleo alumni.
 */
export async function PATCH(request, { params }) {
  const { ctx, fallo } = await sesionEmpresa();
  if (fallo) return fallo;
  const { oferta, fallo: f2 } = await ofertaGestionable(ctx, params.id);
  if (f2) return f2;
  const b = await cuerpo(request);

  let cambios = {};
  if (b.titulo !== undefined) {
    const { fila, falta } = filaOferta({ ...b, empresa_id: oferta.empresa_id, tipo: oferta.tipo });
    if (falta) return error(falta);
    cambios = fila;
  }
  if (['borrador', 'publicada', 'cerrada'].includes(b.estado) && b.estado !== oferta.estado) {
    if (b.estado !== 'cerrada' && oferta.tipo === 'practicas' && !puedeTodas(ctx)) {
      return error('Las prácticas solo las publica AP institute.', 403);
    }
    cambios.estado = b.estado;
    if (b.estado === 'publicada' && !oferta.publicada_en) cambios.publicada_en = new Date().toISOString();
  }
  if (!Object.keys(cambios).length) return error('Nada que guardar.');
  const admin = createAdminClient();
  const { error: err } = await admin.from('careers_ofertas').update(cambios).eq('id', oferta.id);
  if (err) {
    console.error('[careers] empresa edita oferta', err);
    return error('No se ha podido guardar.', 500);
  }
  if (cambios.estado === 'publicada' && ctx.rol === 'empresa') await avisarOfertaPublicada(oferta.id);
  return ok();
}

/** Eliminar: la cierra y archiva; solo la borra si nadie se ha inscrito. */
export async function DELETE(_request, { params }) {
  const { ctx, fallo } = await sesionEmpresa();
  if (fallo) return fallo;
  const { oferta, fallo: f2 } = await ofertaGestionable(ctx, params.id);
  if (f2) return f2;
  const admin = createAdminClient();
  const { count } = await admin.from('careers_candidaturas').select('id', { count: 'exact', head: true }).eq('oferta_id', oferta.id);
  if (!count) {
    const { error: err } = await admin.from('careers_ofertas').delete().eq('id', oferta.id);
    if (err) {
      console.error('[careers] empresa borra oferta', err);
      return error('No se ha podido eliminar.', 500);
    }
    return ok({ borrada: true });
  }
  const { error: err } = await admin.from('careers_ofertas').update({ estado: 'cerrada' }).eq('id', oferta.id);
  if (err) return error('No se ha podido eliminar.', 500);
  return ok({ borrada: false });
}
