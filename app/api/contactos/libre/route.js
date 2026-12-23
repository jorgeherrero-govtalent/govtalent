import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { puedeVerContactos } from '@/lib/accesoContactos';
import { correosVerificados } from '@/lib/correosVerificados';
import { SECCIONES } from '@/lib/directorioSecciones';
import { genteLibre, filtrarLibre, opcionesLibre, paraEnsenar, LIBRE_CONTACTOS, LIBRE_CONSULTAS_DIA } from '@/lib/directorioLibre';

// La Base de datos sin el Directorio (sql/155).
//
//   GET                    las opciones de los filtros, los contactos ya
//                          abiertos y cuántos quedan.
//   POST { filtros }       las primeras personas de ese filtro y el total.
//   POST { abrir: <id> }   abre gratis el contacto de una persona.
//
// Los correos y teléfonos solo viajan en los contactos abiertos.

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const SIN_CACHE = { headers: { 'Cache-Control': 'private, no-store' } };
const textos = (l, n) => (Array.isArray(l) ? l.filter((x) => typeof x === 'string').slice(0, n).map((x) => x.slice(0, 300)) : []);

async function entrar() {
  const { data } = await createClient().auth.getUser();
  if (!data?.user) return { error: NextResponse.json({ error: 'No autenticado' }, { status: 401 }) };
  const admin = createAdminClient();
  if (await puedeVerContactos(admin, data.user.id)) return { error: NextResponse.json({ error: 'Ya tienes la Base de datos completa' }, { status: 400 }) };
  return { admin, userId: data.user.id };
}

async function abiertos(admin, userId) {
  const { data, error } = await admin.from('contactos_gratis').select('persona_id').eq('user_id', userId).order('created_at');
  if (error) throw new Error(error.message);
  const ids = (data || []).map((x) => x.persona_id);
  if (!ids.length) return {};
  const [{ data: filas, error: e2 }, verificados] = await Promise.all([
    admin.from('directorio_pro_mat').select('id, email, email_unidad, telefono').in('id', ids),
    correosVerificados(admin, ids).catch(() => ({})),
  ]);
  if (e2) throw new Error(e2.message);
  const porId = new Map((filas || []).map((f) => [f.id, f]));
  // Quien ya no esté en el directorio sigue contando, sin datos.
  return Object.fromEntries(
    ids.map((id) => {
      const f = porId.get(id);
      return [id, { email: f?.email || verificados[id] || null, general: f?.email_unidad || null, telefono: f?.telefono || null }];
    })
  );
}

const quedan = (a) => Math.max(0, LIBRE_CONTACTOS - Object.keys(a).length);

function fallo(e) {
  console.error('[contactos/libre]', e.message);
  return NextResponse.json({ error: 'No se pudo cargar la Base de datos' }, { status: 500 });
}

export async function GET() {
  const s = await entrar();
  if (s.error) return s.error;
  try {
    const [gente, a] = await Promise.all([genteLibre(s.admin), abiertos(s.admin, s.userId)]);
    return NextResponse.json({ ...opcionesLibre(gente), abiertos: a, quedan: quedan(a), de: LIBRE_CONTACTOS }, SIN_CACHE);
  } catch (e) {
    return fallo(e);
  }
}

export async function POST(request) {
  const s = await entrar();
  if (s.error) return s.error;
  const body = await request.json().catch(() => ({}));
  try {
    const gente = await genteLibre(s.admin);

    if (body.abrir) {
      const x = gente.find((p) => p.id === String(body.abrir));
      // Sin nada que enseñar no se gasta un contacto.
      if (!x || !(x.propio || x.general || x.telefono)) return NextResponse.json({ error: 'No tenemos el contacto de esta persona' }, { status: 404 });
      const { data, error } = await s.admin.rpc('contacto_gratis_abrir', { p_user: s.userId, p_persona: x.id, p_tope: LIBRE_CONTACTOS });
      if (error) throw new Error(error.message);
      const a = await abiertos(s.admin, s.userId);
      if (data !== true) return NextResponse.json({ error: 'Has usado tus contactos gratis', quedan: quedan(a) }, { status: 402 });
      return NextResponse.json({ contacto: a[x.id], quedan: quedan(a) }, SIN_CACHE);
    }

    const f = body.filtros || {};
    const filtros = {
      bloque: SECCIONES.some((b) => b.value === f.bloque) ? f.bloque : 'todas',
      niveles: textos(f.niveles, 30),
      instituciones: textos(f.instituciones, 200),
      areas: textos(f.areas, 50),
      q: typeof f.q === 'string' ? f.q.slice(0, 200) : '',
    };
    const { data: cabe, error } = await s.admin.rpc('directorio_libre_contar', { p_user: s.userId, p_tope: LIBRE_CONSULTAS_DIA });
    if (error) throw new Error(error.message);
    if (cabe !== true) return NextResponse.json({ error: 'Has llegado al límite de consultas de hoy. Con suscripción no hay límite.', tope: true }, { status: 429 });
    const r = filtrarLibre(gente, filtros);
    return NextResponse.json({ total: r.total, filas: r.filas.map(paraEnsenar) }, SIN_CACHE);
  } catch (e) {
    return fallo(e);
  }
}
