import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { urlCv } from '@/lib/careers/datos';
import { error, exigirSesion, exigirAdmin, accesoCandidatura } from '@/lib/careers/api';

/**
 * Abre un CV con un enlace temporal.
 * - ?propio=1: el del propio usuario.
 * - ?usuario=ID: el del perfil de un miembro, solo para el administrador.
 * - ?candidatura=ID: el que se envió con la candidatura (o el actual del
 *   perfil si no se guardó), para el administrador o la empresa con
 *   permiso de CV.
 */
export async function GET(request) {
  const url = new URL(request.url);
  let ruta = null;
  if (url.searchParams.get('propio')) {
    const { ctx, fallo } = await exigirSesion();
    if (fallo) return fallo;
    const admin = createAdminClient();
    const { data } = await admin.from('candidate_profiles').select('cv_url').eq('user_id', ctx.user.id).maybeSingle();
    ruta = data?.cv_url;
  } else if (url.searchParams.get('usuario')) {
    const { fallo } = await exigirAdmin();
    if (fallo) return fallo;
    const admin = createAdminClient();
    const { data } = await admin.from('candidate_profiles').select('cv_url').eq('user_id', url.searchParams.get('usuario')).maybeSingle();
    ruta = data?.cv_url;
  } else {
    const { candidatura, oferta, comoEmpresa, fallo } = await accesoCandidatura(url.searchParams.get('candidatura'));
    if (fallo) return fallo;
    if (comoEmpresa && !oferta.puede_cv) return error('No tienes permiso para descargar el CV.', 403);
    ruta = candidatura.cv_path;
    if (!ruta) {
      const admin = createAdminClient();
      const { data } = await admin.from('candidate_profiles').select('cv_url').eq('user_id', candidatura.user_id).maybeSingle();
      ruta = data?.cv_url;
    }
  }
  const firmada = await urlCv(ruta);
  if (!firmada) return error('No hay CV.', 404);
  return NextResponse.redirect(firmada);
}
