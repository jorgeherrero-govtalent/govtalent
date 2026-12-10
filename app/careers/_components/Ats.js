'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createPortal } from 'react-dom';
import { FASES, MODALIDADES, TIPOS } from '@/lib/careers/config';
import { api, useBase, hace, fecha } from '../_lib/cliente';
import Modal from './Modal';

const CHISPA = (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.5">
    <path d="M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4z" />
    <path d="M18 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
  </svg>
);
const COLOR_FASE = { enviada: '#1A2856', en_revision: '#3650A2', entrevista: '#2A4EEF', oferta: '#A9B5E3', descartada: '#C9D2F2' };
const ESTADO = { borrador: 'Borrador', publicada: 'Publicada', cerrada: 'Cerrada' };

export function BotonMatching({ onClick }) {
  return (
    <button type="button" className="apc-tech apc-btn-peq" onClick={onClick} style={{ border: 0, borderRadius: 6, height: 40, padding: '0 16px', display: 'inline-flex', alignItems: 'center', gap: 8, fontFamily: 'inherit', fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>
      {CHISPA}Matching con IA
    </button>
  );
}

export default function Ats({ oferta, candidaturas: iniciales, accesos, sugerencias }) {
  const base = useBase();
  const router = useRouter();
  const [cands, setCands] = useState(iniciales);
  const [q, setQ] = useState('');
  const [arrastrando, setArrastrando] = useState(null);
  const [sobre, setSobre] = useState(null);
  const [ordenIA, setOrdenIA] = useState(false);
  const [panel, setPanel] = useState(false);
  const [compartir, setCompartir] = useState(false);
  const [aviso, setAviso] = useState('');
  useEffect(() => setCands(iniciales), [iniciales]);

  const visibles = useMemo(() => {
    const t = q.trim().toLowerCase();
    let l = cands.filter((c) => !t || `${c.nombre} ${c.programa || ''}`.toLowerCase().includes(t));
    if (ordenIA) l = [...l].sort((a, b) => (b.match_puntuacion ?? -1) - (a.match_puntuacion ?? -1));
    return l;
  }, [cands, q, ordenIA]);

  async function mover(id, fase) {
    const previa = cands;
    setCands((l) => l.map((c) => (c.id === id ? { ...c, fase } : c)));
    try {
      await api(`/candidaturas/${id}`, { method: 'PATCH', body: { fase } });
    } catch (e) {
      setCands(previa);
      setAviso(e.message);
    }
  }
  async function alternarCompartida(c) {
    setCands((l) => l.map((x) => (x.id === c.id ? { ...x, compartida: !c.compartida } : x)));
    try {
      await api(`/candidaturas/${c.id}`, { method: 'PATCH', body: { compartida: !c.compartida } });
    } catch (e) {
      setAviso(e.message);
    }
  }
  async function estado(nuevo) {
    try {
      await api(`/admin/ofertas/${oferta.id}`, { method: 'PATCH', body: { estado: nuevo } });
      router.refresh();
    } catch (e) {
      setAviso(e.message);
    }
  }

  const compartidas = cands.filter((c) => c.compartida).length;
  const meta = [
    oferta.careers_empresas?.nombre,
    [oferta.ubicacion, MODALIDADES[oferta.modalidad]].filter(Boolean).join(', '),
    oferta.cierra_el ? `Cierra el ${fecha(oferta.cierra_el)}` : null,
    oferta.inscripcion === 'externa' ? `Inscripción en la web de la empresa (${oferta.clics_externos} clics)` : 'Inscripción en la plataforma',
  ].filter(Boolean);

  return (
    <main style={{ maxWidth: 1360, margin: '0 auto', padding: '28px 32px 48px', display: 'flex', flexDirection: 'column', gap: 22 }}>
      <Link href={`${base}/admin`} style={{ fontSize: 13 }}>← Todas las ofertas</Link>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 20, alignItems: 'flex-end' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
          <span className="apc-lab">{TIPOS[oferta.tipo]}. {ESTADO[oferta.estado]}</span>
          <h1 style={{ fontSize: 30 }}>{oferta.titulo}</h1>
          <span className="apc-light" style={{ fontSize: 14 }}>{meta.join('. ')}</span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="apc-btn-sec" onClick={() => setCompartir(true)}>Compartir con la empresa</button>
          <Link href={`${base}/admin/ofertas/${oferta.id}/editar`} className="apc-btn-sec">Editar oferta</Link>
          {oferta.estado === 'borrador' && <button type="button" className="apc-btn" onClick={() => estado('publicada')}>Publicar</button>}
          {oferta.estado === 'publicada' && <button type="button" className="apc-btn-osc" onClick={() => estado('cerrada')}>Cerrar oferta</button>}
          {oferta.estado === 'cerrada' && <button type="button" className="apc-btn" onClick={() => estado('publicada')}>Volver a publicar</button>}
          <Link href={`${base}/admin/ofertas/nueva`} className="apc-btn">Nueva oferta</Link>
        </div>
      </div>

      {aviso && <div className="apc-error" role="alert">{aviso}</div>}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', borderTop: '1px solid var(--rule)', paddingTop: 18 }}>
        <label className="apc-buscar" style={{ flex: '1 1 240px', maxWidth: 320 }}>
          <input placeholder="Buscar candidato" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar candidato" />
        </label>
        <BotonMatching onClick={() => setPanel(true)} />
        {ordenIA && (
          <button type="button" className="apc-btn-sec apc-btn-peq" onClick={() => setOrdenIA(false)}>Quitar el orden por encaje</button>
        )}
        <span className="apc-light" style={{ marginLeft: 'auto', fontSize: 13 }}>
          {accesos.length
            ? `Compartida con ${accesos.length} ${accesos.length === 1 ? 'persona' : 'personas'} de ${oferta.careers_empresas?.nombre || 'la empresa'}. `
            : 'Sin compartir con la empresa. '}
          {oferta.compartir_modo === 'todos' ? 'Ve todas las candidaturas.' : `${compartidas} ${compartidas === 1 ? 'candidatura compartida' : 'candidaturas compartidas'}.`}
        </span>
      </div>

      {oferta.inscripcion === 'externa' && cands.length === 0 ? (
        <p className="apc-vacio">En esta oferta la inscripción se hace en la web de la empresa, así que no hay candidaturas aquí.</p>
      ) : (
        <div className="apc-tabla-caja">
          <div className="apc-kanban">
            {FASES.map(([fase, etiqueta]) => {
              const items = visibles.filter((c) => c.fase === fase);
              return (
                <section
                  key={fase}
                  className={`apc-col${sobre === fase ? ' sobre' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setSobre(fase);
                  }}
                  onDragLeave={() => setSobre((s) => (s === fase ? null : s))}
                  onDrop={(e) => {
                    e.preventDefault();
                    setSobre(null);
                    if (arrastrando) mover(arrastrando, fase);
                    setArrastrando(null);
                  }}
                  aria-label={etiqueta}
                >
                  <div className="apc-col-cab" style={{ borderBottom: `2px solid ${COLOR_FASE[fase]}` }}>
                    <span>{etiqueta}</span>
                    <span className="apc-light">{items.length}</span>
                  </div>
                  {items.length === 0 && (
                    <div className="apc-light" style={{ border: '1px dashed var(--rule)', borderRadius: 8, padding: 18, fontSize: 12, textAlign: 'center' }}>
                      Arrastra aquí
                    </div>
                  )}
                  {items.map((c) => (
                    <article
                      key={c.id}
                      className={`apc-tarjeta${c.compartida ? ' marcada' : ''}`}
                      draggable
                      onDragStart={() => setArrastrando(c.id)}
                      onDragEnd={() => setArrastrando(null)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                        <Link href={`${base}/candidatura/${c.id}`} className="apc-ink" style={{ fontSize: 14, fontWeight: 500 }}>
                          {c.nombre}
                        </Link>
                        {c.match_puntuacion != null && (
                          <span className="apc-punt" style={{ fontSize: 20 }} title={c.match_motivo || ''}>{c.match_puntuacion}</span>
                        )}
                      </div>
                      {c.programa && <span className="apc-light" style={{ fontSize: 12 }}>{c.programa}</span>}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, gap: 8 }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                          <input type="checkbox" checked={c.compartida} onChange={() => alternarCompartida(c)} style={{ accentColor: '#2A4EEF' }} />
                          Compartir
                        </label>
                        <span className="apc-light">{hace(c.created_at)}</span>
                      </div>
                      <label className="apc-light" style={{ fontSize: 12, display: 'flex', gap: 6, alignItems: 'center' }}>
                        <span className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Fase de {c.nombre}</span>
                        <select value={c.fase} onChange={(e) => mover(c.id, e.target.value)} style={{ fontFamily: 'inherit', fontSize: 12, border: '1px solid var(--rule)', borderRadius: 4, padding: '2px 4px', background: '#fff' }}>
                          {FASES.map(([v, t]) => (
                            <option key={v} value={v}>{t}</option>
                          ))}
                        </select>
                      </label>
                      {c.comentariosEmpresa > 0 && (
                        <span style={{ fontSize: 12, color: 'var(--blue)', borderTop: '1px solid var(--rule)', paddingTop: 6 }}>
                          {c.comentariosEmpresa} {c.comentariosEmpresa === 1 ? 'comentario' : 'comentarios'} de la empresa
                        </span>
                      )}
                    </article>
                  ))}
                </section>
              );
            })}
          </div>
        </div>
      )}

      {panel && (
        <PanelMatching
          oferta={oferta}
          cands={cands}
          sugerencias={sugerencias}
          esAdmin
          onCerrar={() => setPanel(false)}
          onOrdenar={() => {
            setOrdenIA(true);
            setPanel(false);
          }}
        />
      )}
      {compartir && <CompartirEmpresa oferta={oferta} accesos={accesos} compartidas={compartidas} onCerrar={() => { setCompartir(false); router.refresh(); }} />}
    </main>
  );
}

/** Panel lateral del matching (administrador y empresa). */
export function PanelMatching({ oferta, cands, sugerencias = [], esAdmin, onCerrar, onOrdenar }) {
  const base = useBase();
  const router = useRouter();
  const [ambito, setAmbito] = useState('inscritos');
  const [lanzando, setLanzando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [invitados, setInvitados] = useState(new Set(sugerencias.filter((s) => s.invitado_en).map((s) => s.user_id)));

  const ranking = [...cands].filter((c) => c.match_puntuacion != null).sort((a, b) => b.match_puntuacion - a.match_puntuacion);
  const sinPuntuar = cands.filter((c) => c.match_puntuacion == null).length;

  async function lanzar() {
    setLanzando(true);
    setError('');
    setAviso('');
    try {
      const r = await api('/matching', { method: 'POST', body: { ofertaId: oferta.id, ambito } });
      if (r.aviso) setAviso(r.aviso);
      router.refresh();
    } catch (e) {
      setError(e.message);
    }
    setLanzando(false);
  }
  async function invitar(s) {
    try {
      await api('/admin/sugerencias', { method: 'POST', body: { ofertaId: oferta.id, userId: s.user_id } });
      setInvitados((v) => new Set([...v, s.user_id]));
    } catch (e) {
      setError(e.message);
    }
  }

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="apc apc-portal">
      <div className="apc-velo-panel" onClick={onCerrar} />
      <aside className="apc-panel" role="dialog" aria-modal="true" aria-label="Matching con IA">
        <div className="apc-tech" style={{ padding: '28px 32px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="apc-lab-osc">Matching con IA</span>
            <button type="button" className="apc-cerrar" aria-label="Cerrar" onClick={onCerrar}>×</button>
          </div>
          <h2 style={{ fontSize: 24, color: '#fff' }}>{oferta.titulo}</h2>
          <span className="apc-light" style={{ fontSize: 13, color: 'var(--pale)' }}>
            Compara el perfil y el CV de cada candidato con los requisitos de la oferta.
          </span>
        </div>
        <div style={{ padding: '20px 32px 28px', display: 'flex', flexDirection: 'column', gap: 22 }}>
          {esAdmin && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <span className="apc-ink" style={{ fontSize: 13, fontWeight: 500 }}>Buscar entre</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {[
                  ['inscritos', `Los ${cands.length} inscritos`],
                  ['comunidad', oferta.tipo === 'practicas' ? 'Todos los alumnos' : 'Toda la comunidad alumni'],
                ].map(([v, t]) => (
                  <button key={v} type="button" onClick={() => setAmbito(v)} className={ambito === v ? 'apc-btn-osc apc-btn-peq' : 'apc-btn-sec apc-btn-peq'} aria-pressed={ambito === v}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}
          <button type="button" className="apc-btn" onClick={lanzar} disabled={lanzando} style={{ alignSelf: 'flex-start' }}>
            {lanzando ? 'Analizando perfiles...' : ambito === 'inscritos' ? (ranking.length ? 'Recalcular' : 'Calcular el encaje') : 'Buscar perfiles que encajen'}
          </button>
          {error && <div className="apc-error" role="alert">{error}</div>}
          {aviso && <div className="apc-ok">{aviso}</div>}

          {ambito === 'inscritos' ? (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--ink)', paddingBottom: 10 }}>
                <span className="apc-lab">Ranking</span>
                <span className="apc-light" style={{ fontSize: 12 }}>
                  {sinPuntuar ? `${sinPuntuar} sin calcular` : 'De mayor a menor encaje'}
                </span>
              </div>
              {ranking.length === 0 && <p className="apc-vacio" style={{ padding: '16px 0' }}>Todavía no se ha calculado el encaje.</p>}
              {ranking.map((c) => (
                <FilaRanking key={c.id} punt={c.match_puntuacion} nombre={c.nombre} motivo={c.match_motivo} href={`${base}/candidatura/${c.id}`} />
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--ink)', paddingBottom: 10 }}>
                <span className="apc-lab">Sin inscribirse</span>
                <span className="apc-light" style={{ fontSize: 12 }}>Solo los ve el administrador</span>
              </div>
              {sugerencias.length === 0 && <p className="apc-vacio" style={{ padding: '16px 0' }}>Lanza la búsqueda para ver perfiles que encajan.</p>}
              {sugerencias.slice(0, 30).map((s) => (
                <FilaRanking
                  key={s.user_id}
                  punt={s.puntuacion}
                  nombre={s.nombre}
                  motivo={s.motivo}
                  href={`${base}/admin/candidatos/${s.user_id}`}
                  accion={
                    invitados.has(s.user_id) ? (
                      <span className="apc-light" style={{ fontSize: 12 }}>Invitado</span>
                    ) : (
                      <button type="button" className="apc-enlace" style={{ fontSize: 13 }} onClick={() => invitar(s)}>Invitar</button>
                    )
                  }
                />
              ))}
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="apc-light" style={{ flex: '1 1 260px', fontSize: 12 }}>
              La IA ordena y explica; la decisión es tuya. {esAdmin ? 'La empresa ve el mismo ranking de los candidatos compartidos y puede lanzarlo. ' : ''}Los candidatos no lo ven.
            </span>
            {ambito === 'inscritos' && ranking.length > 0 && onOrdenar && (
              <button type="button" className="apc-btn-osc" onClick={onOrdenar}>Ordenar el tablero así</button>
            )}
          </div>
        </div>
      </aside>
    </div>,
    document.body
  );
}

function FilaRanking({ punt, nombre, motivo, href, accion }) {
  const color = punt >= 80 ? 'var(--navy)' : punt >= 60 ? 'var(--blue)' : 'var(--soft)';
  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', padding: '16px 0', borderBottom: '1px solid var(--rule)' }}>
      <span style={{ fontSize: 32, fontWeight: 300, color, width: 56, lineHeight: 1, flexShrink: 0 }}>{punt}</span>
      <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
        <span className="apc-ink" style={{ fontSize: 15, fontWeight: 500 }}>{nombre}</span>
        <span className="apc-light" style={{ fontSize: 13 }}>{motivo}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end', flexShrink: 0 }}>
        <Link href={href} style={{ fontSize: 13, fontWeight: 500, whiteSpace: 'nowrap' }}>Ver perfil</Link>
        {accion}
      </div>
    </div>
  );
}

const PERMISOS = [
  ['puede_fase', 'Cambiar la fase de los candidatos'],
  ['puede_comentar', 'Dejar comentarios'],
  ['puede_cv', 'Descargar el CV'],
  ['puede_matching', 'Ver y lanzar el matching con IA'],
  ['puede_contacto', 'Ver los datos de contacto'],
];

function CompartirEmpresa({ oferta, accesos: iniciales, compartidas, onCerrar }) {
  const [accesos, setAccesos] = useState(iniciales);
  const [email, setEmail] = useState('');
  const [conf, setConf] = useState({
    compartir_modo: oferta.compartir_modo,
    ...Object.fromEntries(PERMISOS.map(([k]) => [k, oferta[k]])),
  });
  const [error, setError] = useState('');
  const [hecho, setHecho] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function guardarConf(cambio) {
    const nueva = { ...conf, ...cambio };
    setConf(nueva);
    try {
      await api(`/admin/ofertas/${oferta.id}`, { method: 'PATCH', body: cambio });
    } catch (e) {
      setError(e.message);
    }
  }
  async function invitar(correo) {
    setError('');
    setHecho('');
    setEnviando(true);
    try {
      await api(`/admin/ofertas/${oferta.id}/compartir`, { method: 'POST', body: { email: correo } });
      const limpio = correo.trim().toLowerCase();
      setAccesos((l) => (l.some((a) => a.email === limpio) ? l.map((a) => (a.email === limpio ? { ...a, invitado_en: new Date().toISOString() } : a)) : [...l, { email: limpio, invitado_en: new Date().toISOString() }]));
      setEmail('');
      setHecho(`Enlace de acceso enviado a ${limpio}.`);
    } catch (e) {
      setError(e.message);
    }
    setEnviando(false);
  }
  async function quitar(correo) {
    try {
      await api(`/admin/ofertas/${oferta.id}/compartir`, { method: 'DELETE', body: { email: correo } });
      setAccesos((l) => l.filter((a) => a.email !== correo));
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <Modal etiqueta="Acceso de la empresa" titulo="Compartir con la empresa" subtitulo={oferta.titulo} onCerrar={onCerrar}>
      <section style={{ display: 'flex', flexDirection: 'column' }}>
        <span className="apc-lab" style={{ borderBottom: '1px solid var(--ink)', paddingBottom: 10 }}>Personas con acceso</span>
        {accesos.length === 0 && <p className="apc-light" style={{ fontSize: 13, padding: '12px 0' }}>Nadie de la empresa tiene acceso todavía.</p>}
        {accesos.map((a) => (
          <div key={a.email} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: '1px solid var(--rule)', fontSize: 14 }}>
            <span style={{ minWidth: 0 }}>
              <span className="apc-ink" style={{ fontWeight: 500, whiteSpace: 'nowrap' }}>{a.email}</span>{' '}
              <span className="apc-light">{a.ultimo_acceso ? `Entró ${hace(a.ultimo_acceso).toLowerCase()}` : a.invitado_en ? 'Invitación enviada' : 'Sin invitar'}</span>
            </span>
            <span style={{ display: 'flex', gap: 14 }}>
              <button type="button" className="apc-enlace" style={{ fontSize: 13 }} onClick={() => invitar(a.email)} disabled={enviando}>Reenviar</button>
              <button type="button" className="apc-enlace" style={{ fontSize: 13 }} onClick={() => quitar(a.email)}>Quitar</button>
            </span>
          </div>
        ))}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            invitar(email);
          }}
          style={{ display: 'flex', gap: 8, paddingTop: 12 }}
        >
          <input type="email" required aria-label="Correo de la persona" placeholder="correo@empresa.com" value={email} onChange={(e) => setEmail(e.target.value)} className="apc-filtro" style={{ flexGrow: 1, height: 44, fontSize: 14 }} />
          <button type="submit" className="apc-btn-sec" disabled={enviando}>{enviando ? 'Enviando...' : 'Dar acceso'}</button>
        </form>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <span className="apc-lab" style={{ borderBottom: '1px solid var(--ink)', paddingBottom: 10 }}>Qué candidatos ve</span>
        {[
          ['seleccionados', 'Solo los que yo comparta', `${compartidas} ${compartidas === 1 ? 'candidato marcado' : 'candidatos marcados'} con «Compartir» en el tablero`],
          ['todos', 'Todos los inscritos', null],
        ].map(([v, t, d]) => (
          <label key={v} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14, color: 'var(--ink)' }}>
            <input type="radio" name="modo" checked={conf.compartir_modo === v} onChange={() => guardarConf({ compartir_modo: v })} style={{ marginTop: 4, accentColor: '#2A4EEF' }} />
            <span>
              <span style={{ fontWeight: 500 }}>{t}</span>
              {d && (<><br /><span className="apc-light" style={{ color: 'var(--text)' }}>{d}</span></>)}
            </span>
          </label>
        ))}
      </section>

      <section style={{ display: 'flex', flexDirection: 'column' }}>
        <span className="apc-lab" style={{ borderBottom: '1px solid var(--ink)', paddingBottom: 10 }}>Qué puede hacer</span>
        {PERMISOS.map(([k, t]) => (
          <label key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--rule)', fontSize: 14, color: 'var(--ink)', gap: 12 }}>
            {t}
            <input type="checkbox" checked={conf[k]} onChange={(e) => guardarConf({ [k]: e.target.checked })} style={{ width: 18, height: 18, accentColor: '#2A4EEF' }} />
          </label>
        ))}
      </section>

      <span className="apc-light" style={{ fontSize: 12 }}>
        Reciben un enlace de acceso por correo, sin contraseña. El acceso termina cuando se cierra la oferta.
      </span>
      {error && <div className="apc-error" role="alert">{error}</div>}
      {hecho && <div className="apc-ok" role="status">{hecho}</div>}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" className="apc-btn" onClick={onCerrar}>Hecho</button>
      </div>
    </Modal>
  );
}
