'use client';

import { useEffect, useState } from 'react';

/**
 * La herramienta trabajando: anillo que gira con un icono que late, el paso
 * en curso y «Detener». Para verificar y buscar un correo (19-12-2026), con
 * el mismo aspecto que «Buscar personas». Estilos: .gt-curso en globals.css.
 */
export default function EnCurso({ pasos, icono = 'ti-sparkles', nota = null, onDetener = null, deteniendo = false, grande = false }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => Math.min(n + 1, pasos.length - 1)), 3200);
    return () => clearInterval(t);
  }, [pasos.length]);
  return (
    <span className={`gt-curso${grande ? ' grande' : ''}`}>
      <span className="gt-orbita" aria-hidden="true">
        <i className={`ti ${icono}`} />
      </span>
      <span className="gt-curso-txt" role="status">
        <span key={i} className="gt-brillo">{deteniendo ? 'Deteniendo' : pasos[i]}</span>
        {nota && <small>{nota}</small>}
      </span>
      {onDetener && (
        <button type="button" className="gt-detener" onClick={onDetener} disabled={deteniendo}>
          <span className="gt-cuadro" aria-hidden="true" /> Detener
        </button>
      )}
    </span>
  );
}
