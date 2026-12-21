'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

/**
 * Novedades del asunto (rediseño del 21-12-2026): lo último que ha pasado
 * en los asuntos del proyecto (project_events), sin tener que hacer nada.
 * onCargadas pasa la lista al dossier.
 */

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function fechaCorta(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hoy = new Date();
  if (d.toDateString() === hoy.toDateString()) return 'Hoy';
  return `${d.getDate()} ${MESES[d.getMonth()]}`;
}

export default function NovedadesProyecto({ projectId, onCargadas }) {
  const [eventos, setEventos] = useState(null);

  useEffect(() => {
    let vivo = true;
    createClient()
      .from('project_events')
      .select('event_id, title, detail, kind, occurred_at, estado')
      .eq('project_id', projectId)
      .order('occurred_at', { ascending: false })
      .limit(8)
      .then(({ data }) => {
        if (!vivo) return;
        setEventos(data || []);
        onCargadas?.(data || []);
      });
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  return (
    <section className="pj-card">
      <div className="pj-card-cab">
        <h2>Novedades del asunto</h2>
        <i className="ti ti-bell" aria-hidden="true" style={{ color: '#6d5aef', fontSize: 17 }}></i>
      </div>
      {eventos === null ? (
        <div className="spinner"></div>
      ) : eventos.length === 0 ? (
        <p className="pj-vacio">Cuando haya movimiento en los asuntos del proyecto, aparecerá aquí.</p>
      ) : (
        eventos.map((e, i) => (
          <div key={`${e.event_id}-${i}`} className="pj-novedad">
            <span className="pj-novedad-fecha">{fechaCorta(e.occurred_at)}</span>
            <div>
              <span className="pj-novedad-t">
                {e.estado === 'nuevo' && <span className="pj-punto-nuevo" aria-label="Nueva"></span>}
                {e.title}
              </span>
              {e.detail && <span className="pj-novedad-d">{e.detail}</span>}
            </div>
          </div>
        ))
      )}
    </section>
  );
}
