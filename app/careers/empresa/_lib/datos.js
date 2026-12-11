import { createAdminClient } from '@/lib/supabase/admin';
import { candidaturasDeOferta } from '@/lib/careers/candidaturas';

/**
 * Ofertas del menú lateral del portal: abiertas (no cerradas) y con
 * inscripción en AP Careers, con el número de candidatos que ve la empresa.
 */
export async function ofertasPortal(ctx) {
  const admin = createAdminClient();
  const esAdmin = ctx.rol === 'admin';
  let q = admin
    .from('careers_ofertas')
    .select('id, titulo, estado, compartir_modo, puede_fase, puede_comentar, puede_cv, puede_matching, puede_contacto, tipo, area, ubicacion, modalidad, descripcion, requisitos, careers_empresas(nombre)')
    .neq('estado', 'cerrada')
    .eq('inscripcion', 'plataforma')
    .order('created_at', { ascending: false });
  if (!esAdmin) q = q.in('id', ctx.ofertasEmpresa.length ? ctx.ofertasEmpresa : ['00000000-0000-0000-0000-000000000000']);
  const { data } = await q;
  const lista = data || [];
  const conteos = await Promise.all(lista.map((o) => candidaturasDeOferta(o, { soloVisibles: true }).then((c) => c.length)));
  return lista.map((o, i) => ({ ...o, total: conteos[i] }));
}

/** Nombre de la empresa de la persona (null para el administrador). */
export async function nombreEmpresa(ctx) {
  if (!ctx.empresaId) return null;
  const { data } = await createAdminClient().from('careers_empresas').select('nombre').eq('id', ctx.empresaId).maybeSingle();
  return data?.nombre || null;
}
