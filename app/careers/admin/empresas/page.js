import { createAdminClient } from '@/lib/supabase/admin';
import { exigir, datosCabecera } from '../../_lib/servidor';
import Cabecera from '../../_components/Cabecera';
import Empresas from '../../_components/Empresas';

export default async function AdminEmpresas() {
  const ctx = await exigir('admin');
  const admin = createAdminClient();
  const [{ data: empresas }, { data: ofertas }, { data: accesos }] = await Promise.all([
    admin.from('careers_empresas').select('id, nombre, web, created_at').order('nombre'),
    admin.from('careers_ofertas').select('id, empresa_id, estado'),
    admin.from('careers_accesos_empresa').select('oferta_id, email'),
  ]);
  const porEmpresa = new Map();
  const ofertaEmpresa = new Map((ofertas || []).map((o) => [o.id, o.empresa_id]));
  for (const o of ofertas || []) {
    const e = porEmpresa.get(o.empresa_id) || { ofertas: 0, abiertas: 0, personas: new Set() };
    e.ofertas += 1;
    if (o.estado === 'publicada') e.abiertas += 1;
    porEmpresa.set(o.empresa_id, e);
  }
  for (const a of accesos || []) porEmpresa.get(ofertaEmpresa.get(a.oferta_id))?.personas.add(a.email);
  const lista = (empresas || []).map((e) => {
    const x = porEmpresa.get(e.id);
    return { ...e, ofertas: x?.ofertas || 0, abiertas: x?.abiertas || 0, personas: x ? [...x.personas] : [] };
  });

  return (
    <>
      <Cabecera {...datosCabecera(ctx, 'admin')}>
        <div className="apc-titulo" style={{ paddingBottom: 36 }}>
          <span className="apc-lab-osc">Administración</span>
          <h1>Empresas</h1>
        </div>
      </Cabecera>
      <Empresas empresas={lista} />
    </>
  );
}
