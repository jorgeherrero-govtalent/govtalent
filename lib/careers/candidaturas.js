import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Candidaturas de una oferta con el nombre, el programa y el número de
 * comentarios de la empresa. soloVisibles: lo que ve la empresa.
 */
export async function candidaturasDeOferta(oferta, { soloVisibles = false } = {}) {
  const admin = createAdminClient();
  let q = admin
    .from('careers_candidaturas')
    .select('id, user_id, fase, compartida, carta, cv_path, match_puntuacion, match_motivo, match_en, created_at, updated_at')
    .eq('oferta_id', oferta.id)
    .order('created_at', { ascending: false });
  if (soloVisibles && oferta.compartir_modo !== 'todos') q = q.eq('compartida', true);
  const { data: cands } = await q;
  const lista = cands || [];
  if (!lista.length) return [];
  const ids = lista.map((c) => c.user_id);
  const [{ data: usuarios }, { data: miembros }, { data: coments }] = await Promise.all([
    admin.from('users').select('id, first_name, last_name, email, professional_title, avatar_url').in('id', ids),
    admin.from('careers_miembros').select('user_id, programa, promocion').in('user_id', ids),
    admin.from('careers_comentarios').select('candidatura_id, autor_tipo').in('candidatura_id', lista.map((c) => c.id)),
  ]);
  const u = new Map((usuarios || []).map((x) => [x.id, x]));
  const m = new Map((miembros || []).map((x) => [x.user_id, x]));
  const cuenta = new Map();
  for (const c of coments || []) {
    if (c.autor_tipo === 'empresa') cuenta.set(c.candidatura_id, (cuenta.get(c.candidatura_id) || 0) + 1);
  }
  return lista.map((c) => {
    const usuario = u.get(c.user_id) || {};
    const miembro = m.get(c.user_id) || {};
    return {
      ...c,
      nombre: [usuario.first_name, usuario.last_name].filter(Boolean).join(' ') || usuario.email,
      titular: usuario.professional_title || null,
      email: usuario.email || null,
      avatar_url: usuario.avatar_url || null,
      programa: [miembro.programa, miembro.promocion].filter(Boolean).join(', ') || null,
      comentariosEmpresa: cuenta.get(c.id) || 0,
    };
  });
}
