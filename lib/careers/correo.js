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

export const CONTACTO = 'info@apinstitute.com';

/**
 * HTML de los correos de AP Careers. Cabecera con el lockup de la
 * plataforma (AP institute | CAREERS, Powered by GovTalent). lista:
 * [{ titulo, detalle, enlace }] para los resúmenes; nota: línea pequeña
 * tras el botón; baja: enlace para dejar de recibir ese tipo de correo.
 * Siempre termina con el contacto de AP (decisión de Jorge, 11-12-2026).
 */
export function plantilla({ etiqueta, titulo, parrafos = [], lista = [], boton, enlace, nota, baja }) {
  const img = (f) => `${CAREERS_URL}/careers/${f}`;
  const filas = lista
    .map(
      (i) => `<tr><td style="padding:14px 0;border-top:1px solid #E6E8EE">
<a href="${escapar(i.enlace)}" style="font-size:15px;font-weight:500;color:#15161A;text-decoration:none">${escapar(i.titulo)}</a>
${i.detalle ? `<div style="font-size:13px;color:#7A7F8C;margin-top:4px">${escapar(i.detalle)}</div>` : ''}
</td></tr>`
    )
    .join('');
  return `<!doctype html><html lang="es"><body style="margin:0;background:#F4F6FB;font-family:Poppins,Arial,sans-serif;color:#3A3D46">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6FB"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden">
<tr><td style="background:#1A2856;background-image:linear-gradient(115deg,#1A2856 0%,#3650A2 58%,#2A4EEF 100%);padding:22px 28px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="vertical-align:middle"><img src="${img('ap-institute-blanco.png')}" alt="AP institute" width="153" height="36" style="display:block;width:153px;height:36px;border:0"></td>
<td style="vertical-align:middle;padding:0 14px"><div style="width:1px;height:30px;background:#A9B5E3"></div></td>
<td style="vertical-align:middle">
<div style="font-size:13px;letter-spacing:3px;color:#ffffff;line-height:1;font-weight:400">CAREERS</div>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:5px"><tr>
<td style="font-size:10px;color:#DCE1F2;font-weight:300;padding-right:5px;white-space:nowrap">Powered by</td>
<td><img src="${img('govtalent-blanco.png')}" alt="GovTalent" width="64" height="11" style="display:block;width:64px;height:11px;border:0"></td>
</tr></table>
</td></tr></table>
</td></tr>
<tr><td style="padding:30px 28px 26px">
<p style="margin:0 0 8px;font-size:11px;letter-spacing:3px;color:#2A4EEF;font-weight:500">${escapar(etiqueta)}</p>
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;font-weight:500;color:#15161A">${escapar(titulo)}</h1>
${parrafos.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6">${escapar(p)}</p>`).join('')}
${filas ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 4px">${filas}</table>` : ''}
${boton && enlace ? `<p style="margin:24px 0 8px"><a href="${escapar(enlace)}" style="display:inline-block;background:#3650A2;color:#ffffff;text-decoration:none;font-size:15px;font-weight:500;padding:13px 22px;border-radius:6px">${escapar(boton)}</a></p>` : ''}
${nota ? `<p style="margin:12px 0 0;font-size:13px;color:#7A7F8C">${escapar(nota)}</p>` : ''}
<p style="margin:24px 0 0;padding-top:18px;border-top:1px solid #E6E8EE;font-size:13px;color:#3A3D46">Si tienes dudas, escríbenos a <a href="mailto:${CONTACTO}" style="color:#3650A2;text-decoration:none;font-weight:500">${CONTACTO}</a></p>
</td></tr>
</table>
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%">
<tr><td align="center" style="padding:22px 12px 4px">
<img src="${img('isotipo-azul.png')}" alt="" width="28" height="29" style="display:block;width:28px;height:29px;border:0;margin:0 auto 10px">
<div style="font-size:12px;color:#7A7F8C;line-height:1.6">Instituto Europeo de Asuntos Públicos y Gobierno</div>
<div style="font-size:12px;line-height:1.6"><a href="https://apinstitute.com" style="color:#3650A2;text-decoration:none">apinstitute.com</a>${baja ? `&nbsp;&nbsp;&nbsp;<a href="${escapar(baja)}" style="color:#7A7F8C;text-decoration:underline">Dejar de recibir estos correos</a>` : ''}</div>
</td></tr>
</table>
</td></tr></table></body></html>`;
}

export async function enviarCorreo({ para, asunto, baja, ...resto }) {
  return resend.emails.send({
    from: CAREERS_FROM,
    to: para,
    subject: asunto,
    html: plantilla({ ...resto, baja }),
    ...(baja ? { headers: { 'List-Unsubscribe': `<${baja}>` } } : {}),
  });
}
