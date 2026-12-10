import { notFound } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase/admin';
import { exigir, datosCabecera } from '../../../../_lib/servidor';
import Cabecera from '../../../../_components/Cabecera';
import OfertaForm from '../../../../_components/OfertaForm';

export default async function EditarOferta({ params }) {
  const ctx = await exigir('admin');
  const admin = createAdminClient();
  const [{ data: oferta }, { data: empresas }] = await Promise.all([
    admin.from('careers_ofertas').select('*').eq('id', params.id).maybeSingle(),
    admin.from('careers_empresas').select('id, nombre').order('nombre'),
  ]);
  if (!oferta) notFound();
  return (
    <>
      <Cabecera {...datosCabecera(ctx, 'admin')}>
        <div className="apc-titulo" style={{ paddingBottom: 36 }}>
          <span className="apc-lab-osc">Editar oferta</span>
          <h1>{oferta.titulo}</h1>
        </div>
      </Cabecera>
      <OfertaForm empresas={empresas || []} oferta={oferta} />
    </>
  );
}
