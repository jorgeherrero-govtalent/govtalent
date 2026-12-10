import { notFound } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase/admin';
import { candidaturasDeOferta } from '@/lib/careers/candidaturas';
import { exigir, datosCabecera } from '../../../_lib/servidor';
import Cabecera from '../../../_components/Cabecera';
import Ats from '../../../_components/Ats';

export default async function AtsOferta({ params }) {
  const ctx = await exigir('admin');
  const admin = createAdminClient();
  const { data: oferta } = await admin.from('careers_ofertas').select('*, careers_empresas(nombre, web)').eq('id', params.id).maybeSingle();
  if (!oferta) notFound();
  const [candidaturas, { data: accesos }, { data: sug }] = await Promise.all([
    candidaturasDeOferta(oferta),
    admin.from('careers_miembros').select('user_id, password_temporal').eq('rol', 'empresa').eq('empresa_id', oferta.empresa_id),
    admin.from('careers_sugerencias').select('user_id, puntuacion, motivo, invitado_en').eq('oferta_id', oferta.id).order('puntuacion', { ascending: false }),
  ]);
  let personas = [];
  if (accesos?.length) {
    const { data: us } = await admin.from('users').select('id, email, first_name, last_name').in('id', accesos.map((a) => a.user_id));
    personas = (us || []).map((u) => ({
      user_id: u.id,
      email: u.email,
      nombre: [u.first_name, u.last_name].filter(Boolean).join(' '),
      password_temporal: accesos.find((a) => a.user_id === u.id)?.password_temporal,
    }));
  }
  let sugerencias = [];
  if (sug?.length) {
    const ids = sug.map((s) => s.user_id);
    const [{ data: us }, { data: mi }] = await Promise.all([
      admin.from('users').select('id, first_name, last_name, email').in('id', ids),
      admin.from('careers_miembros').select('user_id, programa, promocion').in('user_id', ids),
    ]);
    const u = new Map((us || []).map((x) => [x.id, x]));
    const m = new Map((mi || []).map((x) => [x.user_id, x]));
    sugerencias = sug.map((s) => ({
      ...s,
      nombre: [u.get(s.user_id)?.first_name, u.get(s.user_id)?.last_name].filter(Boolean).join(' ') || u.get(s.user_id)?.email,
      programa: [m.get(s.user_id)?.programa, m.get(s.user_id)?.promocion].filter(Boolean).join(', '),
    }));
  }

  return (
    <>
      <Cabecera {...datosCabecera(ctx, 'admin')} />
      <Ats oferta={oferta} candidaturas={candidaturas} accesos={personas} sugerencias={sugerencias} />
    </>
  );
}
