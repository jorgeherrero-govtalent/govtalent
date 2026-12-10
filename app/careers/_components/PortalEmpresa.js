'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FASES } from '@/lib/careers/config';
import { api, useBase, hace } from '../_lib/cliente';
import { BotonMatching, PanelMatching } from './Ats';

export default function PortalEmpresa({ ofertas, seleccionada: oferta, candidaturas, comentarios }) {
  const base = useBase();
  const router = useRouter();
  const [cands, setCands] = useState(candidaturas);
  const [selId, setSelId] = useState(candidaturas[0]?.id || null);
  const [ordenIA, setOrdenIA] = useState(false);
  const [panel, setPanel] = useState(false);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    setCands(candidaturas);
    setSelId((s) => (candidaturas.some((c) => c.id === s) ? s : candidaturas[0]?.id || null));
  }, [candidaturas]);

  const filas = useMemo(
    () => (ordenIA ? [...cands].sort((a, b) => (b.match_puntuacion ?? -1) - (a.match_puntuacion ?? -1)) : cands),
    [cands, ordenIA]
  );
  const sel = cands.find((c) => c.id === selId) || null;
  const comsSel = comentarios.filter((c) => c.candidatura_id === selId);

  if (!oferta) {
    return (
      <main className="apc-wrap" style={{ padding: '32px 32px 56px' }}>
        <p className="apc-vacio">Ahora mismo no tienes ofertas abiertas con candidatos compartidos.</p>
      </main>
    );
  }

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

  return (
    <main className="apc-wrap" style={{ padding: '28px 32px 56px', display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, borderBottom: '1px solid var(--rule)', alignItems: 'center' }}>
        {ofertas.map((o) => (
          <Link
            key={o.id}
            href={`${base}/empresa?oferta=${o.id}`}
            style={{ fontSize: 14, color: o.id === oferta.id ? 'var(--ink)' : 'var(--text)', fontWeight: o.id === oferta.id ? 500 : 400, borderBottom: o.id === oferta.id ? '2px solid var(--electric)' : '2px solid transparent', padding: '10px 16px' }}
          >
            {o.titulo} <span style={{ fontWeight: 300, color: 'var(--blue)' }}>{o.total}</span>
          </Link>
        ))}
        {oferta.puede_matching && cands.length > 0 && (
          <span style={{ marginLeft: 'auto', paddingBottom: 8 }}>
            <BotonMatching onClick={() => setPanel(true)} />
          </span>
        )}
      </div>
      {error && <div className="apc-error" role="alert">{error}</div>}

      {cands.length === 0 ? (
        <p className="apc-vacio">AP institute todavía no ha compartido candidatos de esta oferta. Te avisará por correo.</p>
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 32 }}>
          <div className="apc-tabla-caja" style={{ flex: '999 1 560px', minWidth: 0 }}>
            <table className="apc-tabla" style={{ minWidth: 680 }}>
              <thead>
                <tr>
                  <th>Candidato</th>
                  <th>Programa</th>
                  {oferta.puede_matching && <th>Encaje</th>}
                  {oferta.puede_cv && <th>CV</th>}
                  <th>Fase</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((c) => (
                  <tr key={c.id} className={`clic${c.id === selId ? ' sel' : ''}`} onClick={() => setSelId(c.id)}>
                    <td>
                      <button type="button" onClick={() => setSelId(c.id)} className="apc-ink" style={{ background: 'none', border: 0, padding: 0, fontFamily: 'inherit', fontSize: 14, fontWeight: 500, cursor: 'pointer', textAlign: 'left' }}>
                        {c.nombre}
                      </button>
                    </td>
                    <td className="apc-light">{c.programa || 'Sin indicar'}</td>
                    {oferta.puede_matching && (
                      <td style={{ fontSize: 20, fontWeight: 300, color: 'var(--navy)' }}>{c.match_puntuacion ?? <span className="apc-light" style={{ fontSize: 13, color: 'var(--text)' }}>Sin calcular</span>}</td>
                    )}
                    {oferta.puede_cv && (
                      <td onClick={(e) => e.stopPropagation()}>
                        {c.tieneCv ? <a href={`/api/careers/cv?candidatura=${c.id}`} target="_blank" rel="noopener" style={{ fontSize: 13 }}>Ver CV</a> : <span className="apc-light" style={{ fontSize: 13 }}>Sin CV</span>}
                      </td>
                    )}
                    <td onClick={(e) => e.stopPropagation()}>
                      {oferta.puede_fase ? (
                        <select
                          aria-label={`Fase de ${c.nombre}`}
                          value={c.fase}
                          onChange={(e) => mover(c.id, e.target.value)}
                          style={{ fontFamily: 'inherit', fontSize: 13, border: `1px solid ${c.id === selId ? 'var(--soft)' : 'var(--rule)'}`, borderRadius: 6, height: 34, padding: '0 8px', background: '#fff' }}
                        >
                          {FASES.map(([v, t]) => (
                            <option key={v} value={v}>{t}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="apc-light">{FASES.find(([v]) => v === c.fase)?.[1]}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {sel && (
            <aside style={{ flex: '1 1 340px', minWidth: 0, borderLeft: '1px solid var(--rule)', paddingLeft: 32, display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="apc-ink" style={{ fontSize: 20, fontWeight: 500 }}>{sel.nombre}</span>
                <span className="apc-light" style={{ fontSize: 13 }}>{[sel.titular, sel.programa].filter(Boolean).join('. ')}</span>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Link href={`${base}/candidatura/${sel.id}`} className="apc-btn">Ver perfil completo</Link>
                {oferta.puede_cv && sel.tieneCv && (
                  <a href={`/api/careers/cv?candidatura=${sel.id}`} target="_blank" rel="noopener" className="apc-btn-sec">Descargar CV</a>
                )}
              </div>
              {oferta.puede_matching && sel.match_puntuacion != null && (
                <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', borderTop: '1px solid var(--rule)', paddingTop: 14 }}>
                  <span style={{ fontSize: 36, fontWeight: 300, color: 'var(--navy)', lineHeight: 1 }}>{sel.match_puntuacion}</span>
                  <span className="apc-light" style={{ fontSize: 13 }}>{sel.match_motivo}</span>
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span className="apc-lab" style={{ borderBottom: '1px solid var(--ink)', paddingBottom: 10 }}>Comentarios</span>
                {comsSel.length === 0 && <p className="apc-light" style={{ fontSize: 13, padding: '12px 0' }}>Sin comentarios todavía.</p>}
                {comsSel.map((c) => (
                  <div key={c.id} style={{ padding: '14px 0', borderBottom: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span className="apc-ink" style={{ fontSize: 12, fontWeight: 500 }}>{c.autor}, {hace(c.created_at).toLowerCase()}</span>
                    <span className="apc-light" style={{ fontSize: 14, whiteSpace: 'pre-line' }}>{c.texto}</span>
                  </div>
                ))}
                {oferta.puede_comentar && (
                  <form onSubmit={comentar} style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 14 }}>
                    <label className="apc-campo">
                      Nuevo comentario
                      <textarea rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Lo verá el equipo de AP institute" />
                    </label>
                    <button type="submit" className="apc-btn-osc" style={{ alignSelf: 'flex-end' }} disabled={!texto.trim()}>Enviar</button>
                  </form>
                )}
              </div>
              <span className="apc-light" style={{ fontSize: 12 }}>
                Solo ves los candidatos que AP institute comparte contigo. Tu acceso termina cuando se cierra la oferta.
              </span>
            </aside>
          )}
        </div>
      )}

      {panel && (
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
    </main>
  );
}
