import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { puedeVerContactos } from '@/lib/accesoContactos';

// GET /api/proyectos/contactos?p=<proyecto>
//
// El correo y el teléfono que el directorio tiene de cada actor de un
// proyecto, para «Los que más pesan» y el dossier (21-12-2026). Solo con
// acceso a los contactos (plan de pago) y solo de un proyecto que el
// usuario puede abrir: el proyecto se lee con su sesión, así que RLS
// decide.

export const dynamic = 'force-dynamic';

// Dónde está el contacto de cada tipo de actor (los de actor_search).
const FUENTES = {
  diputado: [{ tabla: 'deputies', email: 'email' }],
  eurodiputado: [{ tabla: 'eu_meps_directory', email: 'email' }],
  asesor: [{ tabla: 'parliamentary_staff', email: 'email' }],
  cargo: [
    { tabla: 'ec_people_directory', email: 'email', tel: 'phone', dudoso: 'email_dubious' },
    { tabla: 'government_officials', email: 'email', tel: 'unit_phone', dudoso: 'email_dubious', alt: 'unit_email' },
    { tabla: 'government_members', email: 'ministry_email', tel: 'ministry_phone' },
  ],
};

export async function GET(request) {
  const supabase = createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });

  const projectId = new URL(request.url).searchParams.get('p');
  if (!projectId) return NextResponse.json({ error: 'Falta el proyecto' }, { status: 400 });

  const { data: actores, error } = await supabase
    .from('project_actors')
    .select('id, kind, ref_id, es_propio')
    .eq('project_id', projectId);
  if (error) return NextResponse.json({ error: 'No se ha podido leer el proyecto' }, { status: 500 });

  const admin = createAdminClient();
  if (!(await puedeVerContactos(admin, auth.user.id))) {
    return NextResponse.json({ contactos: {}, conAcceso: false });
  }

  const porTipo = {};
  for (const a of actores || []) {
    if (a.es_propio || !a.kind || !a.ref_id || !FUENTES[a.kind]) continue;
    (porTipo[a.kind] ||= []).push(a);
  }

  const contactos = {};
  for (const [kind, lista] of Object.entries(porTipo)) {
    const slugs = [...new Set(lista.map((a) => a.ref_id))];
    const encontrados = {};
    for (const f of FUENTES[kind]) {
      const faltan = slugs.filter((s) => !encontrados[s]);
      if (!faltan.length) break;
      const cols = ['slug', f.email, f.tel, f.dudoso, f.alt].filter(Boolean).join(', ');
      const { data } = await admin.from(f.tabla).select(cols).in('slug', faltan);
      for (const r of data || []) {
        const email = (f.dudoso && r[f.dudoso] ? null : r[f.email]) || (f.alt ? r[f.alt] : null) || null;
        const telefono = f.tel ? r[f.tel] || null : null;
        if (email || telefono) encontrados[r.slug] = { email, telefono };
      }
    }
    for (const a of lista) if (encontrados[a.ref_id]) contactos[a.id] = encontrados[a.ref_id];
  }

  return NextResponse.json({ contactos, conAcceso: true }, { headers: { 'Cache-Control': 'no-store' } });
}
