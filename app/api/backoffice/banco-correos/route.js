// =====================================================================
// BACKOFFICE: prueba de correos con FullEnrich (18-12-2026, temporal)
// app/api/backoffice/banco-correos/route.js
//
// Formulario para pegar personas cuyo correo ya conocemos y ver si FullEnrich
// lo encuentra. Al proveedor le llegan el nombre, la organización y el enlace
// de LinkedIn; el correo conocido se queda aquí y solo sirve para comparar.
// No guarda nada. Solo platform_admin. Borrar al terminar la prueba.
// =====================================================================

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { hay, pedirCorreos, resultado } from '@/lib/fuentes/fullenrich';
import { leerListaCorreos, compararCorreo, resumirCorreos } from '@/lib/fuentes/comparar';
import { hayVerificador, verificarCorreo } from '@/lib/verificarCorreo';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const MAX = 45; // la cuenta de prueba trae 50 créditos, uno por correo
const ESPERA_MS = 200000;
const CADA_MS = 30000; // lo que recomienda FullEnrich entre consultas

async function requireSuperadmin() {
  const supabase = createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return null;
  const { data: profile } = await supabase.from('users').select('role').eq('id', authData.user.id).single();
  return profile?.role === 'platform_admin' ? authData.user : null;
}

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function pagina({ aviso = '', lista = '', id = '', status = 200 } = {}) {
  const html = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Prueba de correos</title>
<body style="font:16px/1.5 system-ui;max-width:860px;margin:40px auto;padding:0 16px">
<h1 style="font-size:22px">Prueba de correos</h1>
${aviso ? `<p role="status" style="white-space:pre-wrap"><b>${esc(aviso)}</b></p>` : ''}
<p>Una persona por línea: <b>apellidos, nombre | organización | enlace de LinkedIn | correo conocido</b>. Máximo ${MAX}. El correo no se envía a FullEnrich.</p>
<form method="post" onsubmit="b.disabled=true;b.textContent='Buscando, no cierres la pestaña…'">
<input type="hidden" name="id" value="${esc(id)}">
<textarea name="lista" required rows="20" ${id ? 'readonly' : ''} style="width:100%;box-sizing:border-box;font:13px/1.5 monospace">${esc(lista)}</textarea>
<p><button id="b" style="font:inherit;padding:8px 16px">${id ? 'Ver el resultado' : 'Lanzar la prueba'}</button></p></form></body></html>`;
  return new NextResponse(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store' } });
}

export async function GET() {
  if (!(await requireSuperadmin())) return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  return pagina({ aviso: hay() ? '' : 'Todavía falta la clave de FullEnrich en Vercel.' });
}

export async function POST(request) {
  const origen = request.headers.get('origin');
  if (!origen || !URL.canParse(origen) || new URL(origen).host !== request.headers.get('host')) return NextResponse.json({ error: 'Origen no válido' }, { status: 403 });
  if (!(await requireSuperadmin())) return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  const datos = await request.formData();
  const lista = String(datos.get('lista') || '');
  if (!hay()) return pagina({ lista, aviso: 'Todavía falta la clave de FullEnrich en Vercel. No se ha gastado nada.', status: 500 });
  const { buenas, malas } = leerListaCorreos(lista);
  if (malas.length) return pagina({ lista, aviso: `No se ha gastado nada. Corrige estas líneas:\n${malas.join('\n')}`, status: 400 });
  if (!buenas.length || buenas.length > MAX) return pagina({ lista, aviso: `No se ha gastado nada. La lista tiene que tener entre 1 y ${MAX} personas.`, status: 400 });

  let id = String(datos.get('id') || '');
  if (id && !/^[\w-]{8,64}$/.test(id)) return pagina({ lista, aviso: 'Identificador no válido.', status: 400 });
  try {
    if (!id) id = await pedirCorreos(buenas);
  } catch (e) {
    return pagina({ lista, aviso: e.message, status: 502 });
  }

  // Desde aquí la petición ya está hecha: pase lo que pase, se conserva su
  // identificador para no pagarla dos veces.
  try {
    const inicio = Date.now();
    let r = { listo: false };
    while (!r.listo && Date.now() - inicio < ESPERA_MS) {
      await new Promise((ok) => setTimeout(ok, CADA_MS));
      r = await resultado(id, buenas.length);
    }
    if (!r.listo) return pagina({ lista, id, aviso: 'FullEnrich sigue buscando. Espera un minuto y pulsa «Ver el resultado»: no vuelve a gastar.' });

    const filas = buenas.map((p, i) => ({
      nombre: `${p.pila} ${p.apellidos}`,
      organizacion: p.institucion,
      con_linkedin: !!p.linkedin,
      esperado: p.esperado,
      correo: compararCorreo(p.esperado, r.filas[i].correos),
      correos_fuente: r.filas[i].correos,
      estado_fuente: r.filas[i].estado,
    }));
    // Un correo distinto del que conocemos puede ser bueno: lo dice el verificador.
    if (hayVerificador()) {
      await Promise.all(filas.filter((f) => f.correos_fuente.length && !f.correo.startsWith('acierto')).map(async (f) => {
        f.verificador = (await verificarCorreo(f.correos_fuente[0])).resultado;
      }));
    }
    return NextResponse.json({ fuente: 'fullenrich', id, estado: r.estado, creditos: r.creditos, resumen: resumirCorreos(filas), filas }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    return pagina({ lista, id, aviso: `${e.message}\nPulsa «Ver el resultado» para volver a intentarlo: no vuelve a gastar.`, status: 502 });
  }
}
