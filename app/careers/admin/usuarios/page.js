import { createAdminClient } from '@/lib/supabase/admin';
import { enTandas } from '@/lib/careers/datos';
import { exigir, datosCabecera } from '../../_lib/servidor';
import Cabecera from '../../_components/Cabecera';
import Usuarios from '../../_components/Usuarios';

/** Cuentas de AP Careers: las crea el administrador, con contraseña temporal. */
export default async function AdminUsuarios() {
  const ctx = await exigir('admin');
  const admin = createAdminClient();
  const [{ data: miembros }, { data: empresas }] = await Promise.all([
    admin
      .from('careers_miembros')
      .select('user_id, rol, programa, promocion, empresa_id, password_temporal, created_at')
      .order('created_at', { ascending: false })
      .limit(5000),
    admin.from('careers_empresas').select('id, nombre').order('nombre'),
  ]);
  const ids = (miembros || []).map((m) => m.user_id);
  const usuarios = await enTandas((t) => admin.from('users').select('id, email, first_name, last_name').in('id', t), ids);
  const u = new Map(usuarios.map((x) => [x.id, x]));
  const lista = (miembros || []).map((m) => {
    const x = u.get(m.user_id) || {};
    return {
      ...m,
      email: x.email,
      nombre: [x.first_name, x.last_name].filter(Boolean).join(' '),
    };
  });

  return (
    <>
      <Cabecera {...datosCabecera(ctx, 'admin')}>
        <div className="apc-titulo" style={{ paddingBottom: 36 }}>
          <span className="apc-lab-osc">Administración</span>
          <h1>Usuarios</h1>
        </div>
      </Cabecera>
      <Usuarios usuarios={lista} empresas={empresas || []} yo={ctx.user.id} />
    </>
  );
}
