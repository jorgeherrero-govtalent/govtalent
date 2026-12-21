'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { toast } from '@/lib/toast';
import ActorAvatar from '@/components/ActorAvatar';
import { posicionLabel } from '@/lib/proyectos';
import { influenciaLabel } from '@/lib/dossier';

/**
 * Actores de un proyecto fuera del mapa (rediseño del 21-12-2026):
 *
 *   modo 'pesan': «Los que más pesan», los cinco de más influencia, con
 *     su posición y si el directorio tiene su correo y su teléfono.
 *   modo 'tabla': todos, con posición, influencia, contacto y una nota
 *     corta (project_actors.proxima_accion) que se edita en la celda.
 *
 * Se pone al día con el mapa por el evento gt-actores (MapaActores).
 * Los contactos salen de api/proyectos/contactos y se comparten entre las
 * dos vistas y el dossier con onContactos.
 */

const SELECT = 'id, nombre, descripcion, kind, ref_id, imagen, es_propio, posicion, influencia, relacion, proxima_accion';

export function Posicion({ posicion }) {
  const p = posicionLabel(posicion);
  const fondo = { 'A favor': '#efecfd', Neutral: '#f1f0ec', 'En contra': '#fdf0e3' }[p];
  const texto = { 'A favor': '#4b3cc4', Neutral: '#57534e', 'En contra': '#9a4b07' }[p];
  return (
    <span className="pj-pos" style={{ background: fondo, color: texto }}>
      {p}
    </span>
  );
}

export function useActoresProyecto(projectId) {
  const [actores, setActores] = useState(null);
  const [contactos, setContactos] = useState({});

  useEffect(() => {
    let vivo = true;
    const supabase = createClient();
    supabase
      .from('project_actors')
      .select(SELECT)
      .eq('project_id', projectId)
      .order('created_at')
      .then(({ data }) => vivo && setActores(data || []));
    fetch(`/api/proyectos/contactos?p=${projectId}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => vivo && j?.contactos && setContactos(j.contactos))
      .catch(() => {});
    const alCambiar = (e) => {
      if (e.detail?.projectId !== projectId) return;
      setActores((prev) => {
        const notas = Object.fromEntries((prev || []).map((a) => [a.id, a.proxima_accion]));
        return e.detail.actores.map((a) => ({ ...a, proxima_accion: a.id in notas ? notas[a.id] : a.proxima_accion }));
      });
      // Uno nuevo del directorio puede traer contacto: se vuelve a pedir.
      fetch(`/api/proyectos/contactos?p=${projectId}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => vivo && j?.contactos && setContactos(j.contactos))
        .catch(() => {});
    };
    window.addEventListener('gt-actores', alCambiar);
    return () => {
      vivo = false;
      window.removeEventListener('gt-actores', alCambiar);
    };
  }, [projectId]);

  return { actores, setActores, contactos };
}

function Contacto({ c }) {
  return (
    <span className="pj-contacto" aria-label={c ? 'Con contacto en el directorio' : 'Sin contacto en el directorio'}>
      <i className="ti ti-mail" style={{ color: c?.email ? '#6d5aef' : '#c9c7bd' }} title={c?.email || 'Sin correo'}></i>
      <i className="ti ti-phone" style={{ color: c?.telefono ? '#6d5aef' : '#c9c7bd' }} title={c?.telefono || 'Sin teléfono'}></i>
    </span>
  );
}

export function LosQueMasPesan({ actores, contactos, onVerTodos }) {
  const top = useMemo(
    () => [...(actores || [])].sort((a, b) => (Number(b.influencia) || 50) - (Number(a.influencia) || 50)).slice(0, 5),
    [actores]
  );
  return (
    <section className="pj-card pj-pesan">
      <div className="pj-card-cab">
        <h2>Los que más pesan</h2>
        {actores?.length > 5 && (
          <button type="button" className="pj-link" onClick={onVerTodos}>
            Ver los {actores.length}
          </button>
        )}
      </div>
      {actores === null ? (
        <div className="spinner"></div>
      ) : top.length === 0 ? (
        <p className="pj-vacio">Añade actores al mapa para ver aquí quién decide.</p>
      ) : (
        top.map((a) => (
          <div key={a.id} className="pj-pesa">
            <ActorAvatar actor={a} size={32} />
            <div className="pj-pesa-txt">
              <b>{a.nombre}</b>
              {a.descripcion && <span>{a.descripcion}</span>}
            </div>
            <Posicion posicion={a.posicion} />
            <Contacto c={contactos[a.id]} />
          </div>
        ))
      )}
    </section>
  );
}

export function TablaActores({ actores, setActores, contactos, limite = null }) {
  const [editando, setEditando] = useState(null);
  const lista = useMemo(
    () => {
      const l = [...(actores || [])].sort((a, b) => (Number(b.influencia) || 50) - (Number(a.influencia) || 50));
      return limite ? l.slice(0, limite) : l;
    },
    [actores, limite]
  );

  async function guardarNota(a, texto) {
    setEditando(null);
    const v = texto.trim().slice(0, 140) || null;
    if (v === (a.proxima_accion || null)) return;
    setActores((prev) => prev.map((x) => (x.id === a.id ? { ...x, proxima_accion: v } : x)));
    const { error } = await createClient().from('project_actors').update({ proxima_accion: v }).eq('id', a.id);
    if (error) toast('No se ha podido guardar la nota');
  }

  if (actores === null) return <div className="spinner"></div>;
  if (lista.length === 0) return <p className="pj-vacio">Todavía no hay actores en este proyecto.</p>;

  return (
    <div className="pj-tabla-caja">
      <table className="pj-tabla">
        <thead>
          <tr>
            <th scope="col">Nombre</th>
            <th scope="col">Posición</th>
            <th scope="col">Influencia</th>
            <th scope="col">Contacto</th>
            <th scope="col">Nota</th>
          </tr>
        </thead>
        <tbody>
          {lista.map((a) => {
            const c = contactos[a.id];
            return (
              <tr key={a.id}>
                <td>
                  <span className="pj-actor">
                    <ActorAvatar actor={a} size={28} />
                    <span>
                      <b>{a.nombre}</b>
                      {a.descripcion && <small>{a.descripcion}</small>}
                    </span>
                  </span>
                </td>
                <td>
                  <Posicion posicion={a.posicion} />
                </td>
                <td>{influenciaLabel(a.influencia)}</td>
                <td className="pj-celda-contacto">
                  {c?.email ? (
                    <a href={`mailto:${c.email}`}>{c.email}</a>
                  ) : c?.telefono ? (
                    <span>{c.telefono}</span>
                  ) : (
                    <span style={{ color: '#a8a49c' }}>Sin contacto</span>
                  )}
                </td>
                <td className="pj-celda-nota">
                  {editando === a.id ? (
                    <input
                      autoFocus
                      defaultValue={a.proxima_accion || ''}
                      maxLength={140}
                      aria-label={`Nota sobre ${a.nombre}`}
                      onBlur={(e) => guardarNota(a, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                        if (e.key === 'Escape') setEditando(null);
                      }}
                    />
                  ) : (
                    <button type="button" onClick={() => setEditando(a.id)} className={a.proxima_accion ? '' : 'vacia'}>
                      {a.proxima_accion || 'Añadir nota'}
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

