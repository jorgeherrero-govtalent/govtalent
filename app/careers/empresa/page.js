import { createAdminClient } from '@/lib/supabase/admin';
import { candidaturasDeOferta } from '@/lib/careers/candidaturas';
import { nombreDe } from '@/lib/careers/sesion';
import { exigir, datosCabecera } from '../_lib/servidor';
import PortalEmpresa from '../_components/PortalEmpresa';
import { ofertasPortal, nombreEmpresa } from './_lib/datos';

/**
 * Portal de la empresa: los candidatos de cada oferta abierta (los que AP
 * comparte, o todos si la oferta es de la propia empresa). El administrador entra también, para ver lo
 * mismo que verían las empresas.
 */
export default async function Empresa({ searchParams }) {
  const ctx = await exigir('empresa');
  const admin = createAdminClient();
  const esAdmin = ctx.rol === 'admin';

  const [lista, empresa] = await Promise.all([ofertasPortal(ctx), nombreEmpresa(ctx)]);
  const sel = lista.find((o) => o.id === searchParams?.oferta) || lista[0] || null;
  const candidaturas = sel ? await candidaturasDeOferta(sel, { soloVisibles: true }) : [];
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
    avatar_url: c.avatar_url,
    email: sel?.puede_contacto || esAdmin ? c.email : null,
    match_puntuacion: sel?.puede_matching || esAdmin ? c.match_puntuacion : null,
    match_motivo: sel?.puede_matching || esAdmin ? c.match_motivo : null,
  }));

  return (
    <PortalEmpresa
      cuenta={datosCabecera(ctx, esAdmin ? 'admin' : 'empresa')}
      empresa={empresa}
      esAdmin={esAdmin}
      ofertas={lista}
      seleccionada={sel}
      candidaturas={visibles}
      comentarios={comentarios}
    />
  );
}
