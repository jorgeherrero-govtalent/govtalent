import { createAdminClient } from '@/lib/supabase/admin';
import { error } from '@/lib/careers/api';

/**
 * Ofertas que una empresa gestiona desde su portal (decisiones de Jorge,
 * 11-12-2026):
 * - Empleo alumni: la empresa las crea, edita, cierra y reabre; se publican
 *   directamente, sin revisión de AP.
 * - Prácticas: solo las crea AP; la empresa las edita y las cierra.
 * - «Eliminar» cierra y archiva la oferta y conserva las candidaturas; solo
 *   se borra del todo si nadie se ha inscrito.
 * El administrador (también en «Ver como empresa») puede con todas.
 */
export function puedeTodas(ctx) {
  return ctx.adminReal || ctx.rol === 'admin';
}

export async function ofertaGestionable(ctx, id) {
  const admin = createAdminClient();
  const { data: oferta } = await admin.from('careers_ofertas').select('*').eq('id', id).maybeSingle();
  if (!oferta) return { fallo: error('No se ha encontrado la oferta.', 404) };
  if (!puedeTodas(ctx) && (!ctx.empresaId || oferta.empresa_id !== ctx.empresaId)) {
    return { fallo: error('Esta oferta no es de tu empresa.', 403) };
  }
  return { oferta };
}

/** Todas las ofertas de la empresa, con el número de inscritos. */
export async function ofertasDeEmpresa(ctx) {
  const admin = createAdminClient();
  let q = admin
    .from('careers_ofertas')
    .select('id, empresa_id, tipo, titulo, area, ubicacion, modalidad, estado, inscripcion, cierra_el, publicada_en, created_at, careers_empresas(nombre)')
    .order('created_at', { ascending: false });
  if (!puedeTodas(ctx)) q = q.eq('empresa_id', ctx.empresaId || '00000000-0000-0000-0000-000000000000');
  const { data } = await q;
  const lista = data || [];
  if (!lista.length) return [];
  const { data: cands } = await admin.from('careers_candidaturas').select('oferta_id').in('oferta_id', lista.map((o) => o.id));
  const n = new Map();
  for (const c of cands || []) n.set(c.oferta_id, (n.get(c.oferta_id) || 0) + 1);
  return lista.map((o) => ({ ...o, inscritos: n.get(o.id) || 0 }));
}
