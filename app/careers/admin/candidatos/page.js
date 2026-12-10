import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/admin';
import { enTandas } from '@/lib/careers/datos';
import { ROL_ETIQUETA } from '@/lib/careers/config';
import { exigir, datosCabecera } from '../../_lib/servidor';
import Cabecera from '../../_components/Cabecera';

/** Miembros de AP Careers: alumni, alumnos y administradores. */
export default async function AdminCandidatos({ searchParams }) {
  const ctx = await exigir('admin');
  const rol = ['alumni', 'alumno'].includes(searchParams?.rol) ? searchParams.rol : null;
  const admin = createAdminClient();
  let q = admin.from('careers_miembros').select('user_id, rol, programa, promocion, created_at').order('created_at', { ascending: false }).limit(1000);
  q = rol ? q.eq('rol', rol) : q.in('rol', ['alumni', 'alumno']);
  const { data: miembros } = await q;
  const ids = (miembros || []).map((m) => m.user_id);
  const [usuarios, cands, cps] = await Promise.all([
    enTandas((t) => admin.from('users').select('id, first_name, last_name, email, professional_title').in('id', t), ids),
    enTandas((t) => admin.from('careers_candidaturas').select('user_id').in('user_id', t), ids),
    enTandas((t) => admin.from('candidate_profiles').select('user_id, cv_url').in('user_id', t), ids),
  ]);
  const u = new Map(usuarios.map((x) => [x.id, x]));
  const cv = new Set(cps.filter((c) => c.cv_url).map((c) => c.user_id));
  const n = new Map();
  for (const c of cands) n.set(c.user_id, (n.get(c.user_id) || 0) + 1);

  const filtros = [
    [null, 'Todos'],
    ['alumni', 'Alumni'],
    ['alumno', 'Alumnos'],
  ];

  return (
    <>
      <Cabecera {...datosCabecera(ctx, 'admin')}>
        <div className="apc-titulo">
          <span className="apc-lab-osc">Administración</span>
          <h1>Candidatos</h1>
        </div>
        <div className="apc-pestanas">
          {filtros.map(([v, t]) => (
            <Link key={t} href={`${ctx.base}/admin/candidatos${v ? `?rol=${v}` : ''}`} className={`apc-pestana${rol === v ? ' activa' : ''}`}>
              {t}
            </Link>
          ))}
        </div>
      </Cabecera>
      <main className="apc-wrap" style={{ padding: '28px 32px 56px' }}>
        <p className="apc-light" style={{ fontSize: 13, paddingBottom: 16 }}>
          Alumni y alumnos con cuenta en AP Careers. Las cuentas se crean y se gestionan en Usuarios.
        </p>
        {!miembros?.length ? (
          <p className="apc-vacio">Todavía no hay alumni ni alumnos. Créalos en Usuarios.</p>
        ) : (
          <div className="apc-tabla-caja">
            <table className="apc-tabla" style={{ minWidth: 820 }}>
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Rol</th>
                  <th>Programa</th>
                  <th>CV</th>
                  <th>Candidaturas</th>
                </tr>
              </thead>
              <tbody>
                {miembros.map((m) => {
                  const x = u.get(m.user_id) || {};
                  const nombre = [x.first_name, x.last_name].filter(Boolean).join(' ') || x.email;
                  return (
                    <tr key={m.user_id}>
                      <td>
                        <Link href={`${ctx.base}/admin/candidatos/${m.user_id}`} style={{ fontWeight: 500 }}>{nombre}</Link>
                        <div className="apc-light" style={{ fontSize: 12 }}>{x.email}</div>
                      </td>
                      <td className="apc-light">{ROL_ETIQUETA[m.rol]}</td>
                      <td className="apc-light">{[m.programa, m.promocion].filter(Boolean).join(', ') || 'Sin indicar'}</td>
                      <td className="apc-light">{cv.has(m.user_id) ? 'Sí' : 'No'}</td>
                      <td className="apc-light">{n.get(m.user_id) || 0}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}
