'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useBase } from '../_lib/cliente';
import { Lockup, AvisoVista, MenuCuenta } from './Cabecera';

const LUPA = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
);

function sinTildes(t) {
  return (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Marco del portal de empresas: menú lateral (secciones, ofertas abiertas
 * con filtro por tipo y buscador, cuenta) y barra superior. ofertas: las
 * del menú lateral, con su total de candidatos.
 */
export default function EmpresaShell({ cuenta, empresa, esAdmin, ofertas, ofertaId, seccion, totalCandidatos, onMatching, barra, children }) {
  const base = useBase();
  const [tipo, setTipo] = useState('todas');
  const [q, setQ] = useState('');
  const hayDosTipos = ofertas.some((o) => o.tipo === 'empleo') && ofertas.some((o) => o.tipo === 'practicas');
  const visibles = useMemo(() => {
    const t = sinTildes(q.trim());
    return ofertas.filter((o) => (tipo === 'todas' || o.tipo === tipo) && (!t || sinTildes(o.titulo).includes(t)));
  }, [ofertas, tipo, q]);

  return (
    <div className="apc-app">
      {cuenta.vista && <AvisoVista vista={cuenta.vista} />}
      <div className="apc-app-cuerpo">
        <aside className="apc-lateral apc-tech">
          <Link href={`${base}/empresa`} aria-label="Inicio del portal de empresas">
            <Lockup alto={24} />
          </Link>
          <nav className="apc-lat-nav" aria-label="Portal de empresas">
            <Link href={`${base}/empresa`} className={seccion === 'candidatos' ? 'activo' : ''} aria-current={seccion === 'candidatos' ? 'page' : undefined}>
              Candidatos {totalCandidatos != null && <em>{totalCandidatos}</em>}
            </Link>
            <Link href={`${base}/empresa/ofertas`} className={seccion === 'ofertas' ? 'activo' : ''} aria-current={seccion === 'ofertas' ? 'page' : undefined}>
              Mis ofertas
            </Link>
            {onMatching && <button type="button" onClick={onMatching}>Matching con IA</button>}
            {esAdmin && <Link href={`${base}/admin`}>Volver al panel de AP</Link>}
          </nav>

          <div className="apc-lat-ofertas">
            <span className="apc-lat-lab">Ofertas abiertas</span>
            {hayDosTipos && (
              <div className="apc-lat-tipos" role="group" aria-label="Filtrar ofertas por tipo">
                {[
                  ['todas', 'Todas'],
                  ['empleo', 'Empleo'],
                  ['practicas', 'Prácticas'],
                ].map(([v, t]) => (
                  <button key={v} type="button" className={tipo === v ? 'activo' : ''} aria-pressed={tipo === v} onClick={() => setTipo(v)}>
                    {t}
                  </button>
                ))}
              </div>
            )}
            {ofertas.length > 6 && (
              <label className="apc-lat-buscar">
                {LUPA}
                <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar oferta" aria-label="Buscar oferta" />
              </label>
            )}
            {ofertas.length === 0 && <span className="apc-lat-vacio">Sin ofertas abiertas</span>}
            {ofertas.length > 0 && visibles.length === 0 && <span className="apc-lat-vacio">Ninguna oferta coincide</span>}
            {visibles.map((o) => (
              <Link key={o.id} href={`${base}/empresa?oferta=${o.id}`} className={o.id === ofertaId && seccion === 'candidatos' ? 'activa' : ''}>
                <span>{o.titulo}</span>
                <small>
                  <span>{o.tipo === 'practicas' ? 'Prácticas' : 'Empleo'}</span>
                  <span>
                    {o.total} {o.total === 1 ? 'candidato' : 'candidatos'}
                  </span>
                  {o.estado === 'borrador' && <span>Borrador</span>}
                </small>
              </Link>
            ))}
          </div>
          <span style={{ flexGrow: 1 }} />
          <MenuCuenta {...cuenta} arriba>
            <span className="apc-cuenta-txt">
              <span>{empresa || (esAdmin || cuenta.adminReal ? 'AP institute' : cuenta.nombre || 'Mi empresa')}</span>
              <small>{cuenta.email}</small>
            </span>
          </MenuCuenta>
        </aside>

        <div className="apc-app-main">
          {barra && <div className="apc-app-barra">{barra}</div>}
          <main className="apc-app-contenido">{children}</main>
        </div>
      </div>
    </div>
  );
}
