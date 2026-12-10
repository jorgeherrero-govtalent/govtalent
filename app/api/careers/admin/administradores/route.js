import { createAdminClient } from '@/lib/supabase/admin';
import { cuerpo, error, ok, exigirAdmin, correoValido } from '@/lib/careers/api';

/** Dar o quitar el rol de administrador a una cuenta que ya existe. */
export async function POST(request) {
  const { fallo } = await exigirAdmin();
  if (fallo) return fallo;
  const { email: bruto } = await cuerpo(request);
  const email = String(bruto || '').trim().toLowerCase();
  if (!correoValido(email)) return error('Escribe un correo válido.');
  const admin = createAdminClient();
  const { data: u } = await admin.from('users').select('id').eq('email', email).maybeSingle();
  if (!u) return error('Esa persona tiene que activar su cuenta antes (o entrar una vez en GovTalent).', 404);
  await admin.from('careers_miembros').upsert({ user_id: u.id, rol: 'admin' }, { onConflict: 'user_id' });
  return ok();
}

export async function DELETE(request) {
  const { ctx, fallo } = await exigirAdmin();
  if (fallo) return fallo;
  const { userId } = await cuerpo(request);
  if (userId === ctx.user.id) return error('No puedes quitarte el rol a ti mismo.');
  const admin = createAdminClient();
  await admin.from('careers_miembros').delete().eq('user_id', userId).eq('rol', 'admin');
  return ok();
}
