import { createAdminClient } from '@/lib/supabase/admin';
import { MODALIDADES } from '@/lib/careers/config';
import { exigir, datosCabecera } from '../_lib/servidor';
import Cabecera from '../_components/Cabecera';

// El candidato ve en qué punto está su candidatura, pero no la
// puntuación del matching ni las notas.
const ESTADO_CANDIDATO = {
  enviada: 'Enviada',
  en_revision: 'En revisión',
  entrevista: 'Entrevista',
  oferta: 'Oferta',
  descartada: 'No seleccionada',
};

function fechaCorta(d) {
  return new Date(d).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default async function MisCandidaturas() {
  const ctx = await exigir('candidato');
  const admin = createAdminClient();
  const { data } = await admin
    .from('careers_candidaturas')
    .select('id, fase, created_at, careers_ofertas(titulo, ubicacion, modalidad, estado, careers_empresas(nombre))')
    .eq('user_id', ctx.user.id)
    .order('created_at', { ascending: false });
  const lista = data || [];

  return (
    <>
      <Cabecera {...datosCabecera(ctx, 'candidato')}>
        <div className="apc-titulo" style={{ paddingBottom: 36 }}>
          <span className="apc-lab-osc">Tus procesos</span>
          <h1>Mis candidaturas</h1>
        </div>
      </Cabecera>
      <main className="apc-wrap" style={{ padding: '32px 32px 56px' }}>
        {lista.length === 0 ? (
          <p className="apc-vacio">
            Todavía no te has inscrito en ninguna oferta. <a href={`${ctx.base}/`}>Ver ofertas</a>
          </p>
        ) : (
          <div className="apc-tabla-caja">
            <table className="apc-tabla" style={{ minWidth: 640 }}>
              <thead>
                <tr>
                  <th>Puesto</th>
                  <th>Organización</th>
                  <th>Ubicación</th>
                  <th>Inscripción</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((c) => {
                  const o = c.careers_ofertas || {};
                  return (
                    <tr key={c.id}>
                      <td className="apc-ink" style={{ fontWeight: 500 }}>{o.titulo}</td>
                      <td className="apc-light">{o.careers_empresas?.nombre}</td>
                      <td className="apc-light">{[o.ubicacion, MODALIDADES[o.modalidad]].filter(Boolean).join(', ')}</td>
                      <td className="apc-light">{fechaCorta(c.created_at)}</td>
                      <td>
                        <span style={{ fontSize: 12, color: '#fff', background: c.fase === 'descartada' ? 'var(--soft)' : 'var(--blue)', padding: '4px 10px', borderRadius: 4 }}>
                          {o.estado === 'cerrada' && c.fase !== 'oferta' && c.fase !== 'descartada' ? 'Oferta cerrada' : ESTADO_CANDIDATO[c.fase]}
                        </span>
                      </td>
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
