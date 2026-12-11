'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FASES, TIPOS, MODALIDADES } from '@/lib/careers/config';
import { api, useBase, hace, iniciales } from '../_lib/cliente';
import { PanelMatching } from './Ats';
import EmpresaShell from './EmpresaShell';

/**
 * Portal de empresas, propuesta B que eligió Jorge el 11-12-2026: software
 * de talento con menú lateral (ofertas abiertas), buscador, filtros por
 * fase, tabla con el encaje de la IA y ficha del candidato a la derecha.
 */

const CHISPA = (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
  </svg>
);
const LUPA = (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
);
const ETIQUETA = Object.fromEntries(FASES);

function sinTildes(t) {
  return (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function Avatar({ c, tam = 34 }) {
  return c.avatar_url ? (
    <img src={c.avatar_url} alt="" className="apc-av" style={{ width: tam, height: tam }} />
  ) : (
    <span className="apc-av" aria-hidden="true" style={{ width: tam, height: tam, fontSize: Math.round(tam * 0.34) }}>
      {iniciales(c.nombre)}
    </span>
  );
}

function Fase({ fase }) {
  return <span className={`apc-fase f-${fase}`}>{ETIQUETA[fase] || fase}</span>;
}

function Barra({ p }) {
  if (p == null) return <span className="apc-gris">Sin calcular</span>;
  return (
    <span className="apc-barra">
      <span className="apc-barra-fondo"><span style={{ width: `${p}%` }} /></span>
      <strong>{p}</strong>
    </span>
  );
}

function Anillo({ p, tam = 58 }) {
  const r = tam / 2 - 4;
  const l = 2 * Math.PI * r;
  return (
    <span className="apc-anillo" style={{ width: tam, height: tam }}>
      <svg width={tam} height={tam} aria-hidden="true">
        <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke="#E6EAF6" strokeWidth="4" />
        <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke="url(#apc-grad)" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(l * p) / 100} ${l}`} />
        <defs>
          <linearGradient id="apc-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3650A2" />
            <stop offset="1" stopColor="#2A4EEF" />
          </linearGradient>
        </defs>
      </svg>
      <span>{p}</span>
    </span>
  );
}

export default function PortalEmpresa({ cuenta, empresa, esAdmin, ofertas, seleccionada: oferta, candidaturas, comentarios }) {
  const base = useBase();
  const router = useRouter();
  const [cands, setCands] = useState(candidaturas);
  const [selId, setSelId] = useState(candidaturas[0]?.id || null);
  const [ordenIA, setOrdenIA] = useState(true);
  const [panel, setPanel] = useState(false);
  const [buscar, setBuscar] = useState('');
  const [filtro, setFiltro] = useState('todas');
  const [texto, setTexto] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    setCands(candidaturas);
    setSelId((s) => (candidaturas.some((c) => c.id === s) ? s : candidaturas[0]?.id || null));
  }, [candidaturas]);

  const filas = useMemo(() => {
    const q = sinTildes(buscar.trim());
    let l = cands.filter((c) => filtro === 'todas' || c.fase === filtro);
    if (q) l = l.filter((c) => sinTildes([c.nombre, c.titular, c.programa].join(' ')).includes(q));
    return ordenIA ? [...l].sort((a, b) => (b.match_puntuacion ?? -1) - (a.match_puntuacion ?? -1)) : l;
  }, [cands, ordenIA, buscar, filtro]);
  const sel = cands.find((c) => c.id === selId) || null;
  const comsSel = comentarios.filter((c) => c.candidatura_id === selId);
  const cuentaFase = (f) => cands.filter((c) => c.fase === f).length;

  async function mover(id, fase) {
    const antes = cands;
    setCands((l) => l.map((c) => (c.id === id ? { ...c, fase } : c)));
    try {
      await api(`/candidaturas/${id}`, { method: 'PATCH', body: { fase } });
    } catch (e) {
      setCands(antes);
      setError(e.message);
    }
  }
  async function comentar(e) {
    e.preventDefault();
    if (!texto.trim() || !sel) return;
    try {
      await api(`/candidaturas/${sel.id}/comentarios`, { method: 'POST', body: { texto } });
      setTexto('');
      router.refresh();
    } catch (err) {
      setError(err.message);
    }
  }

  const detalle = oferta ? [TIPOS[oferta.tipo], oferta.ubicacion, MODALIDADES[oferta.modalidad]].filter(Boolean) : [];
  const matching = oferta?.puede_matching && cands.length > 0 ? () => setPanel(true) : null;

  return (
    <EmpresaShell
      cuenta={cuenta}
      empresa={empresa}
      esAdmin={esAdmin}
      ofertas={ofertas}
      ofertaId={oferta?.id}
      seccion="candidatos"
      totalCandidatos={cands.length}
      onMatching={matching}
      barra={
        <>
          <label className="apc-buscador">
            {LUPA}
            <input type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por nombre, programa o puesto" aria-label="Buscar candidatos" />
          </label>
          <span style={{ flexGrow: 1 }} />
          {matching && (
            <button type="button" className="apc-btn-grad" onClick={matching}>
              {CHISPA}Matching con IA
            </button>
          )}
        </>
      }
    >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {oferta && (
                <div className="apc-oferta-cab">
                  <span className="apc-lab">{oferta.titulo}</span>
                  {detalle.map((d) => (
                    <span key={d} className="apc-etiqueta">{d}</span>
                  ))}
                </div>
              )}
              <h1 className="apc-ink" style={{ fontSize: 26, fontWeight: 500 }}>Encuentra el mejor talento</h1>
              {esAdmin && <span className="apc-gris">Vista de empresa: así ven las empresas los candidatos que compartes.</span>}
            </div>
            {error && <div className="apc-error" role="alert">{error}</div>}

            {!oferta ? (
              <p className="apc-vacio">Ahora mismo no tienes ofertas abiertas con candidatos compartidos.</p>
            ) : cands.length === 0 ? (
              <p className="apc-vacio">AP institute todavía no ha compartido candidatos de esta oferta. Te avisará por correo.</p>
            ) : (
              <>
                <div className="apc-filtros" role="group" aria-label="Filtrar por fase">
                  {[['todas', 'Todas', cands.length], ...FASES.map(([v, t]) => [v, t, cuentaFase(v)])].map(([v, t, n]) => (
                    <button key={v} type="button" className={filtro === v ? 'activo' : ''} aria-pressed={filtro === v} onClick={() => setFiltro(v)}>
                      {t} <em>{n}</em>
                    </button>
                  ))}
                  {oferta.puede_matching && (
                    <button type="button" className={`apc-orden${ordenIA ? ' activo' : ''}`} aria-pressed={ordenIA} onClick={() => setOrdenIA((v) => !v)}>
                      Ordenar por encaje
                    </button>
                  )}
                </div>

                <div className="apc-app-rejilla">
                  <div className="apc-caja">
                    <div className="apc-tabla-caja">
                      <table className="apc-tabla-app">
                        <thead>
                          <tr>
                            <th>Candidato</th>
                            <th>Programa</th>
                            {oferta.puede_matching && <th>Encaje IA</th>}
                            <th>Fase</th>
                            {oferta.puede_cv && <th aria-label="CV" />}
                          </tr>
                        </thead>
                        <tbody>
                          {filas.length === 0 && (
                            <tr>
                              <td colSpan={5} className="apc-gris" style={{ padding: 24 }}>Ningún candidato coincide con la búsqueda.</td>
                            </tr>
                          )}
                          {filas.map((c) => (
                            <tr key={c.id} className={c.id === selId ? 'sel' : ''} onClick={() => setSelId(c.id)}>
                              <td>
                                <button type="button" className="apc-persona" onClick={() => setSelId(c.id)}>
                                  <Avatar c={c} />
                                  <span>
                                    <strong>{c.nombre}</strong>
                                    {c.titular && <small>{c.titular}</small>}
                                  </span>
                                </button>
                              </td>
                              <td className="apc-gris">{c.programa || 'Sin indicar'}</td>
                              {oferta.puede_matching && <td><Barra p={c.match_puntuacion} /></td>}
                              <td><Fase fase={c.fase} /></td>
                              {oferta.puede_cv && (
                                <td onClick={(e) => e.stopPropagation()}>
                                  {c.tieneCv ? <a href={`/api/careers/cv?candidatura=${c.id}`} target="_blank" rel="noopener">CV</a> : <span className="apc-gris">Sin CV</span>}
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {sel && (
                    <aside className="apc-caja apc-ficha" aria-label={`Ficha de ${sel.nombre}`}>
                      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                        <Avatar c={sel} tam={56} />
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                          <span className="apc-ink" style={{ fontSize: 17, fontWeight: 500 }}>{sel.nombre}</span>
                          {sel.titular && <span className="apc-gris">{sel.titular}</span>}
                          {sel.programa && <span style={{ fontSize: 12, color: 'var(--blue)' }}>{sel.programa}</span>}
                        </span>
                      </div>

                      {oferta.puede_matching && sel.match_puntuacion != null && (
                        <div className="apc-encaje">
                          <Anillo p={sel.match_puntuacion} />
                          <span>{sel.match_motivo}</span>
                        </div>
                      )}

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <span className="apc-lab-gris">Fase</span>
                        {oferta.puede_fase ? (
                          <div className="apc-fases" role="radiogroup" aria-label={`Fase de ${sel.nombre}`}>
                            {FASES.map(([v, t]) => (
                              <button key={v} type="button" role="radio" aria-checked={sel.fase === v} className={sel.fase === v ? 'activa' : ''} onClick={() => sel.fase !== v && mover(sel.id, v)}>
                                {t}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <Fase fase={sel.fase} />
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <Link href={`${base}/candidatura/${sel.id}`} className="apc-btn-grad" style={{ flexGrow: 1, justifyContent: 'center' }}>Ver perfil completo</Link>
                        {oferta.puede_cv && sel.tieneCv && (
                          <a href={`/api/careers/cv?candidatura=${sel.id}`} target="_blank" rel="noopener" className="apc-btn-borde">CV</a>
                        )}
                        {sel.email && <Contactar email={sel.email} nombre={sel.nombre} oferta={oferta.titulo} />}
                      </div>

                      <div className="apc-ficha-coms">
                        <span className="apc-lab-gris">Comentarios</span>
                        {comsSel.length === 0 && <span className="apc-gris">Sin comentarios todavía.</span>}
                        {comsSel.map((c) => (
                          <div key={c.id} className="apc-com">
                            <span className="apc-av apc-av-osc" aria-hidden="true">{c.autor_tipo === 'admin' ? 'AP' : iniciales(c.autor)}</span>
                            <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                              <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'baseline' }}>
                                <span className="apc-ink" style={{ fontSize: 12, fontWeight: 500 }}>{c.autor}</span>
                                <span className="apc-gris" style={{ fontSize: 11 }}>{hace(c.created_at)}</span>
                              </span>
                              <span style={{ fontSize: 13, whiteSpace: 'pre-line' }}>{c.texto}</span>
                            </span>
                          </div>
                        ))}
                        {oferta.puede_comentar && (
                          <form onSubmit={comentar} className="apc-com-form">
                            <textarea rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe un comentario para AP institute" aria-label="Nuevo comentario" />
                            <button type="submit" className="apc-btn-grad" disabled={!texto.trim()} style={{ alignSelf: 'flex-end', height: 34 }}>Enviar</button>
                          </form>
                        )}
                      </div>
                      <span className="apc-gris" style={{ fontSize: 11 }}>
                        Solo ves los candidatos que AP institute comparte contigo. Tu acceso termina cuando se cierra la oferta.
                      </span>
                    </aside>
                  )}
                </div>
              </>
            )}

      {panel && oferta && (
        <PanelMatching
          oferta={oferta}
          cands={cands}
          esAdmin={false}
          onCerrar={() => setPanel(false)}
          onOrdenar={() => {
            setOrdenIA(true);
            setPanel(false);
          }}
        />
      )}
    </EmpresaShell>
  );
}

/**
 * «Contactar»: abre un correo nuevo en Gmail o en Outlook (Microsoft 365)
 * con el destinatario y el asunto puestos.
 */
function Contactar({ email, nombre, oferta }) {
  const [abierto, setAbierto] = useState(false);
  const asunto = `Tu candidatura a ${oferta}`;
  const cuerpo = `Hola, ${String(nombre || '').split(' ')[0]}:\n\n`;
  const e = encodeURIComponent;
  const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${e(email)}&su=${e(asunto)}&body=${e(cuerpo)}`;
  const outlook = `https://outlook.office.com/mail/deeplink/compose?to=${e(email)}&subject=${e(asunto)}&body=${e(cuerpo)}`;
  return (
    <div className="apc-menu">
      <button type="button" className="apc-btn-borde" aria-expanded={abierto} aria-haspopup="menu" onClick={() => setAbierto((v) => !v)}>
        Contactar
      </button>
      {abierto && (
        <div className="apc-menu-lista" role="menu" style={{ minWidth: 220 }} onClick={() => setAbierto(false)}>
          <a href={gmail} target="_blank" rel="noopener" role="menuitem">Escribir con Gmail</a>
          <a href={outlook} target="_blank" rel="noopener" role="menuitem">Escribir con Outlook</a>
          <span style={{ padding: '8px 12px', fontSize: 12, fontWeight: 300, color: 'var(--text)', borderTop: '1px solid var(--rule)' }}>{email}</span>
        </div>
      )}
    </div>
  );
}
