import { resend } from '@/lib/resend';
import { createAdminClient } from '@/lib/supabase/admin';
import { CAREERS_URL } from '@/lib/careers/config';

/**
 * Correos de AP Careers, con la marca de AP y enviados con Resend:
 * - los datos de acceso que da el administrador al crear una cuenta;
 * - el enlace de «No recuerdo mi contraseña», que no manda Supabase (sus
 *   plantillas son las de GovTalent): se genera aquí con generateLink y
 *   lleva el token_hash a /auth/confirmar, que abre la sesión con verifyOtp.
 */

export const CAREERS_FROM = process.env.CAREERS_EMAIL_FROM || 'AP institute Careers <hola@govtalent.app>';

/**
 * tipo: 'recovery' (nueva contraseña). Devuelve la URL del enlace.
 */
export async function enlaceAcceso({ tipo, email, password, nombre, apellidos, origen, siguiente = '/' }) {
  const admin = createAdminClient();
  const opciones = {};
  if (tipo === 'signup') opciones.data = { first_name: nombre || undefined, last_name: apellidos || undefined };
  const { data, error } = await admin.auth.admin.generateLink({
    type: tipo,
    email,
    ...(tipo === 'signup' ? { password } : {}),
    options: opciones,
  });
  if (error) {
    const e = new Error(error.message);
    if (/already|registered|exists/i.test(error.message)) e.code = 'existe';
    throw e;
  }
  const hash = data?.properties?.hashed_token;
  if (!hash) throw new Error('Sin token');
  const q = new URLSearchParams({ token_hash: hash, type: tipo, next: siguiente });
  return `${origen}/auth/confirmar?${q.toString()}`;
}

/** Contraseña temporal legible: sin caracteres que se confundan (0/O, 1/l). */
export function passwordTemporal() {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz';
  const cifras = '23456789';
  const todos = letras + cifras;
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let p = '';
  for (let i = 0; i < 12; i++) p += todos[bytes[i] % todos.length];
  // Al menos una cifra y una letra.
  return p.slice(0, 10) + cifras[bytes[10] % cifras.length] + letras[bytes[11] % letras.length];
}

function escapar(t) {
  return String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

/**
 * HTML de los correos de AP Careers. lista: [{ titulo, detalle, enlace }]
 * para los resúmenes; baja: enlace para dejar de recibir ese tipo de correo.
 */
export function plantilla({ etiqueta, titulo, parrafos = [], lista = [], boton, enlace, pie, baja }) {
  const logo = `${CAREERS_URL}/careers/ap-institute-blanco.png`;
  const filas = lista
    .map(
      (i) => `<tr><td style="padding:14px 0;border-top:1px solid #E6E8EE">
<a href="${escapar(i.enlace)}" style="font-size:15px;font-weight:500;color:#15161A;text-decoration:none">${escapar(i.titulo)}</a>
${i.detalle ? `<div style="font-size:13px;color:#7A7F8C;margin-top:4px">${escapar(i.detalle)}</div>` : ''}
</td></tr>`
    )
    .join('');
  return `<!doctype html><html lang="es"><body style="margin:0;background:#ffffff;font-family:Poppins,Arial,sans-serif;color:#3A3D46">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%">
<tr><td style="background:#1A2856;background-image:linear-gradient(115deg,#1A2856 0%,#3650A2 58%,#2A4EEF 100%);padding:24px 28px;border-radius:10px 10px 0 0">
<img src="${logo}" alt="AP institute" height="40" style="display:block;height:40px;border:0">
</td></tr>
<tr><td style="padding:28px;border:1px solid #E6E8EE;border-top:0;border-radius:0 0 10px 10px">
<p style="margin:0 0 8px;font-size:11px;letter-spacing:3px;color:#2A4EEF;font-weight:500">${escapar(etiqueta)}</p>
<h1 style="margin:0 0 16px;font-size:22px;font-weight:500;color:#15161A">${escapar(titulo)}</h1>
${parrafos.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6">${escapar(p)}</p>`).join('')}
${filas ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 4px">${filas}</table>` : ''}
${boton && enlace ? `<p style="margin:24px 0"><a href="${escapar(enlace)}" style="display:inline-block;background:#3650A2;color:#ffffff;text-decoration:none;font-size:15px;font-weight:500;padding:13px 22px;border-radius:6px">${escapar(boton)}</a></p>` : ''}
${pie ? `<p style="margin:0;font-size:12px;color:#7A7F8C">${escapar(pie)}</p>` : ''}
</td></tr>
<tr><td style="padding:16px 4px;font-size:12px;color:#7A7F8C">AP institute | Universidad Nebrija. Powered by GovTalent${baja ? `<br><a href="${escapar(baja)}" style="color:#7A7F8C">Dejar de recibir estos correos</a>` : ''}</td></tr>
</table></td></tr></table></body></html>`;
}

export async function enviarCorreo({ para, asunto, baja, ...resto }) {
  return resend.emails.send({
    from: CAREERS_FROM,
    to: para,
    subject: asunto,
    html: plantilla({ ...resto, baja, pie: resto.pie === undefined ? 'Si no has pedido este correo, puedes ignorarlo.' : resto.pie }),
    ...(baja ? { headers: { 'List-Unsubscribe': `<${baja}>` } } : {}),
  });
}
