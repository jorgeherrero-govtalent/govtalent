import { resend } from '@/lib/resend';
import { createAdminClient } from '@/lib/supabase/admin';
import { CAREERS_URL } from '@/lib/careers/config';

/**
 * Correos de AP Careers. Los enlaces de acceso no los manda Supabase (sus
 * plantillas son las de GovTalent): se generan aquí con generateLink y se
 * envían con Resend, con la marca de AP. El enlace lleva el token_hash a
 * /auth/confirmar, que abre la sesión con verifyOtp.
 */

export const CAREERS_FROM = process.env.CAREERS_EMAIL_FROM || 'AP institute Careers <hola@govtalent.app>';

/**
 * tipo: 'signup' (alta con contraseña), 'magiclink' (empresa) o
 * 'recovery' (nueva contraseña). Devuelve la URL o lanza un error con
 * code = 'existe' si el alta choca con una cuenta que ya existe.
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

/** Crea la cuenta sin contraseña si no existe (acceso de empresa). */
export async function asegurarCuenta(email) {
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error && !/already|registered|exists/i.test(error.message)) throw error;
}

function escapar(t) {
  return String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

function plantilla({ etiqueta, titulo, parrafos, boton, enlace, pie }) {
  const logo = `${CAREERS_URL}/careers/ap-institute-blanco.png`;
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
<p style="margin:24px 0"><a href="${escapar(enlace)}" style="display:inline-block;background:#3650A2;color:#ffffff;text-decoration:none;font-size:15px;font-weight:500;padding:13px 22px;border-radius:6px">${escapar(boton)}</a></p>
<p style="margin:0;font-size:12px;color:#7A7F8C">${escapar(pie || 'Si no has pedido este correo, puedes ignorarlo.')}</p>
</td></tr>
<tr><td style="padding:16px 4px;font-size:12px;color:#7A7F8C">AP institute | Universidad Nebrija. Powered by GovTalent</td></tr>
</table></td></tr></table></body></html>`;
}

export async function enviarCorreo({ para, asunto, ...resto }) {
  return resend.emails.send({ from: CAREERS_FROM, to: para, subject: asunto, html: plantilla(resto) });
}
