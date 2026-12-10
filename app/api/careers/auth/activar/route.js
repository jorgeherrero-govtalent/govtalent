import { createAdminClient } from '@/lib/supabase/admin';
import { enlaceAcceso, enviarCorreo } from '@/lib/careers/correo';
import { cuerpo, error, ok, origenDe, correoValido } from '@/lib/careers/api';

/**
 * Activar la cuenta: solo para correos de la lista de acceso que sube el
 * administrador. Se crea la cuenta con la contraseña elegida y se manda
 * un enlace para confirmar el correo.
 */
export async function POST(request) {
  const { email: bruto, password, nombre, apellidos } = await cuerpo(request);
  const email = String(bruto || '').trim().toLowerCase();
  if (!correoValido(email)) return error('Escribe un correo válido.');
  if (!password || String(password).length < 8) return error('La contraseña tiene que tener al menos 8 caracteres.');
  if (!String(nombre || '').trim()) return error('Escribe tu nombre.');

  const admin = createAdminClient();
  const { data: lista } = await admin.from('careers_acceso').select('email').eq('email', email).maybeSingle();
  if (!lista) {
    return error(
      'Este correo no está en la lista de AP institute. Usa el correo con el que te matriculaste o escribe a AP institute para que lo añadan.',
      403
    );
  }

  let enlace;
  try {
    enlace = await enlaceAcceso({
      tipo: 'signup',
      email,
      password: String(password),
      nombre: String(nombre).trim(),
      apellidos: String(apellidos || '').trim(),
      origen: origenDe(request),
      siguiente: '/',
    });
  } catch (e) {
    if (e.code === 'existe') {
      return error('Ya hay una cuenta con este correo. Entra con tu contraseña o pide una nueva.', 409);
    }
    console.error('[careers] activar', e);
    return error('No se ha podido crear la cuenta. Inténtalo de nuevo.', 500);
  }

  await enviarCorreo({
    para: email,
    asunto: 'Activa tu cuenta de AP Careers',
    etiqueta: 'AP CAREERS',
    titulo: 'Activa tu cuenta',
    parrafos: [
      'Ya casi está. Confirma tu correo para entrar en AP Careers, el espacio de empleo y prácticas de la comunidad AP institute.',
    ],
    boton: 'Activar mi cuenta',
    enlace,
  });
  return ok();
}
