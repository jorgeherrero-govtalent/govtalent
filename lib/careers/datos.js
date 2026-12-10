import { createAdminClient } from '@/lib/supabase/admin';

/** Lecturas compartidas por varias páginas y rutas de AP Careers. */

export const CAMPOS_OFERTA =
  'id, tipo, titulo, area, ubicacion, modalidad, jornada, descripcion, requisitos, inscripcion, url_externa, estado, cierra_el, publicada_en, created_at, empresa_id, careers_empresas(id, nombre, web)';

export function hoyMadrid() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
}

/** Ofertas publicadas y en plazo de un tipo (empleo o prácticas). */
export async function ofertasAbiertas(tipo) {
  const admin = createAdminClient();
  const { data } = await admin
    .from('careers_ofertas')
    .select(CAMPOS_OFERTA)
    .eq('estado', 'publicada')
    .eq('tipo', tipo)
    .or(`cierra_el.is.null,cierra_el.gte.${hoyMadrid()}`)
    .order('publicada_en', { ascending: false });
  return data || [];
}

/**
 * Perfil completo de una persona: datos, perfil de candidato (CV),
 * experiencia, formación e idiomas. Las tablas son las de GovTalent:
 * el backend es compartido.
 */
export async function perfilCompleto(userId) {
  const admin = createAdminClient();
  const [u, cp, ex, ed, la, mi] = await Promise.all([
    admin
      .from('users')
      .select('id, email, first_name, last_name, professional_title, location, phone, linkedin_url, avatar_url')
      .eq('id', userId)
      .maybeSingle(),
    admin
      .from('candidate_profiles')
      .select('bio, cv_url, cv_uploaded_at, linkedin_url, contact_email, website_url')
      .eq('user_id', userId)
      .maybeSingle(),
    admin.from('experiences').select('id, title, organization_name, location, start_date, end_date, description, sort_order').eq('user_id', userId).order('start_date', { ascending: false }),
    admin.from('education').select('id, degree, institution, start_date, end_date, sort_order').eq('user_id', userId).order('start_date', { ascending: false, nullsFirst: false }),
    admin.from('languages').select('id, language_name, proficiency, sort_order').eq('user_id', userId).order('sort_order'),
    admin.from('careers_miembros').select('rol, programa, promocion').eq('user_id', userId).maybeSingle(),
  ]);
  if (!u.data) return null;
  return {
    usuario: u.data,
    candidato: cp.data || {},
    experiencia: ex.data || [],
    formacion: ed.data || [],
    idiomas: la.data || [],
    miembro: mi.data || null,
  };
}

/** Enlace temporal para descargar un CV del bucket privado «cvs». */
export async function urlCv(ruta, segundos = 600) {
  if (!ruta) return null;
  const admin = createAdminClient();
  const { data } = await admin.storage.from('cvs').createSignedUrl(ruta, segundos);
  return data?.signedUrl || null;
}

/** .in() por tandas: con miles de valores la URL de PostgREST no cabe. */
export async function enTandas(consulta, valores, tam = 150) {
  const salida = [];
  for (let i = 0; i < valores.length; i += tam) {
    const { data } = await consulta(valores.slice(i, i + tam));
    if (data) salida.push(...data);
  }
  return salida;
}
