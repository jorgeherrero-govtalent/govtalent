'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '../_lib/cliente';
import Modal from './Modal';

export default function Empresas({ empresas }) {
  const router = useRouter();
  const [editando, setEditando] = useState(null);
  const [error, setError] = useState('');

  async function borrar(e) {
    setError('');
    try {
      await api('/admin/empresas', { method: 'DELETE', body: { id: e.id } });
      router.refresh();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="apc-wrap" style={{ padding: '28px 32px 56px', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <p className="apc-light" style={{ fontSize: 13, maxWidth: 680 }}>
          Las empresas que publican ofertas en AP Careers. Las personas de cada empresa entran con la cuenta que les crees en Usuarios, con el rol Empresa, y ven los candidatos que compartas de sus ofertas.
        </p>
        <button type="button" className="apc-btn" onClick={() => setEditando({})}>Nueva empresa</button>
      </div>
      {error && <div className="apc-error" role="alert">{error}</div>}
      {empresas.length === 0 ? (
        <p className="apc-vacio">Todavía no hay empresas.</p>
      ) : (
        <div className="apc-tabla-caja">
          <table className="apc-tabla" style={{ minWidth: 760 }}>
            <thead>
              <tr>
                <th>Empresa</th>
                <th>Ofertas</th>
                <th>Personas con cuenta</th>
                <th aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {empresas.map((e) => (
                <tr key={e.id}>
                  <td>
                    <span className="apc-ink" style={{ fontWeight: 500 }}>{e.nombre}</span>
                    {e.web && (
                      <div style={{ fontSize: 12 }}>
                        <a href={e.web} target="_blank" rel="noopener noreferrer">{e.web.replace(/^https?:\/\//, '')}</a>
                      </div>
                    )}
                  </td>
                  <td className="apc-light">{e.ofertas} ({e.abiertas} publicadas)</td>
                  <td className="apc-light" style={{ fontSize: 13 }}>{e.personas.length ? e.personas.join(', ') : 'Nadie'}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button type="button" className="apc-enlace" style={{ fontSize: 13, marginRight: 14 }} onClick={() => setEditando(e)}>Editar</button>
                    {e.ofertas === 0 && (
                      <button type="button" className="apc-enlace" style={{ fontSize: 13 }} onClick={() => borrar(e)}>Eliminar</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editando && (
        <EditarEmpresa
          empresa={editando}
          onCerrar={() => setEditando(null)}
          onHecho={() => {
            setEditando(null);
            router.refresh();
          }}
        />
      )}
    </main>
  );
}

function EditarEmpresa({ empresa, onCerrar, onHecho }) {
  const [f, setF] = useState({ nombre: empresa.nombre || '', web: empresa.web || '' });
  const [error, setError] = useState('');
  async function guardar(e) {
    e.preventDefault();
    try {
      await api('/admin/empresas', { method: empresa.id ? 'PATCH' : 'POST', body: { ...f, id: empresa.id } });
      onHecho();
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <Modal etiqueta="Empresas" titulo={empresa.id ? 'Editar empresa' : 'Nueva empresa'} onCerrar={onCerrar}>
      <form onSubmit={guardar} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <label className="apc-campo">Nombre<input required value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></label>
        <label className="apc-campo">Web<input value={f.web} onChange={(e) => setF({ ...f, web: e.target.value })} placeholder="empresa.com" /></label>
        {error && <div className="apc-error">{error}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="apc-btn-sec" onClick={onCerrar}>Cancelar</button>
          <button type="submit" className="apc-btn">Guardar</button>
        </div>
      </form>
    </Modal>
  );
}
