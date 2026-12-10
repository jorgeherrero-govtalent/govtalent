import { createAdminClient } from '@/lib/supabase/admin';
import { enviarCorreo } from '@/lib/careers/correo';
import { cuerpo, error, ok, exigirAdmin, origenDe } from '@/lib/careers/api';

/** Invitar a inscribirse a un perfil de la comunidad que encaja. */
export async function POST(request) {
  const { fallo } = await exigirAdmin();
  if (fallo) return fallo;
  const { ofertaId, userId } = await cuerpo(request);
  const admin = createAdminClient();
  const [{ data: oferta }, { data: u }] = await Promise.all([
    admin.from('careers_ofertas').select('id, titulo, estado, careers_empresas(nombre)').eq('id', ofertaId).maybeSingle(),
    admin.from('users').select('email, first_name').eq('id', userId).maybeSingle(),
  ]);
  if (!oferta || !u) return error('No se ha encontrado.', 404);
  if (oferta.estado !== 'publicada') return error('Publica la oferta antes de invitar.');
  try {
    await enviarCorreo({
      para: u.email,
      asunto: `Una oferta que encaja contigo: ${oferta.titulo}`,
      etiqueta: 'AP CAREERS',
      titulo: `${u.first_name ? `${u.first_name}, creemos` : 'Creemos'} que esta oferta encaja contigo`,
      parrafos: [
        `El equipo de AP institute te invita a inscribirte en «${oferta.titulo}»${oferta.careers_empresas?.nombre ? `, de ${oferta.careers_empresas.nombre}` : ''}.`,
      ],
      boton: 'Ver la oferta',
      enlace: `${origenDe(request)}/`,
    });
  } catch (e) {
    console.error('[careers] invitar', e);
    return error('No se ha podido enviar el correo.', 502);
  }
  await admin.from('careers_sugerencias').update({ invitado_en: new Date().toISOString() }).eq('oferta_id', ofertaId).eq('user_id', userId);
  return ok();
}
