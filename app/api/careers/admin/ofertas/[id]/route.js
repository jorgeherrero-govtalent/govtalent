import { createAdminClient } from '@/lib/supabase/admin';
import { cuerpo, error, ok, exigirAdmin } from '@/lib/careers/api';
import { filaOferta } from '@/lib/careers/ofertas';

/**
 * Editar una oferta, o solo cambiar su estado ({ estado }) o los permisos
 * de la empresa ({ compartir_modo, puede_* }).
 */
export async function PATCH(request, { params }) {
  const { fallo } = await exigirAdmin();
  if (fallo) return fallo;
  const b = await cuerpo(request);
  const admin = createAdminClient();
  const { data: actual } = await admin.from('careers_ofertas').select('estado, publicada_en').eq('id', params.id).maybeSingle();
  if (!actual) return error('No se ha encontrado la oferta.', 404);

  let cambios = {};
  if (b.titulo !== undefined) {
    const { fila, falta } = filaOferta(b);
    if (falta) return error(falta);
    cambios = fila;
  }
  if (['borrador', 'publicada', 'cerrada'].includes(b.estado)) {
    cambios.estado = b.estado;
    if (b.estado === 'publicada' && !actual.publicada_en) cambios.publicada_en = new Date().toISOString();
  }
  if (['seleccionados', 'todos'].includes(b.compartir_modo)) cambios.compartir_modo = b.compartir_modo;
  for (const k of ['puede_fase', 'puede_comentar', 'puede_cv', 'puede_matching', 'puede_contacto']) {
    if (typeof b[k] === 'boolean') cambios[k] = b[k];
  }
  if (!Object.keys(cambios).length) return error('Nada que guardar.');
  const { error: err } = await admin.from('careers_ofertas').update(cambios).eq('id', params.id);
  if (err) {
    console.error('[careers] editar oferta', err);
    return error('No se ha podido guardar.', 500);
  }
  return ok();
}
