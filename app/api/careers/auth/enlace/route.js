import { createAdminClient } from '@/lib/supabase/admin';
import { asegurarCuenta, enlaceAcceso, enviarCorreo } from '@/lib/careers/correo';
import { cuerpo, error, ok, origenDe, correoValido } from '@/lib/careers/api';

/**
 * Enlaces por correo:
 * - tipo 'recuperar': nueva contraseña para quien ya tiene cuenta.
 * - tipo 'empresa': acceso sin contraseña para las personas de una
 *   empresa a las que el administrador ha dado acceso a una oferta.
 *
 * Siempre responde lo mismo, exista o no la cuenta, para no revelar qué
 * correos están dados de alta.
 */
export async function POST(request) {
  const { email: bruto, tipo } = await cuerpo(request);
  const email = String(bruto || '').trim().toLowerCase();
  if (!correoValido(email)) return error('Escribe un correo válido.');
  const origen = origenDe(request);
  const admin = createAdminClient();

  try {
    if (tipo === 'empresa') {
      const { data: accesos } = await admin
        .from('careers_accesos_empresa')
        .select('id, careers_ofertas!inner(estado)')
        .eq('email', email)
        .neq('careers_ofertas.estado', 'cerrada')
        .limit(1);
      if (accesos?.length) {
        await asegurarCuenta(email);
        const enlace = await enlaceAcceso({ tipo: 'magiclink', email, origen, siguiente: '/empresa' });
        await enviarCorreo({
          para: email,
          asunto: 'Tu acceso a AP Careers',
          etiqueta: 'PORTAL DE EMPRESAS',
          titulo: 'Entra para ver tus candidatos',
          parrafos: ['Este enlace te da acceso al portal de empresas de AP Careers. Caduca en una hora y solo se puede usar una vez.'],
          boton: 'Entrar en AP Careers',
          enlace,
        });
      }
    } else {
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
        });
      }
    }
  } catch (e) {
    console.error('[careers] enlace', tipo, e);
  }
  return ok();
}
