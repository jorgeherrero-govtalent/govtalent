// =====================================================================
// Buscar personas (components/buscador/BuscarPersonas.js)
//
//   GET                                             ¿puede usarlo? { acceso }
//   POST { accion: 'buscar', frase, pagina }        20 créditos de Coresignal por página (40 con socios y directores)
//        { …, plan, filtros, conPlan, cambios }     la misma búsqueda con los filtros tocados a mano
//   POST { accion: 'ficha', id }                    20 créditos de Coresignal: foto y trayectoria
//   POST { accion: 'correo', persona }              1 crédito de FullEnrich si lo encuentra
//   POST { accion: 'recoger', id, persona }         no gasta
//   POST { accion: 'sugerir', campo, frase, actuales }
//
// De lo que llega de los proveedores no se guarda nada.
// =====================================================================

import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { buscar } from '@/lib/buscador';
import { usuarioBuscador } from '@/lib/buscador/acceso';
import { leerPersona, pedirCorreo, recoger } from '@/lib/buscador/correo';
import { sugerir, CON_SUGERENCIAS } from '@/lib/buscador/sugerir';
import { ficha } from '@/lib/fuentes/coresignal';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';
export const maxDuration = 120;

const json = (cuerpo, status = 200) => NextResponse.json(cuerpo, { status, headers: { 'Cache-Control': 'private, no-store' } });
const textos = (v, max) => (Array.isArray(v) ? v.map((x) => String(x || '').trim().slice(0, 120)).filter(Boolean).slice(0, max) : []);

export async function GET() {
  return json({ acceso: !!(await usuarioBuscador()) });
}

export async function POST(request) {
  const origen = request.headers.get('origin');
  if (!origen || !URL.canParse(origen) || new URL(origen).host !== request.headers.get('host')) return json({ error: 'Origen no válido' }, 403);
  const usuario = await usuarioBuscador();
  if (!usuario) return json({ error: 'No autorizado' }, 403);
  const body = await request.json().catch(() => ({}));
  try {
    if (body.accion === 'buscar' || body.accion === 'sugerir') {
      const frase = String(body.frase || '').trim().slice(0, 500);
      if (frase.length < 3) return json({ error: 'Escribe a quién buscas' }, 400);
      if (body.accion === 'sugerir') {
        if (!CON_SUGERENCIAS.includes(body.campo)) return json({ error: 'Filtro desconocido' }, 400);
        return json({ valores: await sugerir(body.campo, frase, textos(body.actuales, 30)) });
      }
      const pagina = Math.min(50, Math.max(1, Math.floor(Number(body.pagina) || 1)));
      const tocados = body.plan || body.filtros ? { plan: body.plan, filtros: body.filtros, conPlan: body.conPlan === true, cambios: textos(body.cambios, 12) } : null;
      const admin = createAdminClient();
      const r = await buscar(admin, frase, { pagina, tocados });
      // Al historial, solo la frase recién escrita.
      if (!tocados && pagina === 1) {
        const { error } = await admin.from('contactos_busquedas').insert({ user_id: usuario.id, consulta: frase, origen: 'frase', filtros: r.filtros || {}, persona: null, total: r.personas.length });
        if (error) console.error('[buscador] historial:', error.message);
      }
      return json(r);
    }
    if (body.accion === 'ficha') {
      if (!/^\d{1,15}$/.test(String(body.id))) return json({ error: 'Identificador no válido' }, 400);
      const { persona } = await ficha(body.id);
      return json({ persona });
    }
    const persona = leerPersona(body.persona);
    if (!persona) return json({ error: 'Faltan el nombre completo o la organización' }, 400);
    if (body.accion === 'correo') return json(await pedirCorreo(createAdminClient(), persona));
    if (body.accion === 'recoger') {
      if (!/^[\w-]{8,64}$/.test(String(body.id))) return json({ error: 'Identificador no válido' }, 400);
      return json(await recoger(body.id, persona));
    }
    return json({ error: 'Acción desconocida' }, 400);
  } catch (e) {
    console.error('[buscador]', body.accion, e.message);
    return json({ error: e.status === 402 ? 'No quedan créditos en el proveedor' : 'No se ha podido completar. Vuelve a intentarlo.' }, 502);
  }
}
