'use client';

import { useEffect, useState } from 'react';
import { miles } from '@/lib/precios';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import BuscadorGlobal from '@/components/BuscadorGlobal';
import MenuUsuario from '@/components/MenuUsuario';
import AgenteAlarmasModal from '@/components/AgenteAlarmasModal';

/**
 * El menú lateral, calcado del de Enginy.
 *
 * Arriba, el contexto (tu organización o tú) con el menú de usuario y el
 * botón de plegar. Debajo, el buscador y la entrada principal destacada:
 * «AI Finder», que es la home con la caja para buscar personas. Después
 * Directorio, Base de datos y Listas, sin título, y el resto de módulos en
 * secciones con título. «Monitorización» lleva «AI Agent» y Regulatorio
 * (BETA), que no navega: abre la ventana para crear una alarma
 * (AgenteAlarmasModal). 18-11-2026: el directorio es el producto estrella.
 * Abajo, la tarjeta del plan con las alarmas en uso y la ayuda.
 *
 * En móvil (08-10-2026) es el mismo menú, en cajón: el botón de menú de
 * la barra superior lo abre por encima de la página (movilAbierto) y se
 * cierra al tocar un enlace, el fondo, la X o Escape. Así el móvil tiene
 * todas las entradas sin mantener una segunda lista. La barra inferior
 * de atajos (BarraMovil) se quitó el 20-11-2026.
 *
 * Plegado se recuerda en este navegador: es una comodidad de cada uno,
 * no un ajuste de la cuenta.
 */

const CLAVE_PLEGADO = 'govtalent.menu.plegado';

// Qué rutas encienden cada entrada. Las fichas hijas también, para que el
// menú no se apague al entrar en un expediente.
// Regulatorio se divide en Unión Europea y España (05-10-2026). Lo que no
// es de Bruselas (consultas, búsqueda, el propio /regulatorio) cuelga de
// España.
const enUnionEuropea = (p) =>
  p.startsWith('/regulatorio/union-europea') || p.startsWith('/initiatives') || p.startsWith('/procedures');
const enEspana = (p) =>
  (p.startsWith('/regulatorio') && !p.startsWith('/regulatorio/union-europea')) ||
  p.startsWith('/congreso') ||
  p.startsWith('/boe') ||
  p.startsWith('/parlamentos-autonomicos');

const PRINCIPALES = [{ href: '/', etiqueta: 'AI Finder', icono: 'ti-sparkles', activo: (p) => p === '/' }];

// Menú del 10-11-2026 (canvas «GovTalent: navegación con tres productos»,
// maqueta F): como mucho 15 entradas. Regulatorio es una sola entrada con
// pestañas España y Unión Europea; Directorio es una portada que lleva a
// Instituciones y Organizaciones; Contactos pasa a llamarse Buscador.
// Licitaciones iba al final, en «Contratación pública», marcada BETA
// (10-11-2026).
const enDirectorio = (p) =>
  p === '/directorio' ||
  p.startsWith('/directorio/') ||
  p.startsWith('/institutions') ||
  (p.startsWith('/instituciones') && !p.startsWith('/instituciones/directorio'));

const SECCIONES = [
  {
    // Sin título: va justo debajo de AI Finder.
    clave: 'directorio',
    items: [
      { href: '/directorio', etiqueta: 'Directorio', icono: 'ti-building-bank', activo: enDirectorio },
      {
        href: '/instituciones/directorio',
        etiqueta: 'Base de datos',
        icono: 'ti-database',
        activo: (p) => p.startsWith('/instituciones/directorio'),
      },
      // El Buscador no tiene entrada propia (11-11-2026): se abre desde
      // AI Finder y desde Base de datos, con el botón «Nueva búsqueda».
      { href: '/contactos/listas', etiqueta: 'Listas', icono: 'ti-list-details', activo: (p) => p.startsWith('/contactos/listas') },
    ],
  },
  {
    titulo: 'Monitorización',
    items: [
      // Abre la ventana de crear una alarma; encendida en /alarmas.
      { href: '/alarmas', etiqueta: 'AI Agent', icono: 'ti-sparkles', activo: (p) => p.startsWith('/alarmas'), beta: true, agente: true },
      {
        // Abre el Dashboard (20-11-2026); España y Unión Europea son pestañas.
        href: '/regulatorio',
        etiqueta: 'Actividad legislativa',
        icono: 'ti-timeline-event',
        activo: (p) => enEspana(p) || enUnionEuropea(p),
      },
      // La pantalla se llama Seguimiento (18-11-2026) y reúne las novedades
      // y lo que sigues; la ruta sigue siendo /novedades.
      { href: '/novedades', etiqueta: 'Seguimiento', icono: 'ti-inbox', activo: (p) => p.startsWith('/novedades') || p.startsWith('/seguimiento'), contador: true },
      // Licitaciones entra en Monitorización (18-11-2026); sigue en BETA.
      { href: '/licitaciones', etiqueta: 'Licitaciones', icono: 'ti-file-description', activo: (p) => p.startsWith('/licitaciones'), beta: true },
    ],
  },
  {
    titulo: 'Trabajo',
    items: [
      // Tareas (04-10-2026, sql/68): las sueltas y las acciones de Proyectos.
      { href: '/tareas', etiqueta: 'Tareas', icono: 'ti-checkbox', activo: (p) => p.startsWith('/tareas') },
      { href: '/projects', etiqueta: 'Proyectos', icono: 'ti-folder', activo: (p) => p.startsWith('/projects') },
    ],
  },
];

// Sin el Directorio se entra por él (19-12-2026): AI Finder, que ahí son
// tres búsquedas de prueba, baja detrás de la Base de datos.
const SECCIONES_GRATIS = SECCIONES.map((s) =>
  s.clave === 'directorio' ? { ...s, items: [s.items[0], s.items[1], PRINCIPALES[0], ...s.items.slice(2)] } : s
);

/** El anillo de la tarjeta del plan: créditos usados (o alarmas en Free) sobre el total. */
function Anillo({ usadas, limite, tam = 40 }) {
  const r = 16;
  const c = 2 * Math.PI * r;
  const parte = limite > 0 ? Math.min(1, usadas / limite) : 0;
  return (
    <svg width={tam} height={tam} viewBox="0 0 40 40" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx="20" cy="20" r={r} fill="none" stroke="#e6e4dc" strokeWidth="4" />
      {parte > 0 && (
        <circle
          cx="20"
          cy="20"
          r={r}
          fill="none"
          stroke="#6d5aef"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${c * parte} ${c}`}
          transform="rotate(-90 20 20)"
        />
      )}
    </svg>
  );
}

function Entrada({ item, pathname, plegado, novedades, onAgente }) {
  const on = item.activo(pathname);
  const n = item.contador ? novedades : 0;
  if (item.agente) {
    return (
      <button type="button" className={`gt-lat-it${on ? ' on' : ''}`} title={plegado ? item.etiqueta : undefined} onClick={onAgente}>
        <i className={`ti ${item.icono}`} aria-hidden="true"></i>
        <span className="gt-lat-txt">{item.etiqueta}</span>
        {item.beta && <span className="gt-lat-beta">BETA</span>}
      </button>
    );
  }
  return (
    <Link
      href={item.href}
      className={`gt-lat-it${on ? ' on' : ''}${item.morado ? ' morado' : ''}`}
      title={plegado ? item.etiqueta : undefined}
      aria-current={on ? 'page' : undefined}
      aria-label={n > 0 ? `${item.etiqueta}, ${n} sin ver` : undefined}
    >
      <i className={`ti ${item.icono}`} aria-hidden="true"></i>
      <span className="gt-lat-txt">{item.etiqueta}</span>
      {item.beta && <span className="gt-lat-beta">BETA</span>}
      {n > 0 && <span className="gt-lat-bd">{n > 99 ? '99+' : n}</span>}
    </Link>
  );
}

export default function MenuLateral({
  conDirectorio = null, // false: AI Finder va después de la Base de datos
  user,
  organizaciones = [],
  enOrganizacion = null,
  tieneOfertas = false,
  novedades = 0,
  alarmas = null, // { usadas, limite, esPro, creditos, creditosUsados, contacto? } o null mientras carga
  onSignOut,
  movilAbierto = false,
  onCerrarMovil,
}) {
  const pathname = usePathname() || '/';
  const [plegadoGuardado, setPlegado] = useState(false);
  // «AI Agent»: la ventana de crear una alarma. En móvil cierra el cajón.
  const [agente, setAgente] = useState(false);
  const abrirAgente = () => {
    onCerrarMovil?.();
    setAgente(true);
  };
  // En el cajón del móvil siempre desplegado: plegado no cabe el texto.
  const plegado = plegadoGuardado && !movilAbierto;

  useEffect(() => {
    try {
      setPlegado(window.localStorage.getItem(CLAVE_PLEGADO) === '1');
    } catch {}
  }, []);

  function alternar() {
    setPlegado((v) => {
      try {
        window.localStorage.setItem(CLAVE_PLEGADO, v ? '0' : '1');
      } catch {}
      return !v;
    });
  }

  const esPro = !!alarmas?.esPro;
  // Créditos de alarmas y de contacto, sumados; el desglose va debajo.
  const contacto = alarmas?.contacto || null;
  const creditosTotal = (alarmas?.creditos || 0) + (contacto?.total || 0);
  const usadosTotal = (alarmas?.creditosUsados || 0) + (contacto?.usados || 0);
  const disponibles = (total, usados) => Math.max(0, (total || 0) - (usados || 0));
  const disponiblesTotal = disponibles(creditosTotal, usadosTotal);

  return (
    <>
    <aside
      id="gt-menu-principal"
      className={`gt-lat${plegado ? ' plegado' : ''}${movilAbierto ? ' movil-abierto' : ''}`}
      aria-label="Menú principal"
      onClick={(e) => {
        // Un enlace del cajón cierra el cajón, también si es la página en
        // la que ya estás (ahí la ruta no cambia y no se cerraría solo).
        if (movilAbierto && e.target.closest('a')) onCerrarMovil?.();
      }}
    >
      <div className="gt-lat-ws">
        <MenuUsuario
          variante="lateral"
          compacto={plegado}
          user={user}
          organizaciones={organizaciones}
          enOrganizacion={enOrganizacion}
          tieneOfertas={tieneOfertas}
          onSignOut={onSignOut}
        />
        <button
          type="button"
          className="gt-lat-plegar"
          onClick={alternar}
          title={plegado ? 'Desplegar menú' : 'Plegar menú'}
          aria-label={plegado ? 'Desplegar menú' : 'Plegar menú'}
          aria-expanded={!plegado}
        >
          <i className={`ti ${plegado ? 'ti-layout-sidebar-left-expand' : 'ti-layout-sidebar'}`} aria-hidden="true"></i>
        </button>
        <button type="button" className="gt-lat-cerrar" onClick={() => onCerrarMovil?.()} aria-label="Cerrar menú">
          <i className="ti ti-x" aria-hidden="true"></i>
        </button>
      </div>

      {/* Fuera de la zona con scroll: el panel de resultados sale por la
          derecha del menú y un contenedor con overflow lo recortaría. */}
      <div className="gt-lat-busca">
        {plegado ? (
          <button
            type="button"
            className="gt-lat-it"
            title="Buscar"
            aria-label="Buscar"
            onClick={() => {
              alternar();
              setTimeout(() => window.dispatchEvent(new Event('gt-buscar')), 60);
            }}
          >
            <i className="ti ti-search" aria-hidden="true"></i>
          </button>
        ) : (
          <BuscadorGlobal variante="lateral" />
        )}
      </div>

      <nav className="gt-lat-scroll">
        {conDirectorio !== false && PRINCIPALES.map((it, i) => (
          <div key={it.href} className={i === 0 ? 'gt-lat-principal' : undefined}>
            <Entrada item={it} pathname={pathname} plegado={plegado} novedades={novedades} />
          </div>
        ))}
        {(conDirectorio === false ? SECCIONES_GRATIS : SECCIONES).map((s) => (
          <div key={s.titulo || s.clave} className="gt-lat-grupo" style={s.titulo || conDirectorio === false ? undefined : { marginTop: -6 }}>
            {s.titulo && <div className="gt-lat-sec">{s.titulo}</div>}
            {s.items.map((it) => (
              <Entrada key={it.href} item={it} pathname={pathname} plegado={plegado} novedades={novedades} onAgente={abrirAgente} />
            ))}
          </div>
        ))}
      </nav>

      <div className="gt-lat-pie">
        {/* «Conecta con» (19-11-2026): lleva a Configuración, Asistentes de IA.
            Con la barra plegada no se enseña. */}
        {!plegado && (
          <Link href="/account?tab=asistentes" className="gt-lat-conecta" aria-label="Conectar GovTalent con Claude o ChatGPT">
            <span>Conecta con</span>
            <span className="gt-lat-conecta-logos">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/asistentes/claude.png" alt="Claude" width={20} height={20} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/asistentes/chatgpt.png" alt="ChatGPT" width={20} height={20} />
            </span>
            <i className="ti ti-chevron-right" aria-hidden="true"></i>
          </Link>
        )}
        {alarmas &&
          (plegado ? (
            <Link
              href="/alarmas"
              className="gt-lat-anillo"
              title={
                esPro
                  ? `${miles(disponiblesTotal)} créditos disponibles`
                  : `${alarmas.usadas} de ${alarmas.limite} ${alarmas.limite === 1 ? 'alarma' : 'alarmas'}, Plan Free`
              }
            >
              {esPro ? (
                <Anillo usadas={usadosTotal} limite={creditosTotal} tam={34} />
              ) : (
                <Anillo usadas={alarmas.usadas} limite={alarmas.limite} tam={34} />
              )}
            </Link>
          ) : (
            <div className="gt-lat-plan">
              <div className="gt-lat-plan-t">
                {esPro ? (
                  <div>
                    <b>
                      {miles(disponiblesTotal)} créditos disponibles
                    </b>
                    {contacto ? (
                      <small>
                        Alarmas: {miles(disponibles(alarmas.creditos, alarmas.creditosUsados))}
                        <br />
                        Contactos: {miles(disponibles(contacto.total, contacto.usados))}
                      </small>
                    ) : (
                      <small>
                        {alarmas.usadas} {alarmas.usadas === 1 ? 'alarma activa' : 'alarmas activas'}
                      </small>
                    )}
                  </div>
                ) : (
                  <div>
                    <b>
                      {alarmas.usadas} de {alarmas.limite} {alarmas.limite === 1 ? 'alarma' : 'alarmas'}
                    </b>
                    <small>
                      Plan Free
                      {contacto && (
                        <>
                          <br />
                          Contactos: {miles(disponibles(contacto.total, contacto.usados))} créditos disponibles
                        </>
                      )}
                    </small>
                  </div>
                )}
                {esPro ? (
                  <Anillo usadas={usadosTotal} limite={creditosTotal} />
                ) : (
                  <Anillo usadas={alarmas.usadas} limite={alarmas.limite} />
                )}
              </div>
              {esPro ? (
                <Link href="/account" className="gt-lat-btn">
                  Ver plan
                </Link>
              ) : (
                <Link href="/precios" target="_blank" rel="noreferrer" className="gt-lat-btn">
                  Mejorar plan
                </Link>
              )}
            </div>
          ))}

        <a href="mailto:hola@govtalent.app" className="gt-lat-it gt-lat-ayuda" title={plegado ? 'Ayuda' : undefined}>
          <i className="ti ti-help-circle" aria-hidden="true"></i>
          <span className="gt-lat-txt">Ayuda</span>
        </a>
      </div>
    </aside>
    {agente && <AgenteAlarmasModal onClose={() => setAgente(false)} />}
    </>
  );
}
