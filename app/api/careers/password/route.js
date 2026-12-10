import { createAdminClient } from '@/lib/supabase/admin';
import { ok, exigirSesion } from '@/lib/careers/api';

/** Tras elegir su contraseña, la persona deja de tener la temporal. */
export async function POST() {
  const { ctx, fallo } = await exigirSesion();
  if (fallo) return fallo;
  const admin = createAdminClient();
  await admin.from('careers_miembros').update({ password_temporal: false }).eq('user_id', ctx.user.id);
  return ok();
}
