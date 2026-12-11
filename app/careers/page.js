import { createAdminClient } from '@/lib/supabase/admin';
import { ofertasAbiertas } from '@/lib/careers/datos';
import { ROL_TIPO, TIPOS } from '@/lib/careers/config';
import { exigir, datosCabecera } from './_lib/servidor';
import Cabecera from './_components/Cabecera';
import Ofertas from './_components/Ofertas';

/** Portada del candidato: las ofertas de su tipo (propuesta A). */
export default async function PortadaCareers({ searchParams }) {
  const ctx = await exigir('candidato');
  const tipo = ROL_TIPO[ctx.rol];
  const admin = createAdminClient();
  const [ofertas, { data: mias }, { data: cp }] = await Promise.all([
    ofertasAbiertas(tipo),
    admin.from('careers_candidaturas').select('oferta_id').eq('user_id', ctx.user.id),
    admin.from('candidate_profiles').select('cv_url').eq('user_id', ctx.user.id).maybeSingle(),
  ]);

  return (
    <>
      <Cabecera {...datosCabecera(ctx, 'candidato')}>
        <div className="apc-titulo">
          <span className="apc-lab-osc">Bolsa de empleo y prácticas</span>
          <h1>Ofertas para la comunidad AP institute</h1>
        </div>
        <div className="apc-pestanas">
          <span className="apc-pestana activa">
            {TIPOS[tipo]} <span>{ofertas.length}</span>
          </span>
        </div>
      </Cabecera>
      <Ofertas
        ofertas={ofertas}
        inscritas={(mias || []).map((m) => m.oferta_id)}
        tieneCv={Boolean(cp?.cv_url)}
        userId={ctx.user.id}
        inicial={searchParams?.oferta || null}
        rol={ctx.rol}
      />
    </>
  );
}
