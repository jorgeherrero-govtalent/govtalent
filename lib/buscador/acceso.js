// Quién puede usar el buscador de personas. De momento, platform_admin y las
// cuentas de prueba de abajo: cada búsqueda gasta créditos de los proveedores
// que aún no se cobran a nadie. Cuando se decida el precio, se cambia aquí.
import { createClient } from '@/lib/supabase/server';

// Por identificador, no por correo: el repositorio es público.
const DE_PRUEBA = new Set([
  '994f7720-0095-4868-8269-cffc9df88b0e', // la cuenta de AP institute con la que se prueba (18-12-2026)
]);

export async function usuarioBuscador() {
  const supabase = createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData?.user) return null;
  if (DE_PRUEBA.has(authData.user.id)) return authData.user;
  const { data: perfil } = await supabase.from('users').select('role').eq('id', authData.user.id).single();
  return perfil?.role === 'platform_admin' ? authData.user : null;
}
