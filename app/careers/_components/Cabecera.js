'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useBase, iniciales } from '../_lib/cliente';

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
        <span className="apc-powered">
          Powered by
          <img src="/careers/govtalent-blanco.svg" alt="GovTalent" style={{ height: 12 }} />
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
    ['/admin/listas', 'Listas de acceso'],
  ],
  empresa: [['/empresa', 'Candidatos']],
};

const CHIP = { alumni: 'Alumni', alumno: 'Alumno', admin: 'Administrador', empresa: 'Portal de empresas' };

export default function Cabecera({ modo, chip, nombre, email, tambienEmpresa, children }) {
  const base = useBase();
  const ruta = usePathname() || '';
  const local = ruta.replace(/^\/careers/, '') || '/';
  const [abierto, setAbierto] = useState(false);
  const menu = MENUS[modo] || [];

  function activo(href) {
    if (href === '/' || href === '/admin' || href === '/empresa') return local === href;
    return local === href || local.startsWith(href + '/');
  }

  return (
    <header className="apc-tech">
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
          <div className="apc-menu">
            <button
              type="button"
              className="apc-avatar"
              aria-label="Menú de la cuenta"
              aria-expanded={abierto}
              onClick={() => setAbierto((v) => !v)}
            >
              {iniciales(nombre || email)}
            </button>
            {abierto && (
              <div className="apc-menu-lista" role="menu">
                <span style={{ padding: '8px 12px', fontSize: 12, fontWeight: 300, color: 'var(--text)' }}>{email}</span>
                {modo === 'candidato' && <Link href={`${base}/perfil`}>Mi perfil</Link>}
                {tambienEmpresa && modo !== 'empresa' && <Link href={`${base}/empresa`}>Portal de empresas</Link>}
                <a href={`${base}/salir`}>Cerrar sesión</a>
              </div>
            )}
          </div>
        </div>
        {children}
      </div>
    </header>
  );
}
