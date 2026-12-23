/**
 * Si un usuario tiene las funciones de pago, para las pantallas que lo
 * preguntan dentro de una carga (las demás, lib/usePlanPro.js).
 *
 * La regla vive en SQL (public.nivel_avisos, sql/156) y cuenta a todos: el
 * plan antiguo, Basic, Professional y sus invitados, y las organizaciones.
 * No mirar users.plan a mano: Basic y Professional no lo cambian.
 */
export async function tienePro(supabase, userId) {
  if (!userId) return false;
  const { data: nivel, error } = await supabase.rpc('nivel_avisos');
  if (!error && (nivel === 'pro' || nivel === 'free')) return nivel === 'pro';
  const { data: perfil } = await supabase.from('users').select('plan').eq('id', userId).single();
  return perfil?.plan === 'pro';
}
