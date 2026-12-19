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
import { creditosIncluidos, CREDITOS_POR_ALARMA } from '@/lib/precios';
import MenuLateral from '@/components/MenuLateral';
import BuscadorGlobal from '@/components/BuscadorGlobal';
import Logo from '@/components/Logo';
import { limitesDe } from '@/lib/alarmas';
import PageViewTracker from '@/components/PageViewTracker';
import useDirectorio from '@/lib/useDirectorio';

// Saldo de /api/creditos → lo que pinta la tarjeta del plan: usados sobre
// el total (los del mes más los comprados que quedan).
function contactoDeSaldo(s) {
  const total = (Number(s.mensuales) || 0) + (Number(s.comprados) || 0);
  return { usados: Number(s.mensuales_usados) || 0, total };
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
  // La tarjeta del plan del menú lateral: alarmas activas sobre el límite.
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
      const [{ count: cambios }, { count: encontrados }, { data: nivel }, { count: activas }] = await Promise.all([
        supabase.from('my_follow_events').select('event_id', { count: 'exact', head: true }).eq('es_nueva', true),
        supabase
          .from('sector_alert_matches')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', data.user.id)
          .eq('visto', false)
          .eq('descartado', false),
        supabase.rpc('nivel_avisos'),
        supabase
          .from('sector_alerts')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', data.user.id)
          .eq('activa', true),
      ]);
      if (active && vistasEn.current < pedidoEn) setNovedades((cambios || 0) + (encontrados || 0));
      if (active) {
        const esPro = nivel === 'pro';
        const usuarios = Number(profile?.plan_usuarios) || 1;
        const creditos = creditosIncluidos(usuarios);
        setAlarmas({
          usadas: activas || 0,
          limite: limitesDe(nivel, esPro ? usuarios : null).alarmas,
          esPro,
          creditos,
          // Lo que reservan las alarmas activas este mes. El resto de la IA
          // aún no descuenta créditos.
          creditosUsados: (activas || 0) * CREDITOS_POR_ALARMA,
        });
      }

      // Los créditos de contacto (Directorio) se suman en la misma tarjeta,
      // con el desglose debajo: son dos bolsas distintas.
      try {
        const r = await fetch('/api/creditos', { cache: 'no-store' });
        const j = r.ok ? await r.json() : null;
        if (active && j?.directorio && j.saldo) {
          const contacto = contactoDeSaldo(j.saldo);
          setAlarmas((prev) => (prev ? { ...prev, contacto } : prev));
        }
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
      const contacto = contactoDeSaldo(e.detail);
      setAlarmas((prev) => (prev ? { ...prev, contacto } : prev));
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
