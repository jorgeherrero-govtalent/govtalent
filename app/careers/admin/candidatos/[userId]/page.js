import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase/admin';
import { perfilCompleto } from '@/lib/careers/datos';
import { FASE_ETIQUETA } from '@/lib/careers/config';
import { exigir, datosCabecera } from '../../../_lib/servidor';
import Cabecera from '../../../_components/Cabecera';
import PerfilFicha, { CabeceraPerfil } from '../../../_components/PerfilFicha';

/** Perfil de un miembro para el administrador, con sus candidaturas. */
export default async function AdminCandidato({ params }) {
  const ctx = await exigir('admin');
  const perfil = await perfilCompleto(params.userId);
  if (!perfil) notFound();
  const admin = createAdminClient();
  const { data: cands } = await admin
    .from('careers_candidaturas')
    .select('id, fase, created_at, careers_ofertas(titulo, careers_empresas(nombre))')
    .eq('user_id', params.userId)
    .order('created_at', { ascending: false });
  const u = perfil.usuario;

  const aside = (
    <>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span className="apc-lab" style={{ borderBottom: '1px solid var(--ink)', paddingBottom: 10 }}>Contacto</span>
        <div className="apc-kv"><span>Correo</span><a href={`mailto:${u.email}`} style={{ whiteSpace: 'nowrap' }}>{u.email}</a></div>
        <div className="apc-kv"><span>Teléfono</span><span>{u.phone || 'Sin indicar'}</span></div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span className="apc-lab" style={{ borderBottom: '1px solid var(--ink)', paddingBottom: 10 }}>Candidaturas</span>
        {!cands?.length && <p className="apc-light" style={{ fontSize: 13, padding: '12px 0' }}>Ninguna todavía.</p>}
        {(cands || []).map((c) => (
          <Link key={c.id} href={`${ctx.base}/candidatura/${c.id}`} className="apc-kv" style={{ color: 'inherit' }}>
            <span>{c.careers_ofertas?.titulo}</span>
            <span>{FASE_ETIQUETA[c.fase]}</span>
          </Link>
        ))}
      </div>
    </>
  );

  return (
    <>
      <Cabecera {...datosCabecera(ctx, 'admin')}>
        <CabeceraPerfil
          perfil={perfil}
          volver={<Link href={`${ctx.base}/admin/candidatos`} style={{ flexBasis: '100%', fontSize: 13, color: 'var(--pale)' }}>← Candidatos</Link>}
          acciones={
            perfil.candidato?.cv_url ? (
              <a href={`/api/careers/cv?usuario=${u.id}`} target="_blank" rel="noopener" className="apc-btn-blanco">Descargar CV</a>
            ) : null
          }
        />
      </Cabecera>
      <PerfilFicha perfil={perfil} aside={aside} />
    </>
  );
}
