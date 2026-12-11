import { createAdminClient } from '@/lib/supabase/admin';
import { cuerpo, error, ok, exigirSesion } from '@/lib/careers/api';

const CAMPOS_USUARIO = ['first_name', 'last_name', 'professional_title', 'location', 'phone', 'linkedin_url'];

/** Mi perfil: datos personales, foto, «Sobre mí» y la ruta del CV. */
export async function PATCH(request) {
  const { ctx, fallo } = await exigirSesion();
  if (fallo) return fallo;
  const { datos, bio, cv_url, avatar_url, avisos_ofertas } = await cuerpo(request);
  const admin = createAdminClient();

  if (datos) {
    const cambios = {};
    for (const k of CAMPOS_USUARIO) {
      if (k in datos) cambios[k] = String(datos[k] || '').trim().slice(0, 300) || null;
    }
    if ('first_name' in cambios && !cambios.first_name) return error('El nombre no puede quedar vacío.');
    if (cambios.linkedin_url && !/^https?:\/\//i.test(cambios.linkedin_url)) cambios.linkedin_url = `https://${cambios.linkedin_url}`;
    if ('last_name' in cambios && cambios.last_name === null) cambios.last_name = '';
    const { error: err } = await admin.from('users').update(cambios).eq('id', ctx.user.id);
    if (err) {
      console.error('[careers] perfil datos', err);
      return error('No se han podido guardar los datos.', 500);
    }
  }

  if (typeof avisos_ofertas === 'boolean') {
    const { error: err } = await admin.from('careers_miembros').update({ avisos_ofertas }).eq('user_id', ctx.user.id);
    if (err) return error('No se ha podido guardar.', 500);
  }

  if (typeof avatar_url === 'string') {
    // Solo fotos subidas a su propia carpeta del bucket público «avatars».
    const prefijo = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${ctx.user.id}/`;
    if (!avatar_url.startsWith(prefijo)) return error('Foto no válida.', 403);
    const { error: err } = await admin.from('users').update({ avatar_url }).eq('id', ctx.user.id);
    if (err) return error('No se ha podido guardar la foto.', 500);
  }

  const cp = {};
  if (typeof bio === 'string') cp.bio = bio.trim().slice(0, 2000) || null;
  if (typeof cv_url === 'string') {
    if (!cv_url.startsWith(`${ctx.user.id}/`)) return error('Ruta de CV no válida.', 403);
    cp.cv_url = cv_url;
    cp.cv_uploaded_at = new Date().toISOString();
  }
  if (Object.keys(cp).length) {
    const { error: err } = await admin.from('candidate_profiles').upsert({ user_id: ctx.user.id, ...cp }, { onConflict: 'user_id' });
    if (err) {
      console.error('[careers] perfil candidato', err);
      return error('No se ha podido guardar.', 500);
    }
  }
  return ok();
}
