// =====================================================================
// BACKOFFICE: buscar en LinkedIn con la propia cuenta (18-12-2026, temporal)
// app/api/backoffice/prueba-linkedin/route.js
//
// Cada uno conecta la suya en la página de Unipile y prueba una frase. Sirve
// para ver si una cuenta normal trae foto, puesto y resultados que valgan
// antes de montarlo en «Buscar personas». No guarda nada: el identificador de
// la conexión va en una galleta del navegador, atada a su usuario.
// =====================================================================

import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { usuarioBuscador } from '@/lib/buscador/acceso';
import { planificar } from '@/lib/buscador/plan';
import { hay, esCuenta, enlaceParaConectar, formas, buscar } from '@/lib/fuentes/linkedinCuenta';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

const RUTA = '/api/backoffice/prueba-linkedin';
const GALLETA = { httpOnly: true, secure: true, sameSite: 'lax', path: RUTA };
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const https = (u) => (/^https:\/\//.test(u || '') ? u : null);

// La conexión solo vale para el usuario que la hizo: va firmada con el suyo.
const firma = (usuario, cuenta) => crypto.createHmac('sha256', process.env.UNIPILE_API_KEY || '').update(`${usuario}|${cuenta}`).digest('hex');
function cuentaDe(usuario) {
  const [cuenta, f] = String(cookies().get('li_prueba')?.value || '').split('.');
  if (!esCuenta(cuenta) || !f) return null;
  const buena = Buffer.from(firma(usuario, cuenta));
  const dada = Buffer.from(f);
  return buena.length === dada.length && crypto.timingSafeEqual(buena, dada) ? cuenta : null;
}

function pagina(cuerpo, status = 200) {
  return new NextResponse(
    `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Prueba de LinkedIn</title>
<style>body{font:15px/1.5 system-ui;max-width:900px;margin:32px auto;padding:0 16px;color:#1a1a18}h1{font-size:22px}h2{font-size:17px;margin-top:28px}input{width:100%;box-sizing:border-box;font:inherit;padding:9px}button{font:inherit;padding:8px 16px;cursor:pointer;margin-top:10px}ul{list-style:none;padding:0}li{display:flex;gap:12px;align-items:center;padding:9px 0;border-bottom:1px solid #e0dfd8}img,i{width:48px;height:48px;border-radius:50%;background:#efeee8;object-fit:cover;flex:none}small{color:#5f5c55;overflow-wrap:anywhere}</style>
<body><h1>Buscar en LinkedIn con tu cuenta</h1>${cuerpo}</body></html>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store' } },
  );
}

const conectar = '<p>Conecta tu cuenta en la página de Unipile. GovTalent no ve tu contraseña. LinkedIn no permite este tipo de conexión y puede limitar la cuenta.</p><form method="post"><input type="hidden" name="accion" value="conectar"><button>Conectar mi LinkedIn</button></form>';
const buscador = (frase = '') => `<form method="post" onsubmit="b.disabled=true;b.textContent='Buscando…'"><input type="hidden" name="accion" value="buscar"><input name="frase" required minlength="3" maxlength="500" aria-label="A quién buscas" value="${esc(frase || 'Periodistas parlamentarios de medios de comunicación españoles')}"><button id="b">Buscar</button></form>`;

export async function GET(request) {
  const usuario = await usuarioBuscador();
  if (!usuario) return pagina('<p>Esta cuenta no tiene acceso.</p>', 403);
  if (!hay()) return pagina('<p>Falta la clave de Unipile en Vercel (UNIPILE_API_KEY).</p>', 500);
  const sp = new URL(request.url).searchParams;
  // La vuelta de Unipile: solo vale si la conexión la empezó este navegador.
  if (sp.get('vuelta')) {
    const esperada = cookies().get('li_vuelta')?.value;
    if (!esperada || esperada !== sp.get('vuelta')) return pagina(`<p>La conexión ha caducado. Empieza de nuevo.</p>${conectar}`, 400);
    const cuenta = sp.get('account_id');
    if (!esCuenta(cuenta)) return pagina(`<p>No se ha podido conectar: ${esc((sp.get('error_detail') || sp.get('error_title') || 'sin detalle').slice(0, 300))}</p>${conectar}`, 400);
    const res = NextResponse.redirect(new URL(RUTA, request.url), 303);
    res.cookies.set('li_prueba', `${cuenta}.${firma(usuario.id, cuenta)}`, { ...GALLETA, maxAge: 8 * 24 * 3600 });
    res.cookies.set('li_vuelta', '', { ...GALLETA, maxAge: 0 });
    return res;
  }
  return pagina(cuentaDe(usuario.id) ? `<p>Cuenta conectada.</p>${buscador()}` : conectar);
}

export async function POST(request) {
  const origen = request.headers.get('origin');
  if (!origen || !URL.canParse(origen) || new URL(origen).host !== request.headers.get('host')) return pagina('<p>Origen no válido.</p>', 403);
  const usuario = await usuarioBuscador();
  if (!usuario) return pagina('<p>Esta cuenta no tiene acceso.</p>', 403);
  if (!hay()) return pagina('<p>Falta la clave de Unipile en Vercel (UNIPILE_API_KEY).</p>', 500);
  const datos = await request.formData();
  try {
    if (datos.get('accion') === 'conectar') {
      const vuelta = crypto.randomUUID();
      const enlace = await enlaceParaConectar(`${new URL(origen).origin}${RUTA}?vuelta=${vuelta}`);
      const res = NextResponse.redirect(enlace, 303);
      res.cookies.set('li_vuelta', vuelta, { ...GALLETA, maxAge: 20 * 60 });
      return res;
    }
    const cuenta = cuentaDe(usuario.id);
    if (!cuenta) return pagina(conectar);
    const frase = String(datos.get('frase') || '').trim().slice(0, 500);
    if (frase.length < 3) return pagina(buscador(), 400);
    const plan = await planificar(frase);
    const partes = [];
    for (const f of formas(plan)) {
      if (!f.pedido || f.pedido === '()') continue;
      let html;
      let parar = false;
      try {
        const r = await buscar(cuenta, f);
        const con = (k) => r.personas.filter((p) => p[k]).length;
        html = `<p>${r.personas.length} personas en la primera página${r.total != null ? ` de ${esc(r.total)}` : ''}. Con foto: ${con('foto')}. Con puesto: ${con('cargo')}. Con titular: ${con('titular')}.</p><ul>${r.personas
          .map((p) => `<li>${https(p.foto) ? `<img src="${esc(p.foto)}" alt="" referrerpolicy="no-referrer">` : '<i></i>'}<span><b>${esc(p.nombre)}</b><br>${esc(p.cargo || p.titular)}<br><small>${esc([p.organizacion, p.ubicacion].filter(Boolean).join(', '))}</small></span></li>`)
          .join('')}</ul><p><small>Campos: ${esc(r.claves.join(', '))}</small></p>`;
      } catch (e) {
        console.error('[prueba-linkedin]', f.forma, e.message);
        html = `<p>Error: ${esc(e.message)}</p>`;
        // Cuenta desconectada o límite de LinkedIn: no se insiste.
        parar = [401, 402, 403, 429].includes(e.status) || e.status >= 500;
      }
      partes.push(`<h2>Forma: ${f.forma}</h2><p><small>${esc(f.pedido)}</small></p>${html}`);
      if (parar) break;
      await new Promise((r) => setTimeout(r, 2500));
    }
    return pagina(`${buscador(frase)}${partes.join('') || '<p>La IA no ha sacado ningún cargo de esa frase.</p>'}`);
  } catch (e) {
    console.error('[prueba-linkedin]', e.message);
    return pagina(`<p>Error: ${esc(e.message)}</p>${cuentaDe(usuario.id) ? buscador() : conectar}`, 502);
  }
}
