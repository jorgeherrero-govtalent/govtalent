'use client';

import { useEffect, useRef, useState } from 'react';
import { CabeceraLanding, PieLanding } from '../../landing/LandingClient';
import '../../landing/landing.css';
import './sectores.css';

const DEMO = 'mailto:hola@govtalent.app?subject=Solicitud%20de%20demo%20de%20GovTalent';

// Ventana de navegador igual que las de la portada: pestaña con el imagotipo
// y siempre govtalent.app en la barra.
function Navegador({ video, poster, etiqueta }) {
  return (
    <div className="gs-win">
      <div className="gs-tabs">
        <span className="gs-dots"><i></i><i></i><i></i></span>
        <div className="gs-tab">
          <img src="/govtalent-isotipo.svg" alt="" />
          <span>GovTalent</span>
          <em>×</em>
        </div>
        <span className="gs-plus">+</span>
      </div>
      <div className="gs-bar">
        <span className="gs-nav" aria-hidden="true">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#6a6779" strokeWidth="2" strokeLinecap="round"><path d="M15 18l-6-6 6-6" /></svg>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#6a6779" strokeWidth="2" strokeLinecap="round"><path d="M9 18l6-6-6-6" /></svg>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#6a6779" strokeWidth="2" strokeLinecap="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5" /></svg>
        </span>
        <div className="gs-url">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6a6779" strokeWidth="2.2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          <span>govtalent.app</span>
        </div>
        <img className="gs-chrome" src="/landing/v2/chrome.png" alt="" />
        <span className="gs-avatar" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="#8a8797"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z" /></svg>
        </span>
      </div>
      <video src={video} poster={poster} autoPlay muted loop playsInline preload="metadata" aria-label={etiqueta} />
    </div>
  );
}

// Bloque de órganos y decisores, animado como el del Directorio de la portada:
// el buscador escribe cada sugerencia, la lista de instituciones se va
// resaltando y los puestos del filtro cambian.
function useReloj() {
  const [t, setT] = useState(0);
  const [quieto, setQuieto] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq && mq.matches) {
      setQuieto(true);
      return undefined;
    }
    const iv = setInterval(() => setT((x) => x + 1), 70);
    return () => clearInterval(iv);
  }, []);
  return [t, quieto];
}

// Palabra que va cambiando al final de un título (empresa, cliente…).
function Rotativo({ palabras }) {
  const [t, quieto] = useReloj();
  const i = quieto ? 0 : Math.floor(t / 30) % palabras.length;
  return (
    <span className="gs-rot" key={i}>
      {palabras[i]}
    </span>
  );
}

function Decisores({ s }) {
  const [t, quieto] = useReloj();
  const Q = s.sugerencias;
  const per = 90;
  const qi = quieto ? 0 : Math.floor(t / per) % Q.length;
  const k = t % per;
  const escrito = quieto ? Q[0] : Q[qi].slice(0, Math.min(Q[qi].length, k * 2));
  const hl = quieto ? 0 : k * 2 >= Q[qi].length ? qi : -1;
  const ii = quieto ? 0 : Math.floor(t / 35) % s.instituciones.length;
  const n = quieto ? 2 : 1 + (Math.floor(t / 28) % 3);
  const off = quieto ? 0 : (Math.floor(t / 84) * 3) % s.puestos.length;
  const puestos = Array.from({ length: n }, (_, j) => s.puestos[(off + j) % s.puestos.length]);

  return (
    <section className="gs-dir" id="decisores">
      <div className="gs-dgrid">
        <div className="gs-dtxt">
          <span className="l-eyebrow l-ew gs-eb">Órganos, empresas y decisores</span>
          <h2>{s.h2}</h2>
          <p className="gs-sub">{s.texto}</p>
          <hr />
          <ul className="gs-chk">
            {s.claves.map((c) => (
              <li key={c}>
                <span aria-hidden="true">✓</span>
                {c}
              </li>
            ))}
          </ul>
        </div>
        <div className="gs-dvis" aria-hidden="true">
          <div className="gs-fp">
            <div className="gs-fph">
              <b>Filtros</b>
              <span className="gs-nb">{n}</span>
              <em>Borrar</em>
            </div>
            <div className="gs-fs">
              <b>Puesto <i>•</i></b>
              <div className="gs-inp">Buscar puesto</div>
              <div className="gs-chips">
                {puestos.map((p) => (
                  <span key={p}>{p} ×</span>
                ))}
              </div>
            </div>
            <div className="gs-fs">
              <b>Institución</b>
              <div className="gs-inp">Buscar institución</div>
              <div className="gs-il">
                {s.instituciones.map((it, i) => (
                  <div key={it.nombre} className={'gs-it' + (i === ii ? ' on' : '')}>
                    <img src={it.icono} alt="" />
                    <div>
                      <b>{it.nombre}</b>
                      <span>{it.detalle}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="gs-dsrch" aria-hidden="true">
          <div className="gs-sb">
            <div className="gs-q">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8a8797" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              <span>{escrito}</span>
              <span className="gs-caret"></span>
            </div>
            {Q.map((q, i) => (
              <div key={q} className={'gs-sg' + (i === hl ? ' on' : '')}>{q}</div>
            ))}
          </div>
        </div>
        <div className="gs-drows" aria-hidden="true">
          {s.filas.map((f, i) => (
            <div key={i} className="gs-rw">
              <div className={'gs-mq' + (i % 2 ? ' gs-mq-r' : '')}>
                {[...f, ...f, ...f, ...f].map((c, j) => (
                  <span key={j} className="gs-pc">
                    <b>{c.org}</b>
                    <em>{c.cargo}</em>×
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function SectorLanding({ sector: s, miga = 'Sectores' }) {
  const raiz = useRef(null);
  // React no escribe el atributo muted en el HTML; sin él, el navegador no
  // reproduce solos los vídeos.
  useEffect(() => {
    raiz.current?.querySelectorAll('video').forEach((v) => {
      v.muted = true;
      const p = v.play && v.play();
      if (p && p.catch) p.catch(() => {});
    });
  }, []);

  return (
    <div className="gtl gts" ref={raiz}>
      <CabeceraLanding />
      <main className="l-wrap">
        <section className="gs-hero">
          <div className="gs-htxt">
            <nav className="gs-miga" aria-label="Ruta">
              <span className="gs-miga-bar" aria-hidden="true"></span>
              <span>{miga}</span>
              <svg className="gs-miga-chev" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
              <span>{s.nombre}</span>
            </nav>
            <h1>{s.h1}</h1>
            <p className="gs-sub">{s.sub}</p>
            <div className="gs-btns">
              <a className="l-btn l-btn-p gs-bt" href={DEMO}>Solicitar demo</a>
              <a className="l-btn l-btn-s gs-bt" href="/login">Iniciar sesión</a>
            </div>
            <p className="gs-fast">
              <span className="gs-pulse" aria-hidden="true"></span>
              <span>
                {s.rapido || `Tu lista de decisores de ${s.palabra},`} <b>en menos de 1 minuto</b>. Describe a quién buscas y el AI Finder hace el resto.
              </span>
            </p>
          </div>
          <div className="gs-hvis">
            <div className="gs-photo">
              <img src={`/landing/sectores/foto-${s.clave}.jpg`} alt="" />
            </div>
            <Navegador
              video={`/landing/sectores/ai-finder-${s.clave}.mp4`}
              poster={`/landing/sectores/ai-finder-${s.clave}-poster.jpg`}
              etiqueta={`AI Finder buscando decisores de ${s.palabra}`}
            />
          </div>
        </section>

        <Decisores s={s} />

        {s.monitorizacion ? (
          <section className="gs-split" id="monitorizacion">
            <div>
              <span className="l-eyebrow l-ew gs-eb">{s.monitorizacionEyebrow || 'Seguimiento legislativo'}</span>
              <h2>{s.monitorizacionTitulo || s.bloqueTitulo || `Lo que se tramita en ${s.palabra}, en cuanto se mueve`}{s.bloqueRotativo ? <> <Rotativo palabras={s.bloqueRotativo} /></> : null}</h2>
              <p className="gs-sub">{s.monitorizacion}</p>
            </div>
            <Navegador
              video={`/landing/sectores/${s.videoBloque || `monitorizacion-${s.clave}`}.mp4`}
              poster={`/landing/sectores/${s.videoBloque || `monitorizacion-${s.clave}`}-poster.jpg`}
              etiqueta={`Seguimiento legislativo de ${s.palabra} con el AI Agent de GovTalent`}
            />
          </section>
        ) : (
          <section className="gs-split" id="licitaciones">
            <div>
              <span className="l-eyebrow l-ew gs-eb">Licitaciones</span>
              <h2>{s.bloqueTitulo || `Las licitaciones de ${s.palabra}, en cuanto se publican`}</h2>
              <p className="gs-sub">{s.licitaciones}</p>
            </div>
            <Navegador
              video={`/landing/sectores/${s.videoBloque || `licitaciones-${s.clave}`}.mp4`}
              poster={`/landing/sectores/${s.videoBloque || `licitaciones-${s.clave}`}-poster.jpg`}
              etiqueta={`Licitaciones de ${s.palabra} en GovTalent`}
            />
          </section>
        )}

        <section className="gs-ctas">
          <div className="gs-ctab">
            <div className="gs-ctat">
              <span className="l-eyebrow l-ew gs-eb gs-eb-lt">Para equipos de asuntos públicos y ventas B2G</span>
              <h2>{s.ctaTitulo || `Encuentra a quien decide en ${s.palabra}.`}</h2>
              <p>
                {s.ctaTexto || `Cargos, organismos y ${s.monitorizacion ? 'normativa' : 'licitaciones'} del sector, en un solo lugar.`} Solicita una demo y comprueba en unos minutos{' '}
                <span>lo que GovTalent puede hacer por tu equipo</span>.
              </p>
              <div className="gs-btns">
                <a className="l-btn gs-bt gs-bt-w" href={DEMO}>Solicitar demo</a>
                <a className="l-btn gs-bt gs-bt-o" href="/login">Iniciar sesión</a>
              </div>
            </div>
            <div className="gs-ctap">
              <img src={`/landing/sectores/cta-${s.clave}.jpg`} alt="" />
            </div>
          </div>
        </section>
      </main>
      <PieLanding />
    </div>
  );
}
