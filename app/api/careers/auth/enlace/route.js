import { createAdminClient } from '@/lib/supabase/admin';
import { enlaceAcceso, enviarCorreo } from '@/lib/careers/correo';
import { cuerpo, error, ok, origenDe, correoValido } from '@/lib/careers/api';

/**
 * «No recuerdo mi contraseña»: enlace para elegir una contraseña nueva.
 * Siempre responde lo mismo, exista o no la cuenta, para no revelar qué
 * correos están dados de alta.
 */
export async function POST(request) {
  const { email: bruto } = await cuerpo(request);
  const email = String(bruto || '').trim().toLowerCase();
  if (!correoValido(email)) return error('Escribe un correo válido.');
  const origen = origenDe(request);
  const admin = createAdminClient();

  try {
    const { data: existe } = await admin.from('users').select('id').eq('email', email).maybeSingle();
    if (existe) {
      const enlace = await enlaceAcceso({ tipo: 'recovery', email, origen, siguiente: '/nueva-contrasena' });
      await enviarCorreo({
        para: email,
        asunto: 'Nueva contraseña de AP Careers',
        etiqueta: 'AP CAREERS',
        titulo: 'Elige una contraseña nueva',
        parrafos: ['Pulsa el botón para elegir una contraseña nueva. El enlace caduca en una hora.'],
        boton: 'Elegir contraseña',
        enlace,
        nota: 'Si no has pedido este correo, puedes ignorarlo.',
      });
    }
  } catch (e) {
    console.error('[careers] enlace', e);
  }
  return ok();
}
