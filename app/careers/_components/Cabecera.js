'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api, useBase, iniciales } from '../_lib/cliente';

/**
 * El lockup que pidió Jorge: AP institute | CAREERS, con «Powered by
 * GovTalent» debajo de CAREERS.
 */
export function Lockup({ alto = 44 }) {
  return (
    <span className="apc-lockup">
      <img src="/careers/ap-institute-blanco.png" alt="AP institute" style={{ height: alto }} />
      <span className="apc-sep" aria-hidden="true" style={{ height: Math.round(alto * 0.8) }} />
      <span className="apc-producto-col">
        <span className="apc-producto" style={{ fontSize: Math.round(alto * 0.36) }}>Careers</span>
        <span className="apc-powered" style={{ fontSize: Math.max(11, Math.round(alto * 0.25)) }}>
          Powered by
          <img src="/careers/govtalent-blanco.svg" alt="GovTalent" style={{ height: Math.max(12, Math.round(alto * 0.27)) }} />
        </span>
      </span>
    </span>
  );
}

const MENUS = {
  candidato: [
    ['/', 'Ofertas'],
    ['/candidaturas', 'Mis candidaturas'],
    ['/perfil', 'Mi perfil'],
  ],
  admin: [
    ['/admin', 'Ofertas'],
    ['/admin/candidatos', 'Candidatos'],
    ['/admin/empresas', 'Empresas'],
    ['/admin/usuarios', 'Usuarios'],
  ],
  empresa: [['/empresa', 'Candidatos']],
};

const CHIP = { alumni: 'Alumni', alumno: 'Alumno', admin: 'Administrador', empresa: 'Portal de empresas' };

const VISTA_TXT = { alumni: 'alumni', alumno: 'alumno', empresa: 'empresa' };

export default function Cabecera({ modo, chip, nombre, email, foto, tambienEmpresa, vista, adminReal, children }) {
  const base = useBase();
  const ruta = usePathname() || '';
  const local = ruta.replace(/^\/careers/, '') || '/';
  const menu = MENUS[modo] || [];

  function activo(href) {
    if (href === '/' || href === '/admin' || href === '/empresa') return local === href;
    return local === href || local.startsWith(href + '/');
  }

  return (
    <header className="apc-tech">
      {vista && <AvisoVista vista={vista} />}
      <div className="apc-wrap">
        <div className="apc-cab-fila">
          <Link href={`${base}/`} aria-label="Inicio de AP Careers" style={{ display: 'flex', flexGrow: 1, minWidth: 0 }}>
            <Lockup />
          </Link>
          {menu.length > 1 && (
            <nav className="apc-nav" aria-label="Principal">
              {menu.map(([href, txt]) => (
                <Link key={href} href={`${base}${href}`} className={activo(href) ? 'activo' : ''}>
                  {txt}
                </Link>
              ))}
            </nav>
          )}
          {chip && <span className="apc-chip">{CHIP[chip] || chip}</span>}
          <MenuCuenta modo={modo} nombre={nombre} email={email} foto={foto} tambienEmpresa={tambienEmpresa} vista={vista} adminReal={adminReal} />
        </div>
        {children}
      </div>
    </header>
  );
}

function useVerComo() {
  const base = useBase();
  return async function verComo(v) {
    try {
      await api('/vista', { method: 'POST', body: { vista: v } });
    } catch {
      return;
    }
    window.location.href = `${base}${v === 'empresa' ? '/empresa' : v ? '/' : '/admin'}`;
  };
}

/** Aviso blanco de «Estás viendo AP Careers como…» para el administrador. */
export function AvisoVista({ vista }) {
  const verComo = useVerComo();
  return (
    <div style={{ background: '#fff', color: 'var(--ink)', fontSize: 13, borderBottom: '2px solid var(--electric)' }}>
        <div className="apc-wrap" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between', padding: '10px 32px' }}>
          <span>
            Estás viendo AP Careers como <strong style={{ fontWeight: 500 }}>{VISTA_TXT[vista]}</strong>. Lo que hagas aquí se guarda con tu cuenta.
          </span>
          <span style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            {['alumni', 'alumno', 'empresa'].filter((v) => v !== vista).map((v) => (
              <button key={v} type="button" className="apc-enlace" onClick={() => verComo(v)}>Ver como {VISTA_TXT[v]}</button>
            ))}
            <button type="button" className="apc-enlace" onClick={() => verComo(null)}>Volver a administrador</button>
          </span>
        </div>
      </div>
  );
}

/** Avatar con el menú de la cuenta. arriba: el menú se abre hacia arriba. */
export function MenuCuenta({ modo, nombre, email, foto, tambienEmpresa, vista, adminReal, arriba = false, children }) {
  const base = useBase();
  const verComo = useVerComo();
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="apc-menu">
      {children ? (
        <button type="button" className="apc-cuenta-fila" aria-label="Menú de la cuenta" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)}>
          <span className="apc-avatar" aria-hidden="true">{foto ? <img src={foto} alt="" /> : iniciales(nombre || email)}</span>
          {children}
        </button>
      ) : (
        <button
          type="button"
          className="apc-avatar"
          aria-label="Menú de la cuenta"
          aria-expanded={abierto}
          onClick={() => setAbierto((v) => !v)}
        >
          {foto ? <img src={foto} alt="" /> : iniciales(nombre || email)}
        </button>
      )}
      {abierto && (
        <div className={`apc-menu-lista${arriba ? ' arriba' : ''}`} role="menu">
          <span style={{ padding: '8px 12px', fontSize: 12, fontWeight: 300, color: 'var(--text)' }}>{email}</span>
          {modo === 'candidato' && <Link href={`${base}/perfil`}>Mi perfil</Link>}
          {!vista && <Link href={`${base}/nueva-contrasena`}>Cambiar contraseña</Link>}
          {tambienEmpresa && modo !== 'empresa' && <Link href={`${base}/empresa`}>Portal de empresas</Link>}
          {adminReal && !vista && (
            <>
              <button type="button" onClick={() => verComo('alumni')}>Ver como alumni</button>
              <button type="button" onClick={() => verComo('alumno')}>Ver como alumno</button>
              <button type="button" onClick={() => verComo('empresa')}>Ver como empresa</button>
            </>
          )}
          {vista && <button type="button" onClick={() => verComo(null)}>Volver a administrador</button>}
          <a href={`${base}/salir`}>Cerrar sesión</a>
        </div>
      )}
    </div>
  );
}
