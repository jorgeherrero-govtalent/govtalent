'use client';

import { useEffect } from 'react';
import { createPortal } from 'react-dom';

/**
 * Ventana de AP Careers: cabecera con el degradado, X de cierre arriba a
 * la derecha y portal a document.body (si no, un transform de un
 * antecesor la recorta). Escape también cierra.
 */
export default function Modal({ etiqueta, titulo, subtitulo, onCerrar, children, ancho = 640 }) {
  useEffect(() => {
    const tecla = (e) => e.key === 'Escape' && onCerrar();
    document.addEventListener('keydown', tecla);
    const previo = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', tecla);
      document.body.style.overflow = previo;
    };
  }, [onCerrar]);

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="apc apc-portal">
      <div className="apc-velo" onClick={(e) => e.target === e.currentTarget && onCerrar()}>
        <div className="apc-modal" role="dialog" aria-modal="true" aria-label={titulo} style={{ width: ancho }}>
          <div className="apc-modal-cab apc-tech">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
              {etiqueta && <span className="apc-lab-osc">{etiqueta}</span>}
              <h2 style={{ fontSize: 22, color: '#fff' }}>{titulo}</h2>
              {subtitulo && <span className="apc-light" style={{ fontSize: 13, color: 'var(--pale)' }}>{subtitulo}</span>}
            </div>
            <button type="button" className="apc-cerrar" aria-label="Cerrar" onClick={onCerrar}>×</button>
          </div>
          <div className="apc-modal-cuerpo">{children}</div>
        </div>
      </div>
    </div>,
    document.body
  );
}
