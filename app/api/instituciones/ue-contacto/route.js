import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { puedeVerContactos } from '@/lib/accesoContactos';

// Correos de la UE que enseñan las fichas. Las columnas están cerradas al
// navegador (sql/154) y solo salen de aquí.
//
// GET ?mep=<slug>        → { email }, con el Directorio.
// GET ?iniciativa=<id>   → { autor, correos: { persona: email } }, con el
//                          plan Pro (como el resto de la pestaña Actores) o
//                          con el Directorio.

export const dynamic = 'force-dynamic';

const SIN_CACHE = { headers: { 'Cache-Control': 'private, no-store' } };

export async function GET(request) {
  const { data: auth } = await createClient().auth.getUser();
  if (!auth?.user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });

  const params = new URL(request.url).searchParams;
  const mep = String(params.get('mep') || '').slice(0, 200);
  const iniciativa = Number(params.get('iniciativa'));
  const admin = createAdminClient();
  let puede = await puedeVerContactos(admin, auth.user.id);

  if (mep) {
    if (!puede) return NextResponse.json({ error: 'Disponible con el Directorio' }, { status: 403 });
    const { data, error } = await admin.from('eu_meps').select('email').eq('slug', mep).limit(1).maybeSingle();
    if (error) return fallo(error);
    return NextResponse.json({ email: data?.email || null }, SIN_CACHE);
  }

  if (!Number.isSafeInteger(iniciativa) || iniciativa <= 0) return NextResponse.json({ error: 'Falta qué buscar' }, { status: 400 });
  if (!puede) {
    const { data: perfil } = await admin.from('users').select('plan').eq('id', auth.user.id).maybeSingle();
    puede = perfil?.plan === 'pro';
  }
  if (!puede) return NextResponse.json({ error: 'Tu plan no incluye los contactos' }, { status: 403 });

  const { data: ini, error } = await admin.from('eu_initiatives').select('author_email, dg_code').eq('id', iniciativa).maybeSingle();
  if (error) return fallo(error);
  const correos = {};
  if (ini?.dg_code) {
    const { data: gente, error: e2 } = await admin
      .from('ec_people')
      .select('id, email, email_dubious')
      .eq('body_code', ini.dg_code)
      .eq('active', true)
      .eq('level', 'dg')
      .not('email', 'is', null);
    if (e2) return fallo(e2);
    for (const p of gente || []) if (!p.email_dubious) correos[p.id] = p.email;
  }
  return NextResponse.json({ autor: ini?.author_email || null, correos }, SIN_CACHE);
}

function fallo(error) {
  console.error('[ue-contacto]', error.message);
  return NextResponse.json({ error: 'No se pudo cargar el contacto' }, { status: 500 });
}
