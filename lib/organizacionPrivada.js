// Lo que el navegador ya no puede leer de `organizations` (sql/154): correos
// de contacto y de avisos, CIF y cliente de Stripe. La función de la base
// solo responde a los miembros de esa organización.

// Las que puede leer cualquiera. Con select('*') la consulta falla.
export const COLUMNAS_ORG_PUBLICAS =
  'id, name, slug, org_type, sector, size_range, location, founded_year, website_url, linkedin_url, logo_url, cover_url, bio, verified, claimed, logo_position, cover_position, created_at, interest_group_registered, interest_group_registry_number, interest_group_registered_at, transparency_pledge, transparency_pledge_at, plan, plan_status, is_founding_member, is_public';

// { contact_email, notification_email, tax_id, stripe_customer_id }, o {} si
// no se ha podido leer: quien guarde el formulario debe distinguir «vacío»
// (null) de «no lo sé» (undefined) para no borrar un dato que existe.
export async function organizacionPrivada(supabase, orgId) {
  if (!orgId) return {};
  const { data, error } = await supabase.rpc('organizacion_privada', { p_org: orgId });
  if (error) {
    console.error('[organizacionPrivada]', error.message);
    return {};
  }
  return data?.[0] || {};
}
