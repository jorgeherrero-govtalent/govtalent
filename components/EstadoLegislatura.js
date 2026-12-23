'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { LEGISLATURA } from '@/lib/legislatura';

/**
 * Aviso de principio de legislatura, encima de las pestañas del Congreso.
 *
 * Se decide con lo que hay en la base, no con una fecha:
 *   - la vigente en la base aún es la anterior: faltan por cargar los diputados
 *   - ya es la nueva, pero sin grupos: se dice que están por constituirse
 *   - con grupos: no se pinta nada
 */
export default function EstadoLegislatura() {
  const [estado, setEstado] = useState(null);

  useEffect(() => {
    let vivo = true;
    const supabase = createClient();
    Promise.all([
      supabase.from('legislatures').select('code').eq('active', true).limit(1).maybeSingle(),
      supabase.from('parliamentary_groups').select('id', { count: 'exact', head: true }).eq('active', true),
    ]).then(([leg, grupos]) => {
      // Ante un fallo de lectura no se afirma nada.
      if (!vivo || leg.error || grupos.error || !leg.data) return;
      if (leg.data.code !== LEGISLATURA.romana) setEstado({ anterior: leg.data.code });
      else if (grupos.count === 0) setEstado({ anterior: null });
    });
    return () => {
      vivo = false;
    };
  }, []);

  if (!estado) return null;
  return (
    <div className="card" style={{ padding: 16, marginBottom: 14 }}>
      <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 4 }}>
        {estado.anterior ? `Cargando la ${LEGISLATURA.romana} Legislatura` : `Ya puedes ver los diputados de la ${LEGISLATURA.romana} Legislatura`}
      </div>
      <p style={{ margin: 0, fontSize: 12.5, color: '#6b6860', lineHeight: 1.55 }}>
        {estado.anterior
          ? `Los datos que ves son todavía de la ${estado.anterior} Legislatura. Los nuevos diputados se cargarán en las próximas horas.`
          : 'Los grupos parlamentarios y las comisiones se cargarán en cuanto se constituyan y el Congreso los publique.'}
      </p>
    </div>
  );
}
