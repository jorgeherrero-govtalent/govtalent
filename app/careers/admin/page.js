import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/admin';
import { TIPOS } from '@/lib/careers/config';
import { exigir, datosCabecera } from '../_lib/servidor';
import Cabecera from '../_components/Cabecera';

const ESTADOS = { borrador: 'Borrador', publicada: 'Publicada', cerrada: 'Cerrada' };

export default async function AdminOfertas() {
  const ctx = await exigir('admin');
  const admin = createAdminClient();
  const [{ data: ofertas }, { data: cand }] = await Promise.all([
    admin
      .from('careers_ofertas')
      .select('id, titulo, tipo, estado, cierra_el, inscripcion, clics_externos, created_at, careers_empresas(nombre)')
      .order('created_at', { ascending: false }),
    admin.from('careers_candidaturas').select('oferta_id'),
  ]);
  const cuenta = new Map();
  for (const c of cand || []) cuenta.set(c.oferta_id, (cuenta.get(c.oferta_id) || 0) + 1);
  const lista = ofertas || [];

  return (
    <>
      <Cabecera {...datosCabecera(ctx, 'admin')}>
        <div className="apc-titulo" style={{ paddingBottom: 36, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="apc-lab-osc">Administración</span>
            <h1>Ofertas</h1>
          </div>
          <Link href={`${ctx.base}/admin/ofertas/nueva`} className="apc-btn-blanco">Nueva oferta</Link>
        </div>
      </Cabecera>
      <main className="apc-wrap" style={{ padding: '32px 32px 56px' }}>
        {lista.length === 0 ? (
          <p className="apc-vacio">
            Todavía no hay ofertas. Antes de crear la primera, da de alta la empresa en <Link href={`${ctx.base}/admin/empresas`}>Empresas</Link> y
            sube los correos de alumni y alumnos en <Link href={`${ctx.base}/admin/listas`}>Listas de acceso</Link>.
          </p>
        ) : (
          <div className="apc-tabla-caja">
            <table className="apc-tabla" style={{ minWidth: 820 }}>
              <thead>
                <tr>
                  <th>Puesto</th>
                  <th>Empresa</th>
                  <th>Tipo</th>
                  <th>Estado</th>
                  <th>Candidaturas</th>
                  <th>Cierre</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <Link href={`${ctx.base}/admin/ofertas/${o.id}`} style={{ fontWeight: 500 }}>{o.titulo}</Link>
                    </td>
                    <td className="apc-light">{o.careers_empresas?.nombre}</td>
                    <td className="apc-light">{TIPOS[o.tipo]}</td>
                    <td className="apc-light">{ESTADOS[o.estado]}</td>
                    <td className="apc-light">
                      {o.inscripcion === 'externa' ? `${o.clics_externos} clics en la web` : cuenta.get(o.id) || 0}
                    </td>
                    <td className="apc-light">
                      {o.cierra_el ? new Date(o.cierra_el).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Sin fecha'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}
