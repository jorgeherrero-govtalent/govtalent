'use client';

import { useEffect, useState } from 'react';
import { toast } from '@/lib/toast';

/**
 * Exportar dossier (maqueta del 21-12-2026). Formato y qué incluye; las
 * notas internas van desmarcadas, porque el dossier suele ir al cliente.
 *
 * Word y PowerPoint se generan en el navegador (lib/dossier.js). Google
 * Docs necesita conectar la cuenta de Google y llegará después: Google
 * Docs abre el Word tal cual.
 */

const FORMATOS = [
  { id: 'word', t: 'Word', s: 'Para editar y enviar' },
  { id: 'pptx', t: 'PowerPoint', s: 'Una diapositiva por bloque' },
  { id: 'gdocs', t: 'Google Docs', s: 'Próximamente', off: true },
];

const PARTES = [
  { id: 'resumen', t: 'Resumen y tramitación', s: 'El objetivo, los asuntos y el próximo hito' },
  { id: 'mapa', t: 'Mapa de quién decide', s: 'Posición e influencia de cada actor' },
  { id: 'actores', t: 'Fichas de actores con contacto', s: 'Cargo, correo y teléfono del directorio' },
  { id: 'novedades', t: 'Novedades', s: 'Lo último de los asuntos' },
  { id: 'notas', t: 'Notas internas', s: 'Las notas que habéis puesto a cada actor' },
];

export default function ExportarDossier({ titulo, cliente, onExportar, onClose }) {
  const [formato, setFormato] = useState('word');
  const [incluir, setIncluir] = useState({ resumen: true, mapa: true, actores: true, novedades: true, notas: false });
  const [generando, setGenerando] = useState(false);

  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && !generando && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose, generando]);

  async function exportar() {
    setGenerando(true);
    try {
      await onExportar(formato, incluir);
      onClose();
    } catch (e) {
      console.error('[dossier]', e);
      toast('No se ha podido generar el dossier');
      setGenerando(false);
    }
  }

  return (
    <div className="modal-ov on" onMouseDown={(e) => e.target === e.currentTarget && !generando && onClose()}>
      <div className="modal-box pj-modal" role="dialog" aria-modal="true" aria-labelledby="pj-exp-t">
        <div className="modal-head">
          <h2 id="pj-exp-t">Exportar dossier</h2>
          <button type="button" className="modal-x" onClick={onClose} aria-label="Cerrar" disabled={generando}>
            <i className="ti ti-x"></i>
          </button>
        </div>
        <p className="pj-modal-intro">
          {titulo}
          {cliente ? `, para ${cliente}` : ''}
        </p>

        <fieldset className="pj-fieldset">
          <legend>Formato</legend>
          <div className="pj-formatos">
            {FORMATOS.map((f) => (
              <label key={f.id} className={`pj-formato${formato === f.id ? ' on' : ''}${f.off ? ' off' : ''}`}>
                <input
                  type="radio"
                  name="pj-formato"
                  value={f.id}
                  checked={formato === f.id}
                  disabled={f.off}
                  onChange={() => setFormato(f.id)}
                />
                <b>{f.t}</b>
                <span>{f.s}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="pj-fieldset">
          <legend>Qué incluye</legend>
          {PARTES.map((p) => (
            <label key={p.id} className="pj-check">
              <input
                type="checkbox"
                checked={incluir[p.id]}
                onChange={(e) => setIncluir((x) => ({ ...x, [p.id]: e.target.checked }))}
              />
              <span>
                <b>{p.t}</b>
                <small>{p.s}</small>
              </span>
            </label>
          ))}
        </fieldset>

        <div className="pj-modal-pie">
          <button type="button" className="btn-o" onClick={onClose} disabled={generando}>
            Cancelar
          </button>
          <button type="button" className="btn-ai" onClick={exportar} disabled={generando}>
            <i className="ti ti-download" aria-hidden="true"></i>
            {generando ? 'Generando…' : 'Exportar'}
          </button>
        </div>
      </div>
    </div>
  );
}
