import { createAdminClient } from '@/lib/supabase/admin';
import { exigir, datosCabecera } from '../../../_lib/servidor';
import Cabecera from '../../../_components/Cabecera';
import OfertaForm from '../../../_components/OfertaForm';

export default async function NuevaOferta() {
  const ctx = await exigir('admin');
  const admin = createAdminClient();
  const { data: empresas } = await admin.from('careers_empresas').select('id, nombre').order('nombre');
  return (
    <>
      <Cabecera {...datosCabecera(ctx, 'admin')}>
        <div className="apc-titulo" style={{ paddingBottom: 36 }}>
          <span className="apc-lab-osc">Administración</span>
          <h1>Nueva oferta</h1>
        </div>
      </Cabecera>
      <OfertaForm empresas={empresas || []} />
    </>
  );
}
