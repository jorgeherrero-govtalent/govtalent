import { createAdminClient } from '@/lib/supabase/admin';
import { candidaturasDeOferta } from '@/lib/careers/candidaturas';
import { nombreDe } from '@/lib/careers/sesion';
import { exigir, datosCabecera } from '../_lib/servidor';
import Cabecera from '../_components/Cabecera';
import PortalEmpresa from '../_components/PortalEmpresa';

/**
 * Portal de la empresa: los candidatos que AP institute le comparte, con
 * una pestaña por oferta. El administrador entra también, para ver lo
 * mismo que verían las empresas.
 */
export default async function Empresa({ searchParams }) {
  const ctx = await exigir('empresa');
  const admin = createAdminClient();
  const esAdmin = ctx.rol === 'admin';

  let ofertasQ = admin
    .from('careers_ofertas')
    .select('id, titulo, estado, compartir_modo, puede_fase, puede_comentar, puede_cv, puede_matching, puede_contacto, tipo, area, ubicacion, modalidad, descripcion, requisitos, careers_empresas(nombre)')
    .neq('estado', 'cerrada')
    .eq('inscripcion', 'plataforma')
    .order('created_at', { ascending: false });
  if (!esAdmin) ofertasQ = ofertasQ.in('id', ctx.ofertasEmpresa.length ? ctx.ofertasEmpresa : ['00000000-0000-0000-0000-000000000000']);
  const { data: ofertas } = await ofertasQ;
  const lista = ofertas || [];

  if (!esAdmin && ctx.ofertasEmpresa.length) {
    await admin.from('careers_accesos_empresa').update({ ultimo_acceso: new Date().toISOString() }).eq('email', ctx.email);
  }

  const sel = lista.find((o) => o.id === searchParams?.oferta) || lista[0] || null;
  const [candidaturas, conteos] = await Promise.all([
    sel ? candidaturasDeOferta(sel, { soloVisibles: true }) : [],
    Promise.all(lista.map((o) => candidaturasDeOferta(o, { soloVisibles: true }).then((c) => [o.id, c.length]))),
  ]);
  let comentarios = [];
  if (candidaturas.length) {
    const { data } = await admin
      .from('careers_comentarios')
      .select('id, candidatura_id, autor_id, autor_tipo, texto, created_at')
      .in('candidatura_id', candidaturas.map((c) => c.id))
      .order('created_at');
    const ids = [...new Set((data || []).map((c) => c.autor_id).filter(Boolean))];
    const { data: us } = ids.length ? await admin.from('users').select('id, first_name, last_name, email').in('id', ids) : { data: [] };
    const nombres = new Map((us || []).map((u) => [u.id, nombreDe(u)]));
    comentarios = (data || []).map((c) => ({
      ...c,
      autor: c.autor_id === ctx.user.id ? 'Tú' : `${nombres.get(c.autor_id) || ''}${c.autor_tipo === 'admin' ? ' (AP institute)' : ''}`.trim(),
    }));
  }
  // Sin el permiso, la empresa no recibe la puntuación del matching.
  const visibles = candidaturas.map((c) => ({
    id: c.id,
    nombre: c.nombre,
    titular: c.titular,
    programa: c.programa,
    fase: c.fase,
    created_at: c.created_at,
    tieneCv: Boolean(c.cv_path),
    match_puntuacion: sel?.puede_matching || esAdmin ? c.match_puntuacion : null,
    match_motivo: sel?.puede_matching || esAdmin ? c.match_motivo : null,
  }));

  return (
    <>
      <Cabecera {...datosCabecera(ctx, esAdmin ? 'admin' : 'empresa')}>
        <div className="apc-titulo" style={{ paddingBottom: 36 }}>
          <span className="apc-lab-osc">Tus procesos con AP institute</span>
          <h1>Candidatos compartidos</h1>
          {esAdmin && (
            <span className="apc-light" style={{ fontSize: 13, color: 'var(--pale)' }}>
              Vista de empresa: así ven las empresas los candidatos que compartes.
            </span>
          )}
        </div>
      </Cabecera>
      <PortalEmpresa
        ofertas={lista.map((o) => ({ ...o, total: Object.fromEntries(conteos)[o.id] || 0 }))}
        seleccionada={sel}
        candidaturas={visibles}
        comentarios={comentarios}
      />
    </>
  );
}
