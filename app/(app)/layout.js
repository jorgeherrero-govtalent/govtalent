'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import Toast from '@/components/Toast';
import PantallaCarga from '@/components/PantallaCarga';
import OnboardingModal from '@/components/OnboardingModal';
import PublicHeader from '@/components/PublicHeader';
import Footer from '@/components/Footer';
import MenuUsuario from '@/components/MenuUsuario';
import MenuLateral from '@/components/MenuLateral';
import BuscadorGlobal from '@/components/BuscadorGlobal';
import Logo from '@/components/Logo';
import PageViewTracker from '@/components/PageViewTracker';
import useDirectorio from '@/lib/useDirectorio';

// Lo que pinta la tarjeta del plan del menú lateral a partir de api/plan:
// nombre del plan, créditos restantes (los del mes más los comprados) y,
// para el anillo, cuánto se ha gastado del total. En la cuenta gratuita,
// los contactos gratis que quedan.
function tarjetaDePlan(j) {
  const t = { plan: j.plan, nombre: j.nombre };
  if (j.creditos) {
    const total = (j.creditos.mensuales || 0) + (j.creditos.comprados || 0);
    t.creditos = { disponibles: j.creditos.disponibles || 0, total, renuevan: j.creditos.renuevan || null };
  }
  if (j.gratis) {
    t.gratis = { quedan: Math.max(0, j.gratis.contactosDe - j.gratis.contactosUsados), de: j.gratis.contactosDe };
  }
  return t;
}

export default function AppLayout({ children }) {
  const supabase = createClient();
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  // La pantalla de carga no puede quedarse puesta si la sesión no contesta.
  const [tarde, setTarde] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setTarde(true), 8000);
    return () => clearTimeout(t);
  }, []);
  const [misOrgs, setMisOrgs] = useState([]);
  const [tieneOfertas, setTieneOfertas] = useState(false);
  const [novedades, setNovedades] = useState(0);
  // La tarjeta del plan del menú lateral (tarjetaDePlan).
  const [alarmas, setAlarmas] = useState(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  // Cuándo se marcó todo como visto en /alarmas. Si el recuento de la
  // barra salió antes y llega después, traería el número viejo.
  const vistasEn = useRef(0);
  // El cajón del menú en el móvil.
  const [menuMovil, setMenuMovil] = useState(false);

  // Al navegar se cierra el cajón.
  useEffect(() => {
    setMenuMovil(false);
  }, [pathname]);

  // Con el cajón abierto: Escape lo cierra y la página de debajo no hace scroll.
  useEffect(() => {
    if (!menuMovil) return;
    const tecla = (e) => e.key === 'Escape' && setMenuMovil(false);
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', tecla);
    return () => {
      document.body.style.overflow = antes;
      window.removeEventListener('keydown', tecla);
    };
  }, [menuMovil]);

  // CARGA DEL MENÚ (11-11-2026). Esto se repetía entero en cada cambio de
  // página: once peticiones (quién eres, tu perfil, tus organizaciones, tus
  // ofertas, cuatro contadores y los créditos) que competían con las de la
  // propia página. Ahora el perfil y las organizaciones se guardan un
  // minuto y los contadores quince segundos; al salir de Configuración o
  // de la organización se vuelven a pedir, por si se han cambiado ahí.
  const identidad = useRef(null); // { en, userId, profile }
  const contadoEn = useRef(0);
  const rutaAnterior = useRef(pathname);

  useEffect(() => {
    let active = true;
    async function cargarIdentidad() {
      const { data } = await supabase.auth.getUser();
      if (!active) return null;
      if (!data.user) {
        setAuthChecked(true);
        return null;
      }
      const { data: profile } = await supabase
        .from('users')
        .select('*')
        .eq('id', data.user.id)
        .single();
      if (!active) return null;
      setUser(profile);
      setAuthChecked(true);
      setNeedsOnboarding(!!profile && !profile.onboarding_completed);

      // Todas, no solo una: el menú es un selector y con .limit(1) solo
      // aparecería la primera de quien pertenezca a varias.
      const { data: membresias } = await supabase
        .from('organization_members')
        .select('organization_id, organizations(id, slug, name, logo_url, plan, plan_status, trial_ends_at, is_founding_member)')
        .eq('user_id', data.user.id);
      if (active) {
        const orgs = (membresias || []).map((m) => m.organizations).filter(Boolean);
        setMisOrgs(orgs);

        // Si ya has publicado, el menú no te invita a publicar tu primera
        // oferta: sonaría a que nadie mira lo que haces.
        if (orgs.length) {
          const { count } = await supabase
            .from('jobs')
            .select('id', { count: 'exact', head: true })
            .in('organization_id', orgs.map((o) => o.id));
          if (active) setTieneOfertas((count || 0) > 0);
        }
      }
      identidad.current = { en: Date.now(), userId: data.user.id, profile };
      return { data, profile };
    }

    async function load() {
      const anterior = rutaAnterior.current || '';
      rutaAnterior.current = pathname;
      const vieneDeAjustes = /^\/(account|organizations)/.test(anterior);
      // Donde se crean alarmas o se marca lo visto: al salir, se recuenta.
      const vieneDeAlarmas = anterior === '/' || /^\/(alarmas|novedades|seguimiento)/.test(anterior);
      const vale = identidad.current && !vieneDeAjustes && Date.now() - identidad.current.en < 60000;
      let data;
      let profile;
      if (vale) {
        data = { user: { id: identidad.current.userId } };
        profile = identidad.current.profile;
      } else {
        const cargada = await cargarIdentidad();
        if (!cargada) return;
        ({ data, profile } = cargada);
      }

      if (!vieneDeAjustes && !vieneDeAlarmas && Date.now() - contadoEn.current < 15000) return;
      contadoEn.current = Date.now();

      // El contador de Alarmas: lo nuevo que han encontrado las alarmas y
      // lo que ha cambiado en lo que sigues, sumado. Es el único contador
      // de la aplicación: la campana desaparece porque repetía este mismo
      // número en otro sitio. Solo cuenta, no trae filas, para no cargar
      // la barra en cada navegación.
      const pedidoEn = Date.now();
      const [{ count: cambios }, { count: encontrados }] = await Promise.all([
        supabase.from('my_follow_events').select('event_id', { count: 'exact', head: true }).eq('es_nueva', true),
        supabase
          .from('sector_alert_matches')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', data.user.id)
          .eq('visto', false)
          .eq('descartado', false),
      ]);
      if (active && vistasEn.current < pedidoEn) setNovedades((cambios || 0) + (encontrados || 0));

      // La tarjeta del plan (maqueta D, 21-12-2026): el plan y los créditos
      // restantes, sin agentes. Sale de api/plan (lib/planCuenta.js).
      try {
        const r = await fetch('/api/plan', { cache: 'no-store' });
        const j = r.ok ? await r.json() : null;
        if (active && j) setAlarmas(tarjetaDePlan(j));
      } catch {}
    }
    load();
    return () => {
      active = false;
    };
  }, [pathname]);

  // Contactos y Listas avisan con este evento cuando cambia el saldo de
  // créditos de contacto, para que la tarjeta del plan se ponga al día.
  useEffect(() => {
    const poner = (e) => {
      if (!e?.detail) return;
      const disponibles = Number(e.detail.disponibles);
      if (!Number.isFinite(disponibles)) return;
      setAlarmas((prev) => (prev && prev.creditos ? { ...prev, creditos: { ...prev.creditos, disponibles } } : prev));
    };
    window.addEventListener('gt-creditos', poner);
    return () => window.removeEventListener('gt-creditos', poner);
  }, []);

  // La página de Alarmas avisa con este evento de lo que queda pendiente
  // (los cambios de lo que sigues aún sin «Visto»), para que el contador
  // se ajuste sin esperar a otra navegación.
  useEffect(() => {
    const poner = (e) => {
      vistasEn.current = Date.now();
      setNovedades(Math.max(0, Number(e?.detail?.pendientes) || 0));
    };
    window.addEventListener('gt-alarmas-vistas', poner);
    return () => window.removeEventListener('gt-alarmas-vistas', poner);
  }, []);

  // Quien no tiene el Directorio entra por él y no por AI Finder, que ahí
  // son tres búsquedas de prueba (Jorge, 19-12-2026). Solo al llegar: la
  // marca de la pestaña deja entrar después en AI Finder desde el menú.
  const tieneDirectorio = useDirectorio();
  const [conDirectorio, setConDirectorio] = useState(null);
  useEffect(() => {
    try {
      const antes = window.localStorage.getItem('gt.directorio');
      if (antes) setConDirectorio(antes === '1');
    } catch {}
  }, []);
  useEffect(() => {
    if (tieneDirectorio === null || !user) return;
    setConDirectorio(tieneDirectorio);
    let llegada = false;
    try {
      window.localStorage.setItem('gt.directorio', tieneDirectorio ? '1' : '0');
      llegada = !window.sessionStorage.getItem('gt.dentro');
      window.sessionStorage.setItem('gt.dentro', '1');
    } catch {}
    if (llegada && !tieneDirectorio && window.location.pathname === '/') router.replace('/directorio');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tieneDirectorio, user?.id]);

  async function signOut() {
    try {
      window.sessionStorage.removeItem('gt.dentro');
      window.localStorage.removeItem('gt.directorio');
    } catch {}
    await supabase.auth.signOut();
    router.push('/login');
  }

  function handleOnboardingComplete() {
    // Recarga completa para que toda la app (nav incluida) refleje
    // los nuevos datos de perfil sin tener que replicar el estado a mano.
    window.location.reload();
  }


  // Sin sesión (fichas públicas de organizaciones y ofertas): la cabecera
  // pública y el pie de siempre. Con sesión: el menú lateral, sin pie.
  if (authChecked && !user) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <PublicHeader />
        <main style={{ flex: 1 }}>{children}</main>
        <Footer />
        <Toast />
      </div>
    );
  }

  const enOrganizacion = pathname.includes('/organizations/admin') ? misOrgs[0]?.slug : null;

  return (
    <div className="gt-app">
      {!authChecked && !tarde && <PantallaCarga />}
      <MenuLateral
        user={user}
        organizaciones={misOrgs}
        enOrganizacion={enOrganizacion}
        tieneOfertas={tieneOfertas}
        conDirectorio={conDirectorio}
        novedades={novedades}
        alarmas={alarmas}
        onSignOut={signOut}
        movilAbierto={menuMovil}
        onCerrarMovil={() => setMenuMovil(false)}
      />
      {menuMovil && <div className="gt-lat-velo" onClick={() => setMenuMovil(false)} aria-hidden="true"></div>}

      <div className="gt-lienzo">
        {/* En móvil el menú lateral va en cajón: lo abre el botón de menú
            de esta barra. Arriba quedan también el logotipo, el buscador y
            el menú de usuario. La barra inferior de atajos se quitó el
            20-11-2026: todo está en el menú. */}
        <nav className="nav gt-movil-top">
          <div className="nav-inner" style={{ padding: '0 14px', gap: 2, overflow: 'visible' }}>
            <button
              type="button"
              className="gt-movil-menu"
              onClick={() => setMenuMovil(true)}
              aria-label="Abrir menú"
              aria-expanded={menuMovil}
              aria-controls="gt-menu-principal"
            >
              <i className="ti ti-menu-2" aria-hidden="true"></i>
            </button>
            <Link href="/" className="nav-logo" aria-label="GovTalent, ir al inicio">
              <Logo height={24} />
            </Link>
            <div className="nav-sp"></div>
            <BuscadorGlobal />
            <MenuUsuario
              user={user}
              organizaciones={misOrgs}
              enOrganizacion={enOrganizacion}
              tieneOfertas={tieneOfertas}
              onSignOut={signOut}
            />
          </div>
        </nav>

        <main style={{ flex: 1, minWidth: 0 }}>{children}</main>
      </div>

      <Toast />

      {/* Registro de páginas visitadas: solo con sesión iniciada. */}
      {user && <PageViewTracker />}

      {needsOnboarding && user && pathname !== '/organizations/new' && (
        <OnboardingModal userId={user.id} onComplete={handleOnboardingComplete} />
      )}
    </div>
  );
}
