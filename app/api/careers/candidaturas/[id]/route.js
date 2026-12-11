import { createAdminClient } from '@/lib/supabase/admin';
import { FASE_ETIQUETA } from '@/lib/careers/config';
import { cuerpo, error, ok, accesoCandidatura } from '@/lib/careers/api';

/**
 * Cambios en una candidatura:
 * - fase: el administrador, o la empresa si tiene el permiso.
 * - compartida y notas_internas: solo el administrador.
 */
export async function PATCH(request, { params }) {
  const { comoEmpresa, oferta, candidatura, fallo } = await accesoCandidatura(params.id);
  if (fallo) return fallo;
  const b = await cuerpo(request);
  const cambios = {};
  if (b.fase !== undefined) {
    if (!FASE_ETIQUETA[b.fase]) return error('Fase no válida.');
    if (comoEmpresa && !oferta.puede_fase) return error('No tienes permiso para cambiar la fase.', 403);
    cambios.fase = b.fase;
  }
  if (!comoEmpresa) {
    if (typeof b.compartida === 'boolean') {
      cambios.compartida = b.compartida;
      // La primera vez que AP la comparte, entra en el aviso a la empresa.
      if (b.compartida && !candidatura.compartida_en) {
        cambios.compartida_en = new Date().toISOString();
        cambios.aviso_empresa_en = null;
      }
    }
    if (typeof b.notas_internas === 'string') cambios.notas_internas = b.notas_internas.slice(0, 5000) || null;
  }
  if (!Object.keys(cambios).length) return error('Nada que guardar.');
  const admin = createAdminClient();
  const { error: err } = await admin.from('careers_candidaturas').update(cambios).eq('id', params.id);
  if (err) return error('No se ha podido guardar.', 500);
  return ok();
}
