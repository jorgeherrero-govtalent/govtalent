'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { MODALIDADES } from '@/lib/careers/config';
import { api, useBase, hace, fecha } from '../_lib/cliente';
import Modal from './Modal';
import { SubirCv } from './PerfilFicha';

const LUPA = (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2A4EEF" strokeWidth="1.5">
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-4-4" />
  </svg>
);

function lugar(o) {
  return [o.ubicacion, MODALIDADES[o.modalidad]?.toLowerCase()].filter(Boolean).join(', ');
}

export default function Ofertas({ ofertas, inscritas, tieneCv, userId, inicial, rol }) {
  const base = useBase();
  const [q, setQ] = useState('');
  const [area, setArea] = useState('');
  const [modalidad, setModalidad] = useState('');
  const [selId, setSelId] = useState(ofertas.some((o) => o.id === inicial) ? inicial : ofertas[0]?.id || null);
  const [mias, setMias] = useState(new Set(inscritas));
  const [inscribiendo, setInscribiendo] = useState(null);

  const areas = useMemo(() => [...new Set(ofertas.map((o) => o.area).filter(Boolean))].sort(), [ofertas]);
  const lista = useMemo(() => {
    const t = q.trim().toLowerCase();
    return ofertas.filter(
      (o) =>
        (!t || `${o.titulo} ${o.careers_empresas?.nombre || ''}`.toLowerCase().includes(t)) &&
        (!area || o.area === area) &&
        (!modalidad || o.modalidad === modalidad)
    );
  }, [ofertas, q, area, modalidad]);
  const sel = lista.find((o) => o.id === selId) || lista[0] || null;

  async function irExterna(o) {
    api(`/ofertas/${o.id}/clic`, { method: 'POST' }).catch(() => {});
    window.open(o.url_externa, '_blank', 'noopener');
  }

  return (
    <main className="apc-wrap" style={{ padding: '28px 32px 56px', display: 'flex', flexWrap: 'wrap', gap: 32 }}>
      <section style={{ flex: '1 1 380px', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingBottom: 16 }}>
          <label className="apc-buscar" style={{ flex: '1 1 200px' }}>
            {LUPA}
            <input placeholder="Buscar puesto u organización" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar ofertas" />
          </label>
          {areas.length > 0 && (
            <select className="apc-filtro" value={area} onChange={(e) => setArea(e.target.value)} aria-label="Área">
              <option value="">Área</option>
              {areas.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          )}
          <select className="apc-filtro" value={modalidad} onChange={(e) => setModalidad(e.target.value)} aria-label="Modalidad">
            <option value="">Modalidad</option>
            {Object.entries(MODALIDADES).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
        {lista.length === 0 && (
          <p className="apc-vacio">
            {ofertas.length === 0 ? 'Todavía no hay ofertas publicadas. Te avisaremos cuando haya nuevas.' : 'Ninguna oferta coincide con la búsqueda.'}
          </p>
        )}
        {lista.map((o, i) => (
          <button
            key={o.id}
            type="button"
            className={`apc-oferta${sel?.id === o.id ? ' activa' : ''}`}
            style={i === lista.length - 1 ? { borderBottom: '1px solid var(--rule)' } : undefined}
            onClick={() => setSelId(o.id)}
          >
            <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12 }}>
              <span>{o.careers_empresas?.nombre}</span>
              <span>{mias.has(o.id) ? 'Inscrito' : hace(o.publicada_en)}</span>
            </span>
            <h3>{o.titulo}</h3>
            <span className="apc-light" style={{ fontSize: 13 }}>{lugar(o)}</span>
          </button>
        ))}
      </section>

      {sel && (
        <section style={{ flex: '999 1 560px', minWidth: 0, borderLeft: '1px solid var(--rule)', padding: '8px 0 8px 32px', display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span className="apc-lab">{sel.careers_empresas?.nombre}</span>
              <h2 style={{ fontSize: 28, lineHeight: 1.2 }}>{sel.titulo}</h2>
              <span className="apc-light" style={{ fontSize: 14 }}>
                {[lugar(sel), sel.jornada, sel.cierra_el ? `Cierra el ${fecha(sel.cierra_el)}` : null].filter(Boolean).join('. ')}
              </span>
            </div>
            {mias.has(sel.id) ? (
              <Link href={`${base}/candidaturas`} className="apc-btn-sec">Ya te has inscrito</Link>
            ) : sel.inscripcion === 'externa' ? (
              <button type="button" className="apc-btn" onClick={() => irExterna(sel)}>Inscribirme en la web de la empresa ↗</button>
            ) : (
              <button type="button" className="apc-btn" onClick={() => setInscribiendo(sel)}>Inscribirme</button>
            )}
          </div>
          <div style={{ height: 1, background: 'var(--rule)' }} />
          {sel.descripcion && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <h3 style={{ fontSize: 15 }}>Descripción</h3>
              <p className="apc-light" style={{ fontSize: 14, lineHeight: 1.7, whiteSpace: 'pre-line' }}>{sel.descripcion}</p>
            </div>
          )}
          {sel.requisitos?.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <h3 style={{ fontSize: 15 }}>Requisitos</h3>
              <div className="apc-light" style={{ display: 'flex', flexDirection: 'column', fontSize: 14 }}>
                {sel.requisitos.map((r, i) => (
                  <span key={i} style={{ padding: '10px 0', borderBottom: '1px solid var(--rule)' }}>{r}</span>
                ))}
              </div>
            </div>
          )}
          <div className="apc-tech" style={{ borderRadius: 8, padding: '16px 18px', fontSize: 13, color: 'var(--pale)', fontWeight: 300 }}>
            Oferta exclusiva para {rol === 'alumno' ? 'alumnos' : 'alumni'} de AP institute.
            {sel.inscripcion === 'plataforma' ? ' La empresa verá tu perfil, tu CV y tus datos de contacto al inscribirte.' : ' La inscripción se hace en la web de la empresa.'}
          </div>
        </section>
      )}

      {inscribiendo && (
        <Inscribir
          oferta={inscribiendo}
          tieneCv={tieneCv}
          userId={userId}
          onCerrar={() => setInscribiendo(null)}
          onHecho={(id) => {
            setMias((s) => new Set([...s, id]));
            setInscribiendo(null);
          }}
        />
      )}
    </main>
  );
}

/**
 * Inscripción en dos pasos: 1) carta y consentimiento; 2) confirmar el CV
 * del perfil o subir uno nuevo (que pasa a ser el del perfil).
 */
function Inscribir({ oferta, tieneCv, userId, onCerrar, onHecho }) {
  const [paso, setPaso] = useState(1);
  const [carta, setCarta] = useState('');
  const [acepto, setAcepto] = useState(false);
  const [hayCv, setHayCv] = useState(tieneCv);
  const [cvNuevo, setCvNuevo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  async function enviar() {
    setEnviando(true);
    setError('');
    try {
      await api('/inscribir', { method: 'POST', body: { ofertaId: oferta.id, carta } });
      onHecho(oferta.id);
    } catch (e) {
      setError(e.message);
      setEnviando(false);
    }
  }

  return (
    <Modal etiqueta={`Inscripción, paso ${paso} de 2`} titulo={oferta.titulo} subtitulo={oferta.careers_empresas?.nombre} onCerrar={onCerrar} ancho={480}>
      <div className="apc-pasos" aria-hidden="true">
        <span className="hecho" />
        <span className={paso === 2 ? 'hecho' : ''} />
      </div>
      {paso === 1 ? (
        <>
          <label className="apc-campo">
            Carta de presentación (opcional)
            <textarea rows={6} value={carta} onChange={(e) => setCarta(e.target.value)} placeholder="Por qué te interesa el puesto y qué aportas" />
          </label>
          <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13 }}>
            <input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} style={{ marginTop: 3, width: 18, height: 18, accentColor: '#2A4EEF', flexShrink: 0 }} />
            <span className="apc-light">
              Acepto que AP institute comparta con la empresa de esta oferta mi perfil, mi CV y mis datos de contacto, y que ambas valoren mi candidatura
            </span>
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="apc-btn-sec" onClick={onCerrar}>Cancelar</button>
            <button type="button" className="apc-btn" disabled={!acepto} onClick={() => setPaso(2)}>Siguiente</button>
          </div>
        </>
      ) : (
        <>
          <span className="apc-ink" style={{ fontSize: 14, fontWeight: 500 }}>Confirma tu CV</span>
          {hayCv ? (
            <div className="apc-cv-caja">
              <span className="apc-cv-icono" aria-hidden="true">PDF</span>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2, flexGrow: 1, minWidth: 0 }}>
                <span className="apc-ink" style={{ fontSize: 13, fontWeight: 500 }}>{cvNuevo ? 'CV nuevo' : 'CV de tu perfil'}</span>
                <a href="/api/careers/cv?propio=1" target="_blank" rel="noopener" style={{ fontSize: 12 }}>Ver el PDF</a>
              </span>
            </div>
          ) : (
            <span className="apc-light" style={{ fontSize: 13 }}>Todavía no tienes CV en tu perfil. Sube uno en PDF para enviar la candidatura.</span>
          )}
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', fontSize: 13 }}>
            <span className="apc-light">{hayCv ? '¿Quieres enviar otro?' : 'Tu CV:'}</span>
            <SubirCv
              userId={userId}
              onHecho={() => {
                setHayCv(true);
                setCvNuevo(true);
              }}
            />
          </div>
          {hayCv && <span className="apc-ayuda" style={{ fontSize: 12 }}>El CV que subas aquí pasa a ser también el de tu perfil.</span>}
          {error && <div className="apc-error" role="alert">{error}</div>}
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <button type="button" className="apc-btn-sec" onClick={() => setPaso(1)}>Atrás</button>
            <button type="button" className="apc-btn" disabled={!hayCv || enviando} onClick={enviar}>
              {enviando ? 'Enviando...' : 'Enviar candidatura'}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
