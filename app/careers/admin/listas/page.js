import { createAdminClient } from '@/lib/supabase/admin';
import { enTandas } from '@/lib/careers/datos';
import { exigir, datosCabecera } from '../../_lib/servidor';
import Cabecera from '../../_components/Cabecera';
import Listas from '../../_components/Listas';

export default async function AdminListas() {
  const ctx = await exigir('admin');
  const admin = createAdminClient();
  const [{ data: acceso }, { data: admins }] = await Promise.all([
    admin.from('careers_acceso').select('email, rol, programa, promocion, created_at').order('created_at', { ascending: false }).limit(5000),
    admin.from('careers_miembros').select('user_id').eq('rol', 'admin'),
  ]);
  const correos = (acceso || []).map((a) => a.email);
  const altas = await enTandas((t) => admin.from('users').select('email').in('email', t), correos);
  const activados = new Set(altas.map((u) => String(u.email).toLowerCase()));
  const idsAdmin = (admins || []).map((a) => a.user_id);
  const { data: usAdmin } = idsAdmin.length ? await admin.from('users').select('id, email, first_name, last_name').in('id', idsAdmin) : { data: [] };

  return (
    <>
      <Cabecera {...datosCabecera(ctx, 'admin')}>
        <div className="apc-titulo" style={{ paddingBottom: 36 }}>
          <span className="apc-lab-osc">Administración</span>
          <h1>Listas de acceso</h1>
        </div>
      </Cabecera>
      <Listas
        filas={(acceso || []).map((a) => ({ ...a, activado: activados.has(String(a.email).toLowerCase()) }))}
        administradores={(usAdmin || []).map((u) => ({ id: u.id, email: u.email, nombre: [u.first_name, u.last_name].filter(Boolean).join(' ') }))}
        yo={ctx.user.id}
      />
    </>
  );
}
