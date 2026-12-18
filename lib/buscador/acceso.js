// Quién puede usar el buscador de personas. De momento, solo
// platform_admin: cada búsqueda gasta créditos de los proveedores que aún
// no se cobran a nadie. Cuando se decida el precio, se cambia aquí.
import { createClient } from '@/lib/supabase/server';

export async function usuarioBuscador() {
  const supabase = createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData?.user) return null;
  const { data: perfil } = await supabase.from('users').select('role').eq('id', authData.user.id).single();
  return perfil?.role === 'platform_admin' ? authData.user : null;
}
