'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import ClienteSelector from '@/components/proyectos/ClienteSelector';

/**
 * Nuevo proyecto (maqueta «Nuevo proyecto y cliente», 21-12-2026): el
 * asunto (de lo que ya sigues), el cliente, que se puede crear al
 * momento, y el nombre, que si se deja vacío es el del asunto.
 */
export default function NuevoProyectoModal({ tipos, clientes, userId, organizationId, onClienteCreado, onCrear, onClose }) {
  const [seguidos, setSeguidos] = useState(null);
  const [busca, setBusca] = useState('');
  const [asunto, setAsunto] = useState(null);
  const [cliente, setCliente] = useState(null);
  const [nombre, setNombre] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from('follows')
      .select('kind, ref_id, label')
      .eq('user_id', userId)
      .in('kind', Object.keys(tipos))
      .order('created_at', { ascending: false })
      .limit(200)
      .then(({ data }) => setSeguidos(data || []));
  }, [userId, tipos]);

  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    const l = seguidos || [];
    return (q ? l.filter((f) => (f.label || '').toLowerCase().includes(q)) : l).slice(0, 6);
  }, [seguidos, busca]);

  const nombreFinal = nombre.trim() || asunto?.label || '';

  async function crear() {
    if (!nombreFinal || guardando) return;
    setGuardando(true);
    const ok = await onCrear({ nombre: nombreFinal, asunto, clientId: cliente });
    setGuardando(false);
    if (ok) onClose();
  }

  return (
    <div className="modal-ov on" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box pj-modal" role="dialog" aria-modal="true" aria-labelledby="pj-nuevo-t">
        <div className="modal-head">
          <h2 id="pj-nuevo-t">Nuevo proyecto</h2>
          <button type="button" className="modal-x" onClick={onClose} aria-label="Cerrar">
            <i className="ti ti-x"></i>
          </button>
        </div>
        <p className="pj-modal-intro">Elige el asunto y para quién trabajas. Añade los actores desde el directorio.</p>

        <div className="pj-campo">
          <label htmlFor="pj-asunto">Asunto</label>
          {asunto ? (
            <div className="pj-asunto-elegido">
              <span>{asunto.label || 'Sin título'}</span>
              <button type="button" onClick={() => setAsunto(null)} aria-label="Quitar el asunto">
                <i className="ti ti-x"></i>
              </button>
            </div>
          ) : (
            <>
              <input
                id="pj-asunto"
                className="pj-input"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Busca entre lo que sigues"
                autoComplete="off"
              />
              {seguidos === null ? null : seguidos.length === 0 ? (
                <span className="pj-ayuda">Aún no sigues ningún asunto. Puedes crear el proyecto y añadirlo después.</span>
              ) : (
                <div className="pj-asuntos">
                  {filtrados.map((f) => (
                    <button key={`${f.kind}-${f.ref_id}`} type="button" onClick={() => setAsunto(f)}>
                      <i className={`ti ${tipos[f.kind]?.[1] || 'ti-bookmark'}`} aria-hidden="true"></i>
                      <span>
                        <b>{f.label || 'Sin título'}</b>
                        <small>{tipos[f.kind]?.[0] || 'Seguimiento'}</small>
                      </span>
                    </button>
                  ))}
                  {filtrados.length === 0 && <span className="pj-ayuda">Nada coincide con «{busca}».</span>}
                </div>
              )}
            </>
          )}
        </div>

        <div className="pj-campo">
          <label htmlFor="pj-cliente">Cliente</label>
          <ClienteSelector
            id="pj-cliente"
            clientes={clientes}
            valor={cliente}
            onCambiar={setCliente}
            onCreado={onClienteCreado}
            userId={userId}
            organizationId={organizationId}
          />
        </div>

        <div className="pj-campo">
          <label htmlFor="pj-nombre">Nombre del proyecto</label>
          <input
            id="pj-nombre"
            className="pj-input"
            value={nombre}
            maxLength={140}
            onChange={(e) => setNombre(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && crear()}
            placeholder={asunto?.label || 'Se rellena con el asunto'}
          />
        </div>

        <div className="pj-modal-pie">
          <button type="button" className="btn-o" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn-ai" onClick={crear} disabled={!nombreFinal || guardando}>
            {guardando ? 'Creando…' : 'Crear proyecto'}
          </button>
        </div>
      </div>
    </div>
  );
}
