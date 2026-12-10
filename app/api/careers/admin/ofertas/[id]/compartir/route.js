import { createAdminClient } from '@/lib/supabase/admin';
import { asegurarCuenta, enlaceAcceso, enviarCorreo } from '@/lib/careers/correo';
import { cuerpo, error, ok, exigirAdmin, correoValido, origenDe } from '@/lib/careers/api';

/**
 * Acceso de la empresa a una oferta.
 * POST { email } añade a la persona y le manda el enlace de acceso (o se
 * lo reenvía). DELETE { email } le quita el acceso.
 */
export async function POST(request, { params }) {
  const { ctx, fallo } = await exigirAdmin();
  if (fallo) return fallo;
  const { email: bruto } = await cuerpo(request);
  const email = String(bruto || '').trim().toLowerCase();
  if (!correoValido(email)) return error('Escribe un correo válido.');
  const admin = createAdminClient();
  const { data: oferta } = await admin
    .from('careers_ofertas')
    .select('id, titulo, estado, careers_empresas(nombre)')
    .eq('id', params.id)
    .maybeSingle();
  if (!oferta) return error('No se ha encontrado la oferta.', 404);
  if (oferta.estado === 'cerrada') return error('La oferta está cerrada: vuelve a abrirla para dar acceso.');

  const { error: err } = await admin
    .from('careers_accesos_empresa')
    .upsert({ oferta_id: oferta.id, email, created_by: ctx.user.id }, { onConflict: 'oferta_id,email', ignoreDuplicates: true });
  if (err) {
    console.error('[careers] compartir', err);
    return error('No se ha podido dar acceso.', 500);
  }

  try {
    await asegurarCuenta(email);
    const enlace = await enlaceAcceso({ tipo: 'magiclink', email, origen: origenDe(request), siguiente: '/empresa' });
    await enviarCorreo({
      para: email,
      asunto: `Candidatos para ${oferta.titulo}`,
      etiqueta: 'PORTAL DE EMPRESAS',
      titulo: 'AP institute ha compartido candidatos contigo',
      parrafos: [
        `Ya puedes ver en AP Careers los candidatos de la oferta «${oferta.titulo}»${oferta.careers_empresas?.nombre ? ` de ${oferta.careers_empresas.nombre}` : ''}.`,
        'El enlace caduca en una hora. Cuando caduque, entra en AP Careers con «Acceso empresas» y te mandamos otro.',
      ],
      boton: 'Ver candidatos',
      enlace,
    });
    await admin.from('careers_accesos_empresa').update({ invitado_en: new Date().toISOString() }).eq('oferta_id', oferta.id).eq('email', email);
  } catch (e) {
    console.error('[careers] invitación empresa', e);
    return error('Se ha dado acceso, pero no se ha podido enviar el correo. Prueba a reenviarlo.', 502);
  }
  return ok();
}

export async function DELETE(request, { params }) {
  const { fallo } = await exigirAdmin();
  if (fallo) return fallo;
  const { email } = await cuerpo(request);
  const admin = createAdminClient();
  await admin.from('careers_accesos_empresa').delete().eq('oferta_id', params.id).eq('email', String(email || '').toLowerCase());
  return ok();
}
