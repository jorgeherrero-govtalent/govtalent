'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import CampoBusqueda from '@/components/CampoBusqueda';
import FiltroBarra from '@/components/contactos/FiltroBarra';
import FotoPersona from '@/components/FotoPersona';
import LogoOrg from '@/components/LogoOrg';
import ConCopia from '@/components/ConCopia';
import UpgradeModal from '@/components/UpgradeModal';
import { ORDEN_NIVELES } from '@/lib/directorioBloques';
import { SECCIONES, NIVELES_SECCION } from '@/lib/directorioSecciones';
import { PRUEBA_BUSQUEDAS } from '@/lib/pruebaAIFinder';

/**
 * La Base de datos para quien no tiene el Directorio (maqueta B, elegida por
 * Jorge el 19-12-2026). La misma tabla, con las primeras personas de cada
 * filtro y, de entrada, una muestra de perfiles; al lado, la ficha de la elegida, con
 * su contacto cerrado. Tres se pueden abrir gratis.
 *
 * Con ?q= enseña una búsqueda de AI Finder: las de prueba, tres en total.
 * Qué se puede ver lo deciden /api/contactos/libre y /api/contactos/prueba.
 */

const miles = (n) => Number(n || 0).toLocaleString('es-ES');
const limpio = (v) => String(v || '').split(/[;,]/)[0].replace(/mailto:/gi, '').trim() || null;
// «Robles Fernández, Margarita» → «Margarita Robles Fernández»; «Alicia HOMS
// GINEL» → «Alicia Homs Ginel».
const alDerecho = (n) => {
  const p = String(n || 'Sin nombre').split(',');
  const t = p.length === 2 && p[1].trim() ? `${p[1].trim()} ${p[0].trim()}` : p.join(',');
  // El Parlamento Europeo escribe los apellidos en mayúsculas.
  return t.replace(/\p{Lu}{3,}/gu, (x) => x[0] + x.slice(1).toLowerCase());
};
const VACIO = new Set();
// Se entra por «Todo»: dos personas de cada sección.
const RESTO = { bloque: 'todas', niveles: VACIO, instituciones: VACIO, areas: VACIO, q: '' };

function iniciales(nombre) {
  const p = String(nombre || '').trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] || '?') + (p[1]?.[0] || '')).toUpperCase();
}

function Cara({ p, lado }) {
  if (!p.foto && p.logo) return <LogoOrg nombre={p.institucion} logo={p.logo} tam={lado} />;
  return (
    <FotoPersona key={p.foto || p.id} url={p.foto} lado={lado}>
      <span className="gt-tp-ini" style={{ width: lado, height: lado, fontSize: Math.round(lado * 0.37) }} aria-hidden="true">{iniciales(p.nombre)}</span>
    </FotoPersona>
  );
}

function Correo({ email }) {
  return (
    <ConCopia email={email}>
      <a href={`mailto:${email}`} className="gt-correo">{email}</a>
    </ConCopia>
  );
}

function Ficha({ p, abierto, quedan, abriendo, error, onAbrir, onPlanes, onInstitucion, onCerrar }) {
  const hay = p.tiene.propio || p.tiene.general || p.tiene.telefono;
  const datos = [
    ['propio', 'ti-mail', 'Su correo', limpio(abierto?.email), true],
    ['general', 'ti-mail', 'Correo general', limpio(abierto?.general), true],
    ['telefono', 'ti-phone', 'Teléfono', String(abierto?.telefono || '').split(';')[0].trim() || null, false],
  ].filter(([k, , , v]) => (abierto ? v : p.tiene[k]));
  return (
    <aside className="gt-bl-ficha" aria-label={`Ficha de ${p.nombre}`}>
      <button type="button" className="gt-bl-x" onClick={onCerrar} aria-label="Cerrar la ficha">
        <i className="ti ti-x" aria-hidden="true"></i>
      </button>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, paddingRight: 30 }}>
        <Cara p={p} lado={56} />
        <div style={{ minWidth: 0 }}>
          <h2>{p.nombre}</h2>
          <span style={{ fontSize: 13, color: '#57534e' }}>{p.cargo}</span>
        </div>
      </div>
      <div style={{ fontSize: 13, lineHeight: 1.5, color: '#4a4843' }}>
        {p.institucion}
        {p.unidad && p.unidad !== p.institucion ? <><br />{p.unidad}</> : null}
      </div>
      <div className="gt-bl-datos">
        {datos.map(([k, icono, etiqueta, valor, esCorreo]) => (
          <div key={k}>
            <i className={`ti ${icono}`} aria-hidden="true"></i>
            {abierto ? (
              <span style={{ minWidth: 0 }}>
                <small>{etiqueta}</small>
                {esCorreo ? <Correo email={valor} /> : valor}
              </span>
            ) : (
              <>
                <span>{etiqueta}</span>
                <i className="ti ti-lock" style={{ marginLeft: 'auto' }} aria-label="Cerrado"></i>
              </>
            )}
          </div>
        ))}
        {!datos.length ? <span style={{ fontSize: 13, color: '#57534e' }}>No tiene correo ni teléfono publicados.</span> : null}
      </div>
      {!abierto && hay ? (
        quedan > 0 ? (
          <>
            <button type="button" className="btn-ai" onClick={onAbrir} disabled={abriendo} style={{ padding: 12 }}>
              {abriendo ? 'Abriendo' : 'Ver su contacto gratis'}
            </button>
            <span className="gt-bl-nota">{quedan === 1 ? 'Te queda 1 contacto gratis' : `Te quedan ${quedan} contactos gratis`}</span>
          </>
        ) : (
          <>
            <button type="button" className="btn-ai" onClick={onPlanes} style={{ padding: 12 }}>Ver planes</button>
            <span className="gt-bl-nota">Has usado tus contactos gratis</span>
          </>
        )
      ) : null}
      {error ? <span className="gt-bl-nota" role="alert">{error}</span> : null}
      {p.institucion ? (
        <button type="button" className="gt-vertodo" style={{ fontSize: 13, alignSelf: 'flex-start', textAlign: 'left' }} onClick={onInstitucion}>
          Ver más personas de esta institución
        </button>
      ) : null}
    </aside>
  );
}

export default function BaseLibre({ qInicial = '' }) {
  const [opciones, setOpciones] = useState(null); // { bloques, instituciones, areas }
  const [abiertos, setAbiertos] = useState({});
  const [quedan, setQuedan] = useState(0);
  const [busquedas, setBusquedas] = useState(null); // las de AI Finder que quedan
  const [f, setF] = useState(RESTO);
  const [texto, setTexto] = useState('');
  const [consulta, setConsulta] = useState(qInicial.trim().length >= 3 ? qInicial.trim() : ''); // AI Finder
  const [r, setR] = useState(null); // { total, filas }
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [agotadas, setAgotadas] = useState(false);
  const [elegida, setElegida] = useState(null); // id
  const [abriendo, setAbriendo] = useState(false);
  const [errorFicha, setErrorFicha] = useState('');
  const [venta, setVenta] = useState(false);
  const turno = useRef(0);

  useEffect(() => {
    let vivo = true;
    fetch('/api/contactos/libre', { cache: 'no-store' })
      .then((x) => (x.ok ? x.json() : null))
      .then((j) => {
        if (!vivo || !j) return;
        setOpciones(j);
        setAbiertos(j.abiertos || {});
        setQuedan(j.quedan);
      })
      .catch(() => {});
    fetch('/api/contactos/prueba', { cache: 'no-store' })
      .then((x) => (x.ok ? x.json() : null))
      .then((j) => vivo && j && setBusquedas((prev) => prev ?? j.quedan))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);

  // Una sola petición cuando se para de escribir.
  useEffect(() => {
    const t = setTimeout(() => setF((p) => (p.q === texto.trim() ? p : { ...p, q: texto.trim() })), 350);
    return () => clearTimeout(t);
  }, [texto]);

  const pedir = useCallback(async () => {
    const n = ++turno.current;
    setCargando(true);
    setError('');
    setAgotadas(false);
    try {
      const res = await fetch(consulta ? '/api/contactos/prueba' : '/api/contactos/libre', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          consulta ? { q: consulta } : { filtros: { ...f, niveles: [...f.niveles], instituciones: [...f.instituciones], areas: [...f.areas] } }
        ),
      });
      const j = await res.json().catch(() => ({}));
      if (n !== turno.current) return;
      if (res.status === 402) {
        setBusquedas(0);
        setAgotadas(true);
        setR({ total: 0, filas: [] });
      } else if (!res.ok) throw new Error(j.error || 'No se pudo cargar la Base de datos');
      else {
        j.filas = (j.filas || []).map((x) => ({ ...x, nombre: alDerecho(x.nombre) }));
        setR(j);
        if (consulta) setBusquedas(j.quedan);
        // En pantallas anchas la ficha de la primera sale ya abierta.
        setElegida(window.matchMedia('(min-width: 1200px)').matches ? (j.filas.find((x) => x.tiene.propio) || j.filas.find((x) => x.tiene.general) || j.filas[0])?.id || null : null);
        setErrorFicha('');
      }
    } catch (e) {
      if (n !== turno.current) return;
      setError(e.message || 'No se pudo cargar la Base de datos');
      setR({ total: 0, filas: [] });
    }
    setCargando(false);
  }, [consulta, f]);

  useEffect(() => {
    pedir();
  }, [pedir]);

  const salirDeBusqueda = () => {
    setConsulta('');
    try {
      window.history.replaceState(null, '', window.location.pathname);
    } catch {}
  };

  async function abrir(id) {
    if (abriendo) return;
    setAbriendo(true);
    setErrorFicha('');
    try {
      const res = await fetch('/api/contactos/libre', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ abrir: id }) });
      const j = await res.json().catch(() => ({}));
      if (typeof j.quedan === 'number') setQuedan(j.quedan);
      if (!res.ok) throw new Error(j.error || 'No se pudo abrir el contacto');
      setAbiertos((prev) => ({ ...prev, [id]: j.contacto }));
    } catch (e) {
      setErrorFicha(e.message || 'No se pudo abrir el contacto');
    }
    setAbriendo(false);
  }

  const b = SECCIONES.find((x) => x.value === f.bloque);
  const niveles = useMemo(() => (NIVELES_SECCION[f.bloque] || []).map((v) => ({ value: v, label: v })), [f.bloque]);
  const instituciones = useMemo(() => {
    const puesto = new Map();
    for (const x of opciones?.instituciones || []) {
      if (f.bloque !== 'todas' && x.b !== f.bloque) continue;
      if (f.niveles.size && !f.niveles.has(x.l)) continue;
      const i = ORDEN_NIVELES.indexOf(x.l);
      if (i < (puesto.get(x.v) ?? 99)) puesto.set(x.v, i);
    }
    return [...puesto.entries()].sort((a, c) => a[1] - c[1] || a[0].localeCompare(c[0], 'es')).map(([v]) => ({ value: v, label: v }));
  }, [opciones, f.bloque, f.niveles]);
  const areas = useMemo(
    () => [...new Set((opciones?.areas || []).filter((x) => f.bloque === 'todas' || x.b === f.bloque).map((x) => x.v))].sort((a, c) => a.localeCompare(c, 'es')).map((v) => ({ value: v, label: v })),
    [opciones, f.bloque]
  );

  const filas = r?.filas || [];
  const ficha = filas.find((x) => x.id === elegida) || null;
  // El cierre dice siempre el tamaño del directorio entero, no lo que falta
  // del filtro (Jorge, 19-12-2026).
  const total = opciones?.bloques.todas || 0;
  const entidad = b.entidad || 'Institución';

  return (
    <div style={{ padding: '24px 28px 40px', maxWidth: 1320, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <h1 style={{ fontSize: 19, fontWeight: 700, margin: 0 }}>Base de datos</h1>
        <Link href="/" className="btn-ai" style={{ textDecoration: 'none' }}>
          <i className="ti ti-sparkles" aria-hidden="true"></i> AI Finder
          {busquedas ? <span style={{ fontWeight: 400 }}>{busquedas === 1 ? '1 búsqueda gratis' : `${busquedas} búsquedas gratis`}</span> : null}
        </Link>
      </div>

      {consulta ? (
        <div className="gt-bl-consulta">
          <i className="ti ti-sparkles" aria-hidden="true"></i>
          <span>{consulta}</span>
          <button type="button" className="gt-vertodo" onClick={salirDeBusqueda}>Ver toda la Base de datos</button>
        </div>
      ) : (
        <>
          <div role="tablist" aria-label="Bloque" className="gt-bl-tabs">
            {SECCIONES.map((x) => (
              <button key={x.value} type="button" role="tab" aria-selected={x.value === f.bloque} className={x.value === f.bloque ? 'on' : undefined} onClick={() => setF((p) => ({ ...RESTO, q: p.q, bloque: x.value }))}>
                {x.label}
                {opciones ? <span>{miles(opciones.bloques[x.value])}</span> : null}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <CampoBusqueda
              estilo={{ minWidth: 250, flex: 1, maxWidth: 340 }}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onLimpiar={() => setTexto('')}
              placeholder="Buscar por nombre, cargo o unidad"
              aria-label="Buscar por nombre, cargo o unidad"
            />
            {b.nivel && niveles.length > 1 ? (
              <FiltroBarra key={`n-${f.bloque}`} icono="ti-stack-2" label={b.nivel} values={niveles} selected={f.niveles} onApply={(s) => setF((p) => ({ ...p, niveles: s, instituciones: VACIO }))} />
            ) : null}
            <FiltroBarra key={`i-${f.bloque}`} icono="ti-building-bank" label={entidad} values={instituciones} selected={f.instituciones} onApply={(s) => setF((p) => ({ ...p, instituciones: s }))} />
            <FiltroBarra key={`a-${f.bloque}`} icono="ti-category-2" label="Área" values={areas} selected={f.areas} onApply={(s) => setF((p) => ({ ...p, areas: s }))} />
          </div>
        </>
      )}

      {r === null ? (
        <div className="spinner"></div>
      ) : (
        <div className={`gt-bl-dos${cargando ? ' cargando' : ''}`} aria-busy={cargando}>
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
            {error || agotadas || !filas.length ? (
              <div className="card">
                <div className="empty-state">
                  <i className={`ti ${agotadas ? 'ti-sparkles' : 'ti-user-off'}`} aria-hidden="true"></i>
                  {agotadas ? `Has usado tus ${PRUEBA_BUSQUEDAS} búsquedas de AI Finder. Puedes seguir explorando la Base de datos.` : error || 'No hay personas que coincidan.'}
                </div>
              </div>
            ) : (
              <div className="gt-tp">
                <div className="gt-tp-caja">
                  <table>
                    <thead>
                      <tr>
                        <th>Persona</th>
                        <th>Cargo</th>
                        <th>{entidad}</th>
                        <th>Email</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filas.map((p) => {
                        const a = abiertos[p.id];
                        const suyo = limpio(a?.email) || limpio(a?.general);
                        return (
                          <tr key={p.id} className={`gt-bl-fila${p.id === elegida ? ' on' : ''}`} onClick={() => { setElegida(p.id); setErrorFicha(''); }}>
                            <td>
                              <div className="gt-tp-quien">
                                <Cara p={p} lado={30} />
                                <button type="button" className="gt-bl-nombre" aria-expanded={p.id === elegida}>{p.nombre}</button>
                              </div>
                            </td>
                            <td>{p.cargo || '—'}</td>
                            <td>
                              {p.institucion || '—'}
                              {p.nivel && p.nivel !== p.institucion ? <small>{p.nivel}</small> : null}
                            </td>
                            <td className="gt-tp-correo">
                              {suyo ? (
                                <Correo email={suyo} />
                              ) : p.tiene.propio || p.tiene.general ? (
                                <span className="gt-bl-cerrado"><i className="ti ti-lock" aria-hidden="true"></i> Ver correo</span>
                              ) : (
                                <span style={{ color: '#77736b' }}>Sin correo publicado</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            {total || agotadas ? (
              <div className="gt-bl-cierre">
                <span>
                  {agotadas ? 'Con el Directorio, búsquedas sin límite.' : <><b>{miles(total)} personas</b>. Con el Directorio las ves a todas, con sus datos de contacto.</>}
                </span>
                <a href="/precios" target="_blank" rel="noreferrer" className="btn-p" style={{ textDecoration: 'none' }}>Ver planes</a>
              </div>
            ) : null}
          </div>
          {ficha ? (
            <Ficha
              key={ficha.id}
              p={ficha}
              abierto={abiertos[ficha.id]}
              quedan={quedan}
              abriendo={abriendo}
              error={errorFicha}
              onAbrir={() => abrir(ficha.id)}
              onPlanes={() => setVenta(true)}
              onCerrar={() => setElegida(null)}
              onInstitucion={() => {
                salirDeBusqueda();
                setTexto('');
                setF({ ...RESTO, bloque: 'todas', instituciones: new Set([ficha.institucion]) });
              }}
            />
          ) : null}
        </div>
      )}

      {venta ? (
        <UpgradeModal
          title="El Directorio se contrata aparte"
          message={`${opciones ? miles(opciones.bloques.todas) : 'Miles de'} personas de las instituciones de España y la UE, los medios y las organizaciones, con sus datos de contacto. Filtra, guarda listas que te avisan de los cambios y exporta a Excel.`}
          href="/precios"
          onClose={() => setVenta(false)}
        />
      ) : null}
    </div>
  );
}
