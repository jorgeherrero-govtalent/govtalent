'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, useBase, fecha } from '../_lib/cliente';
import EmpresaShell from './EmpresaShell';
import Modal from './Modal';

const ESTADO = { publicada: 'Abierta', borrador: 'Borrador', cerrada: 'Cerrada' };

function sinTildes(t) {
  return (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * «Mis ofertas» del portal de empresas: todas las de la empresa, con filtros
 * por tipo y estado. Empleo alumni: crear, editar, cerrar, reabrir y
 * eliminar. Prácticas: editar y eliminar (las crea y publica AP).
 */
export default function EmpresaOfertas({ shell, ofertas, puedeCrear, esAdmin }) {
  const base = useBase();
  const router = useRouter();
  const [tipo, setTipo] = useState('todas');
  const [estado, setEstado] = useState('activas');
  const [q, setQ] = useState('');
  const [borrar, setBorrar] = useState(null);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(null);

  const filas = useMemo(() => {
    const t = sinTildes(q.trim());
    return ofertas.filter(
      (o) =>
        (tipo === 'todas' || o.tipo === tipo) &&
        (estado === 'todas' || (estado === 'activas' ? o.estado !== 'cerrada' : o.estado === estado)) &&
        (!t || sinTildes([o.titulo, o.area, o.ubicacion].join(' ')).includes(t))
    );
  }, [ofertas, tipo, estado, q]);
  const n = (f) => ofertas.filter(f).length;

  async function cambiarEstado(o, nuevo) {
    setError('');
    setOcupado(o.id);
    try {
      await api(`/empresa/ofertas/${o.id}`, { method: 'PATCH', body: { estado: nuevo } });
      router.refresh();
    } catch (e) {
      setError(e.message);
    }
    setOcupado(null);
  }

  return (
    <EmpresaShell
      {...shell}
      seccion="ofertas"
      barra={
        <>
          <label className="apc-buscador">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por puesto, área o ubicación" aria-label="Buscar ofertas" />
          </label>
          <span style={{ flexGrow: 1 }} />
          {puedeCrear && (
            <Link href={`${base}/empresa/ofertas/nueva`} className="apc-btn-grad">
              + Nueva oferta
            </Link>
          )}
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span className="apc-lab">Mis ofertas</span>
        <h1 className="apc-ink" style={{ fontSize: 26, fontWeight: 500 }}>Tus procesos de selección</h1>
        <span className="apc-gris">
          {puedeCrear
            ? 'Las ofertas de empleo para alumni las creas y publicas tú. Las de prácticas las publica AP institute y tú puedes editarlas o cerrarlas.'
            : esAdmin
              ? 'Vista de empresa: aquí verían sus ofertas. Para crear una, hazlo desde el panel de AP.'
              : 'Las ofertas de prácticas las publica AP institute; puedes editarlas o cerrarlas.'}
        </span>
      </div>
      {error && <div className="apc-error" role="alert">{error}</div>}

      <div className="apc-filtros-dobles">
        <div className="apc-filtros" role="group" aria-label="Filtrar por tipo">
          {[
            ['todas', 'Todas', ofertas.length],
            ['empleo', 'Empleo alumni', n((o) => o.tipo === 'empleo')],
            ['practicas', 'Prácticas', n((o) => o.tipo === 'practicas')],
          ].map(([v, t, c]) => (
            <button key={v} type="button" className={tipo === v ? 'activo' : ''} aria-pressed={tipo === v} onClick={() => setTipo(v)}>
              {t} <em>{c}</em>
            </button>
          ))}
        </div>
        <div className="apc-filtros" role="group" aria-label="Filtrar por estado">
          {[
            ['activas', 'Activas'],
            ['publicada', 'Abiertas'],
            ['borrador', 'Borradores'],
            ['cerrada', 'Cerradas'],
            ['todas', 'Todas'],
          ].map(([v, t]) => (
            <button key={v} type="button" className={estado === v ? 'activo' : ''} aria-pressed={estado === v} onClick={() => setEstado(v)}>
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="apc-caja" style={{ overflow: 'hidden' }}>
        <div className="apc-tabla-caja">
          <table className="apc-tabla-app">
            <thead>
              <tr>
                <th>Oferta</th>
                <th>Tipo</th>
                <th>Estado</th>
                <th>Inscritos</th>
                <th>Cierra</th>
                <th aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {filas.length === 0 && (
                <tr>
                  <td colSpan={6} className="apc-gris" style={{ padding: 24, cursor: 'default' }}>
                    {ofertas.length === 0 ? 'Todavía no tienes ofertas.' : 'Ninguna oferta coincide con los filtros.'}
                  </td>
                </tr>
              )}
              {filas.map((o) => {
                const empleo = o.tipo === 'empleo';
                const abierta = o.estado !== 'cerrada';
                return (
                  <tr key={o.id} style={{ cursor: 'default' }}>
                    <td>
                      <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <strong className="apc-ink" style={{ fontSize: 13, fontWeight: 500 }}>{o.titulo}</strong>
                        <span className="apc-gris" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                          {[o.area, o.ubicacion, o.inscripcion === 'externa' ? 'Inscripción en tu web' : null].filter(Boolean).map((x) => (
                            <span key={x}>{x}</span>
                          ))}
                          {esAdmin && o.careers_empresas?.nombre && <span>{o.careers_empresas.nombre}</span>}
                        </span>
                      </span>
                    </td>
                    <td><span className="apc-etiqueta">{empleo ? 'Empleo alumni' : 'Prácticas'}</span></td>
                    <td><span className={`apc-estado e-${o.estado}`}>{ESTADO[o.estado]}</span></td>
                    <td className="apc-ink">{o.inscripcion === 'externa' ? <span className="apc-gris">En tu web</span> : o.inscritos}</td>
                    <td className="apc-gris">{o.cierra_el ? fecha(o.cierra_el) : 'Sin fecha'}</td>
                    <td>
                      <span className="apc-acciones">
                        {abierta && o.inscripcion === 'plataforma' && <Link href={`${base}/empresa?oferta=${o.id}`}>Candidatos</Link>}
                        <Link href={`${base}/empresa/ofertas/${o.id}/editar`}>Editar</Link>
                        {o.estado === 'borrador' && (empleo || esAdmin) && (
                          <button type="button" disabled={ocupado === o.id} onClick={() => cambiarEstado(o, 'publicada')}>Publicar</button>
                        )}
                        {o.estado === 'cerrada' && (empleo || esAdmin) && (
                          <button type="button" disabled={ocupado === o.id} onClick={() => cambiarEstado(o, 'publicada')}>Reabrir</button>
                        )}
                        {abierta && (
                          <button type="button" className="peligro" onClick={() => setBorrar(o)}>Eliminar</button>
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {borrar && <Eliminar oferta={borrar} onCerrar={() => setBorrar(null)} onHecho={() => { setBorrar(null); router.refresh(); }} />}
    </EmpresaShell>
  );
}

function Eliminar({ oferta, onCerrar, onHecho }) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const sinInscritos = oferta.inscritos === 0;
  async function confirmar() {
    setEnviando(true);
    setError('');
    try {
      await api(`/empresa/ofertas/${oferta.id}`, { method: 'DELETE' });
      onHecho();
    } catch (e) {
      setError(e.message);
      setEnviando(false);
    }
  }
  return (
    <Modal etiqueta="Eliminar oferta" titulo={oferta.titulo} onCerrar={onCerrar}>
      <p style={{ fontSize: 13, lineHeight: 1.55 }}>
        {sinInscritos
          ? 'Nadie se ha inscrito todavía, así que la oferta se borrará del todo. No se puede deshacer.'
          : `Se cerrará y pasará a «Cerradas». Dejará de verse para los candidatos y se conservan sus ${oferta.inscritos} candidaturas.`}
      </p>
      {error && <div className="apc-error" role="alert">{error}</div>}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button type="button" className="apc-btn-sec" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="apc-btn" disabled={enviando} onClick={confirmar}>
          {enviando ? 'Eliminando...' : sinInscritos ? 'Borrar la oferta' : 'Cerrar y archivar'}
        </button>
      </div>
    </Modal>
  );
}
