'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FASES } from '@/lib/careers/config';
import { api, fecha, hace } from '../_lib/cliente';
import Cabecera from './Cabecera';
import PerfilFicha, { CabeceraPerfil } from './PerfilFicha';

/**
 * Ficha de un candidato en una oferta, para el administrador y para la
 * empresa (maqueta «Empresa: perfil de un candidato»). Lo que se ve en
 * la columna derecha depende de los permisos de la oferta.
 */
export default function FichaCandidatura({ cabecera, perfil, candidatura, oferta, comentarios, permisos, volver }) {
  const router = useRouter();
  const [fase, setFase] = useState(candidatura.fase);
  const [compartida, setCompartida] = useState(candidatura.compartida);
  const [notas, setNotas] = useState(candidatura.notas_internas || '');
  const [notasEstado, setNotasEstado] = useState('');
  const [texto, setTexto] = useState('');
  const [error, setError] = useState('');
  const [calculando, setCalculando] = useState(false);
  useEffect(() => setFase(candidatura.fase), [candidatura.fase]);

  async function patch(body) {
    setError('');
    try {
      await api(`/candidaturas/${candidatura.id}`, { method: 'PATCH', body });
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  }
  async function comentar(e) {
    e.preventDefault();
    if (!texto.trim()) return;
    try {
      await api(`/candidaturas/${candidatura.id}/comentarios`, { method: 'POST', body: { texto } });
      setTexto('');
      router.refresh();
    } catch (err) {
      setError(err.message);
    }
  }
  async function recalcular() {
    setCalculando(true);
    setError('');
    try {
      await api('/matching', { method: 'POST', body: { ofertaId: oferta.id, ambito: 'inscritos' } });
      router.refresh();
    } catch (err) {
      setError(err.message);
    }
    setCalculando(false);
  }

  const u = perfil.usuario;
  const linkedin = u.linkedin_url || perfil.candidato?.linkedin_url;
  const aside = (
    <>
      <div className="apc-tech" style={{ borderRadius: 10, padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span className="apc-lab-osc">{oferta.titulo}</span>
        {permisos.fase ? (
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: 'var(--pale)' }}>
            Fase
            <select
              value={fase}
              onChange={async (e) => {
                const v = e.target.value;
                const antes = fase;
                setFase(v);
                if (!(await patch({ fase: v }))) setFase(antes);
              }}
              style={{ fontFamily: 'inherit', fontSize: 14, border: 0, borderRadius: 6, height: 42, padding: '0 10px', color: 'var(--ink)' }}
            >
              {FASES.map(([v, t]) => (
                <option key={v} value={v}>{t}</option>
              ))}
            </select>
          </label>
        ) : (
          <span style={{ fontSize: 15 }}>{FASES.find(([v]) => v === fase)?.[1]}</span>
        )}
        <span className="apc-light" style={{ fontSize: 12, color: 'var(--pale)' }}>Inscripción del {fecha(candidatura.created_at)}</span>
        {permisos.esAdmin && (
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#fff', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={compartida}
              onChange={async (e) => {
                const v = e.target.checked;
                setCompartida(v);
                if (!(await patch({ compartida: v }))) setCompartida(!v);
              }}
              style={{ width: 18, height: 18, accentColor: '#2A4EEF' }}
            />
            Compartida con la empresa
          </label>
        )}
      </div>

      {error && <div className="apc-error" role="alert">{error}</div>}

      {permisos.matching && (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="apc-cab-seccion">
            <span className="apc-lab">Matching con IA</span>
            <button type="button" className="apc-enlace" style={{ fontSize: 13 }} onClick={recalcular} disabled={calculando}>
              {calculando ? 'Calculando...' : candidatura.match_puntuacion != null ? 'Recalcular' : 'Calcular'}
            </button>
          </div>
          {candidatura.match_puntuacion != null ? (
            <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', padding: '14px 0', borderBottom: '1px solid var(--rule)' }}>
              <span style={{ fontSize: 40, fontWeight: 300, color: 'var(--navy)', lineHeight: 1 }}>{candidatura.match_puntuacion}</span>
              <span className="apc-light" style={{ fontSize: 13 }}>{candidatura.match_motivo}</span>
            </div>
          ) : (
            <p className="apc-light" style={{ fontSize: 13, padding: '12px 0' }}>Todavía no se ha calculado el encaje.</p>
          )}
        </div>
      )}

      {permisos.contacto && (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span className="apc-lab" style={{ borderBottom: '1px solid var(--ink)', paddingBottom: 10 }}>Contacto</span>
          {u.email && (
            <div className="apc-kv"><span>Correo</span><a href={`mailto:${u.email}`} style={{ whiteSpace: 'nowrap' }}>{u.email}</a></div>
          )}
          <div className="apc-kv"><span>Teléfono</span><span>{u.phone || 'Sin indicar'}</span></div>
          <div className="apc-kv">
            <span>LinkedIn</span>
            {linkedin ? <a href={linkedin} target="_blank" rel="noopener noreferrer">Ver perfil</a> : <span>Sin indicar</span>}
          </div>
        </div>
      )}

      {candidatura.carta && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span className="apc-lab" style={{ borderBottom: '1px solid var(--ink)', paddingBottom: 10 }}>Carta de presentación</span>
          <p className="apc-light" style={{ fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-line' }}>{candidatura.carta}</p>
        </div>
      )}

      {(permisos.comentar || comentarios.length > 0) && (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span className="apc-lab" style={{ borderBottom: '1px solid var(--ink)', paddingBottom: 10 }}>
            {permisos.esAdmin ? 'Comentarios con la empresa' : 'Comentarios para AP institute'}
          </span>
          {comentarios.map((c) => (
            <div key={c.id} style={{ padding: '14px 0', borderBottom: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="apc-ink" style={{ fontSize: 12, fontWeight: 500 }}>{c.autor}, {hace(c.created_at).toLowerCase()}</span>
              <span className="apc-light" style={{ fontSize: 14, whiteSpace: 'pre-line' }}>{c.texto}</span>
            </div>
          ))}
          {permisos.comentar && (
            <form onSubmit={comentar} style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 14 }}>
              <label className="apc-campo">
                Nuevo comentario
                <textarea rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={permisos.esAdmin ? 'Lo verá la empresa' : 'Lo verá el equipo de AP institute'} />
              </label>
              <button type="submit" className="apc-btn" style={{ alignSelf: 'flex-end' }} disabled={!texto.trim()}>Enviar</button>
            </form>
          )}
        </div>
      )}

      {permisos.esAdmin && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span className="apc-lab" style={{ borderBottom: '1px solid var(--ink)', paddingBottom: 10 }}>Notas internas</span>
          <textarea
            rows={4}
            value={notas}
            onChange={(e) => {
              setNotas(e.target.value);
              setNotasEstado('');
            }}
            onBlur={async () => {
              if (notas !== (candidatura.notas_internas || '') && (await patch({ notas_internas: notas }))) setNotasEstado('Guardadas');
            }}
            aria-label="Notas internas"
            className="apc-filtro"
            style={{ height: 'auto', padding: '10px 12px', fontSize: 14, lineHeight: 1.5 }}
          />
          <span className="apc-ayuda">{notasEstado || 'Se guardan al salir del campo. Solo las ve AP institute.'}</span>
        </div>
      )}
    </>
  );

  return (
    <>
      <Cabecera {...cabecera}>
        <CabeceraPerfil
          perfil={perfil}
          volver={
            <Link href={volver} style={{ flexBasis: '100%', fontSize: 13, color: 'var(--pale)' }}>
              ← {permisos.esAdmin ? 'Volver al tablero' : 'Candidatos compartidos'}
            </Link>
          }
          acciones={
            permisos.cv && candidatura.tieneCv ? (
              <a href={`/api/careers/cv?candidatura=${candidatura.id}`} target="_blank" rel="noopener" className="apc-btn-blanco">
                Descargar CV
              </a>
            ) : null
          }
        />
      </Cabecera>
      <PerfilFicha perfil={perfil} aside={aside} />
    </>
  );
}
