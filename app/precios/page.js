import PublicHeader from '@/components/PublicHeader';
import ContratarPlan from '@/components/ContratarPlan';
import { PLANES, COMPANY, USOS_CREDITOS, PACKS_PAGINA, correoAlta } from '@/lib/planes';
import { euros, miles } from '@/lib/precios';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://govtalent.app';

const DESCRIPCION =
  'Planes Basic, Professional y Company de GovTalent: directorio de asuntos públicos, AI Finder, agentes de monitorización y créditos. Suscripción anual, precios sin IVA.';

export const metadata = {
  title: 'Precios | GovTalent',
  description: DESCRIPCION,
  openGraph: {
    title: 'Precios | GovTalent',
    description: DESCRIPCION,
    url: `${SITE_URL}/precios`,
    siteName: 'GovTalent',
    locale: 'es_ES',
    type: 'website',
  },
};

function Beta() {
  return <span className="pp-beta">BETA</span>;
}

function Lista({ items }) {
  return (
    <ul className="pp-lista">
      {items.map((it) => (
        <li key={it.t}>
          <i className="ti ti-check" aria-hidden="true"></i>
          <span>
            {it.t}
            {it.beta && <Beta />}
          </span>
        </li>
      ))}
    </ul>
  );
}

function TarjetaPlan({ plan }) {
  return (
    <section className="pp-card" aria-labelledby={`plan-${plan.id}`}>
      <span className="pp-usuarios">
        <i className={`ti ${plan.icono}`} aria-hidden="true"></i>
        {plan.usuarios}
      </span>
      <h2 id={`plan-${plan.id}`} className="pp-nombre">
        {plan.nombre}
      </h2>
      <p className="pp-precio">
        <b>{euros(plan.precioAnual)}</b> al año
      </p>
      <p className={plan.id === 'professional' ? 'pp-nota morado' : 'pp-nota'}>{plan.nota}</p>
      <ContratarPlan plan={plan.id} nombre={plan.nombre} />
      {plan.antes && <p className="pp-antes">{plan.antes}</p>}
      <Lista items={plan.incluye} />
    </section>
  );
}

function Regla({ icono, children }) {
  return (
    <div className="pp-regla">
      <span className="pp-regla-ic">
        <i className={`ti ${icono}`} aria-hidden="true"></i>
      </span>
      <span>{children}</span>
    </div>
  );
}

export default function PricingPage() {
  return (
    <div className="pp-pagina">
      <PublicHeader maxWidth={1120} />

      <main className="pp-main">
        <div className="pp-cabecera">
          <h1>Planes de GovTalent</h1>
          <p>Precios anuales sin IVA. Suscripción anual con renovación automática.</p>
        </div>

        <div className="pp-planes">
          {PLANES.map((p) => (
            <TarjetaPlan key={p.id} plan={p} />
          ))}
        </div>

        <section className="pp-card pp-company" aria-labelledby="plan-company">
          <span className="pp-usuarios">
            <i className="ti ti-building" aria-hidden="true"></i>
            {COMPANY.subtitulo}
          </span>
          <h2 id="plan-company" className="pp-nombre">
            {COMPANY.nombre}
          </h2>
          <p className="pp-precio">
            <b>A medida</b>
          </p>
          <a className="pp-btn blanco" href={correoAlta(null)}>
            Hablar con nosotros
          </a>
          <p className="pp-antes">{COMPANY.antes}</p>
          <ul className="pp-company-lista">
            {COMPANY.incluye.map((it) => (
              <li key={it.t}>
                <span className="pp-company-check">
                  <i className="ti ti-check" aria-hidden="true"></i>
                </span>
                <span>
                  <b>{it.t}</b>
                  <span>{it.d}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="pp-creditos" aria-labelledby="creditos">
          <div className="pp-creditos-cab">
            <h2 id="creditos">Créditos</h2>
            <p>Se usan para buscar datos en otras fuentes fuera de GovTalent. Solo se gastan si encontramos el dato.</p>
          </div>

          <div className="pp-reglas">
            <Regla icono="ti-calendar">Cada mes recibes los créditos incluidos en tu plan.</Regla>
            <Regla icono="ti-infinity">Si compras un pack, esos créditos no caducan.</Regla>
            <Regla icono="ti-users">En Professional, todo el equipo usa los mismos créditos.</Regla>
          </div>

          <div className="pp-creditos-cols">
            <div className="pp-bloque">
              <h3>Qué gasta créditos</h3>
              <ul className="pp-usos">
                {USOS_CREDITOS.map((u) => (
                  <li key={u.t}>
                    <span>{u.t}</span>
                    <span className="pp-pill">{u.c} créditos</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pp-bloque">
              <h3>Packs de créditos</h3>
              <div className="pp-packs">
                {PACKS_PAGINA.map((p) => (
                  <div key={p.creditos} className="pp-pack">
                    <span className="pp-pack-ahorro">
                      {p.ahorro > 0 && <span>Ahorra {p.ahorro} %</span>}
                    </span>
                    <span className="pp-pack-n">{miles(p.creditos)}</span>
                    <span className="pp-pack-u">créditos</span>
                    <span className="pp-pack-p">{euros(p.precio)}</span>
                  </div>
                ))}
              </div>
              <p className="pp-pie">Precios sin IVA. Disponibles con cualquier plan de pago.</p>
            </div>
          </div>
        </section>

        <p className="pp-condiciones">
          Al contratar aceptas las <a href="/condiciones">condiciones de contratación</a> y la{' '}
          <a href="/privacidad">política de privacidad</a>.
        </p>
      </main>
    </div>
  );
}
