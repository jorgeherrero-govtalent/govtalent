'use client';

import { useEffect, useState } from 'react';
import CampoBusqueda from '@/components/CampoBusqueda';

// Desplegable multi-selección para la barra superior. Comparte estilo con
// FilterableHeader pero vive fuera de la tabla.
export default function FiltroBarra({ icono, label, values, selected, onApply }) {
  const [abierto, setAbierto] = useState(false);
  const [draft, setDraft] = useState(selected);
  const [busqueda, setBusqueda] = useState('');

  useEffect(() => {
    if (abierto) {
      setDraft(new Set(selected));
      setBusqueda('');
    }
  }, [abierto]); // eslint-disable-line react-hooks/exhaustive-deps

  const visibles = (values || []).filter((v) =>
    v.label.toLowerCase().includes(busqueda.toLowerCase())
  );

  return (
    <div style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        className={`gt-filtro${selected.size > 0 ? ' on' : ''}`}
      >
        <i className={`ti ${icono}`} style={{ fontSize: 15, color: '#a8a79c' }}></i>
        {label}
        {selected.size > 0 && (
          <span
            style={{
              background: '#eeecfd',
              color: '#6d5aef',
              borderRadius: 20,
              padding: '1px 7px',
              fontSize: 11,
              fontWeight: 700,
            }}
          >
            {selected.size}
          </span>
        )}
        <i className="ti ti-chevron-down" style={{ fontSize: 14, color: '#a8a79c' }}></i>
      </button>

      {abierto && (
        <>
          <div onClick={() => setAbierto(false)} style={{ position: 'fixed', inset: 0, zIndex: 300 }}></div>
          <div
            style={{
              position: 'absolute',
              top: 'calc(100% + 6px)',
              left: 0,
              zIndex: 301,
              width: 280,
              background: '#fff',
              borderRadius: 12,
              boxShadow: '0 8px 28px rgba(0,0,0,.15)',
              border: '.5px solid #e0dfd8',
              overflow: 'hidden',
            }}
          >
            <div style={{ padding: 10, borderBottom: '.5px solid #e0dfd8' }}>
              <CampoBusqueda atajo={false} autoFocus placeholder={`Buscar ${label.toLowerCase()}...`} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
              <div style={{ display: 'flex', gap: 10, marginTop: 6, fontSize: 11 }}>
                <button
                  type="button"
                  onClick={() => setDraft(new Set(values.map((v) => v.value)))}
                  style={{ background: 'none', border: 'none', color: '#1a1a18', cursor: 'pointer', padding: 0 }}
                >
                  Seleccionar todos
                </button>
                <button
                  type="button"
                  onClick={() => setDraft(new Set())}
                  style={{ background: 'none', border: 'none', color: '#999', cursor: 'pointer', padding: 0 }}
                >
                  Ninguno
                </button>
              </div>
            </div>

            <div style={{ maxHeight: 260, overflowY: 'auto', padding: 6 }}>
              {visibles.length === 0 && (
                <div style={{ padding: 10, fontSize: 12, color: '#999', textAlign: 'center' }}>Sin resultados</div>
              )}
              {visibles.map((v) => (
                <label
                  key={v.value}
                  title={v.label}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '7px 8px',
                    borderRadius: 7,
                    fontSize: 12.5,
                    color: '#333',
                    cursor: 'pointer',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = '#f7f7f4')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <input
                    type="checkbox"
                    checked={draft.has(v.value)}
                    onChange={() =>
                      setDraft((prev) => {
                        const next = new Set(prev);
                        if (next.has(v.value)) next.delete(v.value);
                        else next.add(v.value);
                        return next;
                      })
                    }
                    style={{ cursor: 'pointer', flexShrink: 0 }}
                  />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.label}</span>
                </label>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8, padding: 10, borderTop: '.5px solid #e0dfd8' }}>
              <button
                type="button"
                onClick={() => setAbierto(false)}
                style={{ flex: 1, padding: '7px 8px', borderRadius: 7, border: '.5px solid #e0dfd8', background: '#fff', fontSize: 12.5, color: '#666' }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onApply(draft);
                  setAbierto(false);
                }}
                style={{ flex: 1, padding: '7px 8px', borderRadius: 7, border: 'none', background: '#1a1a18', color: '#fff', fontSize: 12.5, fontWeight: 600 }}
              >
                Aplicar
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
