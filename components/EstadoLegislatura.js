'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { LEGISLATURA, CONSTITUCION_CORTES } from '@/lib/legislatura';

/**
 * Cortes disueltas (lib/legislatura.js): el aviso de cambio de legislatura
 * y el estado del mandato de cada diputado.
 *
 * Con las Cortes disueltas solo siguen en funciones los miembros de la
 * Diputación Permanente; el resto de diputados de la XV tiene el mandato
 * concluido. Cuando LEGISLATURA.disuelta vuelva a null, todo esto deja de
 * pintarse solo.
 */

export const DISUELTA = !!LEGISLATURA.disuelta;
export const FECHA_DISOLUCION = LEGISLATURA.disuelta ? LEGISLATURA.disuelta.split('-').reverse().join('/') : null;
const MORADO = '#6d5aef';

let promesa = null;
/** Ids de los diputados de la Diputación Permanente (se pide una vez). */
export function pedirDiputacionPermanente() {
  if (!promesa) {
    const supabase = createClient();
    promesa = supabase
      .from('es_committee_people')
      .select('deputy_id')
      .eq('committee_name', 'Diputación Permanente')
      .eq('legislature_code', LEGISLATURA.romana)
      .not('deputy_id', 'is', null)
      .then(({ data }) => new Set((data || []).map((x) => x.deputy_id)))
      .catch(() => new Set());
  }
  return promesa;
}

export function useDiputacionPermanente() {
  const [ids, setIds] = useState(null);
  useEffect(() => {
    if (!DISUELTA) return;
    let vivo = true;
    pedirDiputacionPermanente().then((s) => vivo && setIds(s));
    return () => {
      vivo = false;
    };
  }, []);
  return ids;
}

/** «En funciones» / «Mandato concluido», en una fila o en la ficha. */
export function EstadoDiputado({ enFunciones, largo = false }) {
  if (!DISUELTA || enFunciones === null || enFunciones === undefined) return null;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: largo ? 12.5 : 11.5, color: enFunciones ? '#3d3a35' : '#8b8780' }}>
      <span style={{ width: 7, height: 7, borderRadius: '50%', background: enFunciones ? MORADO : '#c9c6bf', flexShrink: 0 }} aria-hidden="true"></span>
      {largo
        ? enFunciones
          ? 'En funciones en la Diputación Permanente hasta la constitución de las nuevas Cortes'
          : `Mandato concluido con la disolución de las Cortes (${FECHA_DISOLUCION})`
        : enFunciones
          ? 'En funciones'
          : 'Mandato concluido'}
    </span>
  );
}

/**
 * El aviso de cambio de legislatura, encima de las pestañas del Congreso
 * (maqueta A, 23-12-2026). El texto vale antes y después de la sesión
 * constitutiva: lo que se ve es la legislatura anterior hasta que se carga
 * la nueva y LEGISLATURA.disuelta vuelve a null.
 */
export default function EstadoLegislatura() {
  if (!DISUELTA) return null;
  return (
    <div className="card" style={{ padding: 16, marginBottom: 14 }}>
      <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 4 }}>
        Las nuevas Cortes se constituyen el {CONSTITUCION_CORTES.fecha.split('-').reverse().join('/')}
      </div>
      <p style={{ margin: 0, fontSize: 12.5, color: '#6b6860', lineHeight: 1.55 }}>
        Los datos que ves son de la {LEGISLATURA.romana} Legislatura. Los diputados de la {CONSTITUCION_CORTES.romana} se cargarán en cuanto el
        Congreso los publique; los grupos y las comisiones, cuando se constituyan.
      </p>
    </div>
  );
}
