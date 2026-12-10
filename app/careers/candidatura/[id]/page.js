import { notFound, redirect } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase/admin';
import { perfilCompleto } from '@/lib/careers/datos';
import { contextoCareers, rutasCareers, nombreDe } from '@/lib/careers/sesion';
import { datosCabecera } from '../../_lib/servidor';
import Cabecera from '../../_components/Cabecera';
import FichaCandidatura from '../../_components/FichaCandidatura';

/** Perfil de un candidato dentro de una oferta: administrador y empresa. */
export default async function PaginaCandidatura({ params }) {
  const { base } = rutasCareers();
  const ctx = await contextoCareers();
  if (!ctx.user) redirect(`${base}/login`);
  if (ctx.debeCambiar) redirect(`${base}/nueva-contrasena?primera=1`);
  const admin = createAdminClient();
  const { data: cand } = await admin
    .from('careers_candidaturas')
    .select('*, careers_ofertas(*, careers_empresas(nombre))')
    .eq('id', params.id)
    .maybeSingle();
  if (!cand) notFound();
  const oferta = cand.careers_ofertas;
  const esAdmin = ctx.rol === 'admin';
  const comoEmpresa = !esAdmin;
  if (comoEmpresa) {
    const visible = oferta.compartir_modo === 'todos' || cand.compartida;
    if (!ctx.ofertasEmpresa.includes(oferta.id) || !visible) notFound();
  }

  const [perfil, { data: coms }] = await Promise.all([
    perfilCompleto(cand.user_id),
    admin.from('careers_comentarios').select('id, autor_id, autor_tipo, texto, created_at').eq('candidatura_id', cand.id).order('created_at'),
  ]);
  if (!perfil) notFound();
  const autores = [...new Set((coms || []).map((c) => c.autor_id).filter(Boolean))];
  const { data: us } = autores.length ? await admin.from('users').select('id, first_name, last_name, email').in('id', autores) : { data: [] };
  const nombres = new Map((us || []).map((u) => [u.id, nombreDe(u)]));
  const comentarios = (coms || []).map((c) => ({
    ...c,
    autor: c.autor_id === ctx.user.id ? 'Tú' : `${nombres.get(c.autor_id) || ''}${c.autor_tipo === 'admin' ? ' (AP institute)' : ''}`.trim(),
  }));

  // La empresa no ve las notas internas ni, sin permiso, el contacto.
  const verContacto = esAdmin || oferta.puede_contacto;
  if (!verContacto) {
    perfil.usuario = { ...perfil.usuario, email: null, phone: null, linkedin_url: null };
    perfil.candidato = { ...perfil.candidato, contact_email: null, linkedin_url: null };
  }
  const candidatura = {
    id: cand.id,
    fase: cand.fase,
    compartida: cand.compartida,
    carta: cand.carta,
    created_at: cand.created_at,
    match_puntuacion: oferta.puede_matching || esAdmin ? cand.match_puntuacion : null,
    match_motivo: oferta.puede_matching || esAdmin ? cand.match_motivo : null,
    notas_internas: esAdmin ? cand.notas_internas : null,
    tieneCv: Boolean(cand.cv_path || perfil.candidato?.cv_url),
  };
  const permisos = {
    esAdmin,
    fase: esAdmin || oferta.puede_fase,
    comentar: esAdmin || oferta.puede_comentar,
    cv: esAdmin || oferta.puede_cv,
    matching: esAdmin || oferta.puede_matching,
    contacto: verContacto,
  };
  const ctxCab = { ...ctx, nombre: nombreDe(ctx.perfil), esEmpresa: ctx.rol === 'empresa' };

  return (
    <FichaCandidatura
      cabecera={datosCabecera(ctxCab, esAdmin ? 'admin' : 'empresa')}
      perfil={perfil}
      candidatura={candidatura}
      oferta={{ id: oferta.id, titulo: oferta.titulo, empresa: oferta.careers_empresas?.nombre }}
      comentarios={comentarios}
      permisos={permisos}
      volver={esAdmin ? `${base}/admin/ofertas/${oferta.id}` : `${base}/empresa?oferta=${oferta.id}`}
    />
  );
}
