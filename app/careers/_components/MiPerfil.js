'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Cabecera from './Cabecera';
import Modal from './Modal';
import PerfilFicha, { CabeceraPerfil, SubirCv, porcentajePerfil } from './PerfilFicha';
import { api, fecha } from '../_lib/cliente';

const CAMPOS = [
  ['first_name', 'Nombre', true],
  ['last_name', 'Apellidos'],
  ['professional_title', 'Puesto o titular profesional'],
  ['location', 'Ciudad'],
  ['phone', 'Teléfono'],
  ['linkedin_url', 'LinkedIn (dirección completa)'],
];

export default function MiPerfil({ perfil, cabecera, avisos }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const u = perfil.usuario;
  const pct = porcentajePerfil(perfil);
  const cvNombre = perfil.candidato?.cv_url?.split('/').pop();

  const aside = (
    <>
      <div className="apc-tech" style={{ borderRadius: 10, padding: 24, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span className="apc-lab-osc">Perfil completo</span>
        <span style={{ fontSize: 48, fontWeight: 300, lineHeight: 1 }}>{pct} %</span>
        <span className="apc-light" style={{ fontSize: 13, color: 'var(--pale)' }}>
          {pct < 100 ? 'Un perfil completo ayuda a la empresa a valorar tu candidatura.' : 'Tu perfil está completo.'}
        </span>
      </div>
      <AvisosOfertas inicial={avisos} />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span className="apc-lab" style={{ borderBottom: '1px solid var(--ink)', paddingBottom: 12 }}>Currículum</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#2A4EEF" strokeWidth="1">
            <path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z" />
            <path d="M14 3v5h5" />
          </svg>
          <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, minWidth: 0 }}>
            <span className="apc-ink" style={{ fontSize: 14, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {cvNombre ? 'Tu CV en PDF' : 'Sin CV'}
            </span>
            <span className="apc-light" style={{ fontSize: 12 }}>
              {perfil.candidato?.cv_uploaded_at ? `Subido el ${fecha(perfil.candidato.cv_uploaded_at)}` : 'Súbelo en PDF, hasta 5 MB'}
            </span>
          </div>
          {perfil.candidato?.cv_url && (
            <a href="/api/careers/cv?propio=1" target="_blank" rel="noopener" style={{ fontSize: 13, fontWeight: 500 }}>Ver</a>
          )}
          <SubirCv userId={u.id} onHecho={() => router.refresh()} />
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div className="apc-cab-seccion">
          <span className="apc-lab">Contacto</span>
          <button type="button" className="apc-enlace" style={{ fontSize: 13 }} onClick={() => setEditando(true)}>Editar</button>
        </div>
        <div className="apc-kv"><span>Correo</span><span style={{ wordBreak: 'keep-all', whiteSpace: 'nowrap' }}>{u.email}</span></div>
        <div className="apc-kv"><span>Teléfono</span><span>{u.phone || 'Sin indicar'}</span></div>
        <div className="apc-kv"><span>LinkedIn</span><span>{u.linkedin_url || perfil.candidato?.linkedin_url ? 'Añadido' : 'Sin indicar'}</span></div>
      </div>
    </>
  );

  return (
    <>
      <Cabecera {...cabecera}>
        <CabeceraPerfil
          perfil={perfil}
          editable
          acciones={
            <button type="button" className="apc-btn-blanco" onClick={() => setEditando(true)}>Editar perfil</button>
          }
        />
      </Cabecera>
      <PerfilFicha perfil={perfil} editable aside={aside} />
      {editando && <EditarDatos usuario={u} onCerrar={() => setEditando(false)} onHecho={() => { setEditando(false); router.refresh(); }} />}
    </>
  );
}

function EditarDatos({ usuario, onCerrar, onHecho }) {
  const [f, setF] = useState(Object.fromEntries(CAMPOS.map(([k]) => [k, usuario[k] || ''])));
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  async function guardar(e) {
    e.preventDefault();
    setEnviando(true);
    setError('');
    try {
      await api('/perfil', { method: 'PATCH', body: { datos: f } });
      onHecho();
    } catch (err) {
      setError(err.message);
      setEnviando(false);
    }
  }
  return (
    <Modal etiqueta="Mi perfil" titulo="Tus datos" onCerrar={onCerrar}>
      <form onSubmit={guardar} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="apc-rejilla2">
          {CAMPOS.map(([k, etiqueta, requerido]) => (
            <label key={k} className="apc-campo">
              {etiqueta}
              <input required={requerido} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
            </label>
          ))}
        </div>
        {error && <div className="apc-error">{error}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="apc-btn-sec" onClick={onCerrar}>Cancelar</button>
          <button type="submit" className="apc-btn" disabled={enviando}>Guardar</button>
        </div>
      </form>
    </Modal>
  );
}

/** Interruptor del resumen semanal de ofertas por correo. */
function AvisosOfertas({ inicial }) {
  const [on, setOn] = useState(inicial);
  const [error, setError] = useState('');
  async function cambiar() {
    const nuevo = !on;
    setOn(nuevo);
    setError('');
    try {
      await api('/perfil', { method: 'PATCH', body: { avisos_ofertas: nuevo } });
    } catch (e) {
      setOn(!nuevo);
      setError(e.message);
    }
  }
  return (
    <div style={{ border: '1px solid var(--rule)', borderRadius: 10, padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <span className="apc-ink" style={{ fontSize: 14, fontWeight: 500 }}>Resumen semanal de ofertas</span>
        <button type="button" role="switch" aria-checked={on} aria-label="Resumen semanal de ofertas por correo" className={`apc-interruptor${on ? ' on' : ''}`} onClick={cambiar}>
          <span />
        </button>
      </div>
      <span className="apc-light" style={{ fontSize: 13 }}>
        {on ? 'Te llega cada lunes un correo con las ofertas nuevas.' : 'No recibes el correo semanal. Los avisos de tus candidaturas te siguen llegando.'}
      </span>
      {error && <span className="apc-ayuda" role="alert">{error}</span>}
    </div>
  );
}
