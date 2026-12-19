'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import CorreoPersona from '@/components/CorreoPersona';
import { useCorreosEncontrados } from '@/components/BuscarCorreo';
import CorreoCargo from '@/components/CorreoCargo';
import { BarraSeleccion, ModalGuardarLista, ESTILOS_CONTACTOS } from '@/components/ContactosUI';
import FotoPersona, { useFotos } from '@/components/FotoPersona';
import UpgradeModal from '@/components/UpgradeModal';
import Paginacion, { usePaginacion } from '@/components/Paginacion';

/**
 * La tabla de personas de todo el Directorio, con el aspecto de la Base de
 * datos (Jorge, 19-12-2026): foto, cargo, institución y correo con su botón
 * de copiar, y casillas para guardarlas en una lista sin salir de la página.
 *
 * filas: [{ id, nombre, foto, href, sub, extra, cargo, cargoSub, casa, casaSub, telefono }]
 *   id: el de directorio_pro («es-ejecutivo:…»). Sin él no hay casilla ni correo.
 *   cargo, casa…: texto o un nodo.
 * titulos: los de las columnas. Sin `casa`, esa columna no sale.
 * Los correos no se pasan: se piden aquí, al mismo sitio que usa la Base de
 * datos, así salen los mismos en todas partes.
 * acceso: useDirectorio(). onUpsell: lo que se abre sin el Directorio (si no
 * se pasa, la ventana de siempre).
 * velado: sin el Directorio, cargo e institución también van difuminados.
 */
const MAX_LISTA = 2000;

function iniciales(nombre) {
  const p = String(nombre || '').trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] || '?') + (p[1]?.[0] || '')).toUpperCase();
}

function Velo({ children, onClick }) {
  return (
    <button type="button" className="gt-velo" onClick={onClick} aria-label="Ver este dato con el Directorio">
      {children}
    </button>
  );
}

export default function TablaPersonas({ filas, titulos = {}, acceso, onUpsell: suUpsell = null, reinicio = [], velado = false, dentro = false, vacio = 'No hay personas con estos filtros.' }) {
  const router = useRouter();
  const fotos = useFotos();
  const t = { persona: 'Persona', cargo: 'Cargo', ...titulos };
  const conCasa = !!t.casa;
  const pag = usePaginacion(filas.length, reinicio);
  const pagina = filas.slice(pag.desde, pag.hasta);

  const { encontrados, probables, publicados, listos, apuntar } = useCorreosEncontrados(pagina.map((f) => f.id), acceso === true);

  const [sel, setSel] = useState(() => new Set());
  const [guardar, setGuardar] = useState(false);
  const [venta, setVenta] = useState(false);
  const onUpsell = suUpsell || (() => setVenta(true));
  const elegibles = useMemo(() => [...new Set(filas.map((f) => f.id).filter(Boolean))], [filas]);
  const enPagina = pagina.map((f) => f.id).filter(Boolean);
  const todaLaPagina = enPagina.length > 0 && enPagina.every((id) => sel.has(id));
  const tope = Math.min(elegibles.length, MAX_LISTA);
  const marcar = (ids, si) => {
    if (acceso !== true) return acceso === false && onUpsell();
    setSel((prev) => {
      const n = new Set(prev);
      ids.forEach((id) => (si ? n.add(id) : n.delete(id)));
      return n;
    });
  };
  // Al cambiar de filtros se mantiene lo elegido: se puede ir sumando.

  if (filas.length === 0) {
    return (
      <div className={dentro ? undefined : 'card'}>
        <div className="empty-state">
          <i className="ti ti-user-off" aria-hidden="true"></i>
          {vacio}
        </div>
      </div>
    );
  }

  const velo = velado && acceso === false;
  return (
    <div className={`gt-tp${dentro ? ' dentro' : ''}`}>
      {todaLaPagina && elegibles.length > enPagina.length && sel.size < tope ? (
        <div className="gt-tp-aviso">
          Has elegido las {enPagina.length} de esta página.{' '}
          <button type="button" onClick={() => marcar(elegibles.slice(0, MAX_LISTA), true)}>
            Elegir {tope === elegibles.length ? `las ${tope.toLocaleString('es-ES')}` : `las primeras ${tope.toLocaleString('es-ES')}`}
          </button>
        </div>
      ) : null}
      <div className="gt-tp-caja">
        <table>
          <thead>
            <tr>
              <th style={{ width: 32, paddingRight: 0 }}>
                <input type="checkbox" checked={todaLaPagina} disabled={!enPagina.length || acceso == null} onChange={() => marcar(enPagina, !todaLaPagina)} aria-label="Elegir a todas las de esta página" />
              </th>
              <th>{t.persona}</th>
              <th>{t.cargo}</th>
              {conCasa ? <th>{t.casa}</th> : null}
              <th>Email</th>
            </tr>
          </thead>
          <tbody>
            {pagina.map((f, i) => {
              const pub = publicados[f.id];
              const nombre = f.href ? <Link href={f.href}>{f.nombre}</Link> : f.nombre;
              return (
                <tr key={f.id || f.href || i} className={sel.has(f.id) ? 'on' : undefined}>
                  <td style={{ paddingRight: 0 }}>
                    {f.id ? (
                      <input type="checkbox" checked={sel.has(f.id)} disabled={acceso == null} onChange={(e) => marcar([f.id], e.target.checked)} aria-label={`Elegir a ${f.nombre}`} />
                    ) : null}
                  </td>
                  <td>
                    <div className="gt-tp-quien">
                      <FotoPersona url={f.foto || fotos[f.id]} lado={30}>
                        <span className="gt-tp-ini" aria-hidden="true">{iniciales(f.nombre)}</span>
                      </FotoPersona>
                      <span>
                        <b>{nombre}{f.extra}</b>
                        {f.sub ? <small>{f.sub}</small> : null}
                      </span>
                    </div>
                  </td>
                  <td>
                    {velo ? <Velo onClick={onUpsell}>Dirección de unidad</Velo> : f.cargo || '—'}
                    {f.cargoSub && !velo ? <small>{f.cargoSub}</small> : null}
                  </td>
                  {conCasa ? (
                    <td>
                      {f.casa || '—'}
                      {f.casaSub && !velo ? <small>{f.casaSub}</small> : null}
                    </td>
                  ) : null}
                  <td className="gt-tp-correo">
                    {acceso === false ? (
                      f.id ? <CorreoCargo acceso={false} onUpsell={onUpsell} /> : null
                    ) : acceso !== true || !f.id ? null : pub ? (
                      <CorreoPersona
                        persona={{ id: f.id, nombre: f.nombre, cargo: [f.cargo, f.casa].filter((x) => typeof x === 'string' && x).join(', ') }}
                        email={pub.email}
                        general={pub.email_unidad}
                        encontrado={encontrados[f.id]}
                        probable={probables[f.id]}
                        onResultado={(r) => apuntar(f.id, r)}
                      />
                    ) : listos.has(f.id) ? (
                      '—'
                    ) : (
                      <span className="skel" style={{ display: 'block', width: 170, height: 12 }} />
                    )}
                    {pub?.telefono ? <small>{String(pub.telefono).split(';').map((x) => x.trim()).filter(Boolean).join(', ')}</small> : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {filas.length > 20 ? <Paginacion pag={pag} dentro /> : null}

      <BarraSeleccion cuantas={sel.size} onQuitar={() => setSel(new Set())}>
        {(estilo) => (
          <button type="button" style={estilo} onClick={() => setGuardar(true)}>
            <i className="ti ti-list-details" aria-hidden="true"></i> Añadir a lista
          </button>
        )}
      </BarraSeleccion>
      {venta ? (
        <UpgradeModal title="Disponible con suscripción" message="El correo de cada persona, y «Buscar correo» para quien no lo tenga publicado. Con el Directorio." href="/precios" onClose={() => setVenta(false)} />
      ) : null}
      {guardar ? (
        <>
          <style>{ESTILOS_CONTACTOS}</style>
          <ModalGuardarLista modo="seleccion" cuantos={sel.size} ids={[...sel].slice(0, MAX_LISTA)} onClose={() => setGuardar(false)} onHecho={(id) => router.push(`/contactos/listas/${id}`)} />
        </>
      ) : null}
    </div>
  );
}
