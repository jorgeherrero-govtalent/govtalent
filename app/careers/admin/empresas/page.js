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
    admin.from('careers_miembros').select('empresa_id, user_id').eq('rol', 'empresa'),
  ]);
  const porEmpresa = new Map();
  for (const o of ofertas || []) {
    const e = porEmpresa.get(o.empresa_id) || { ofertas: 0, abiertas: 0, personas: new Set() };
    e.ofertas += 1;
    if (o.estado === 'publicada') e.abiertas += 1;
    porEmpresa.set(o.empresa_id, e);
  }
  const ids = [...new Set((accesos || []).map((a) => a.user_id))];
  const { data: us } = ids.length ? await admin.from('users').select('id, email').in('id', ids) : { data: [] };
  const correo = new Map((us || []).map((u) => [u.id, u.email]));
  for (const a of accesos || []) {
    const e = porEmpresa.get(a.empresa_id) || { ofertas: 0, abiertas: 0, personas: new Set() };
    e.personas.add(correo.get(a.user_id));
    porEmpresa.set(a.empresa_id, e);
  }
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
