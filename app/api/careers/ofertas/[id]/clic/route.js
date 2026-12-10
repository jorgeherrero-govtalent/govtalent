import { createAdminClient } from '@/lib/supabase/admin';
import { ok, exigirSesion } from '@/lib/careers/api';

/** Cuenta los clics en «Inscribirme en la web de la empresa». */
export async function POST(_request, { params }) {
  const { fallo } = await exigirSesion();
  if (fallo) return fallo;
  const admin = createAdminClient();
  const { data } = await admin.from('careers_ofertas').select('clics_externos').eq('id', params.id).maybeSingle();
  if (data) {
    await admin.from('careers_ofertas').update({ clics_externos: (data.clics_externos || 0) + 1 }).eq('id', params.id);
  }
  return ok();
}
