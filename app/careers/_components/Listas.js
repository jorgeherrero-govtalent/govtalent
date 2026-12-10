'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Papa from 'papaparse';
import { api } from '../_lib/cliente';
import Modal from './Modal';

/**
 * Listas de acceso: los correos de alumni y alumnos que pueden activar su
 * cuenta. Se suben en CSV (columnas email, rol, programa, promocion) o
 * pegando correos, uno por línea, con el rol elegido para todos.
 */
const ROL = { alumni: 'Alumni', alumno: 'Alumno' };

function normalizarRol(v, porDefecto) {
  const t = String(v || '').trim().toLowerCase();
  if (t.startsWith('alumni')) return 'alumni';
  if (t.startsWith('alumno') || t.startsWith('pr')) return 'alumno';
  return porDefecto;
}

export default function Listas({ filas, administradores, yo }) {
  const router = useRouter();
  const [rol, setRol] = useState('todos');
  const [q, setQ] = useState('');
  const [subiendo, setSubiendo] = useState(false);
  const [aviso, setAviso] = useState('');
  const [error, setError] = useState('');
  const [nuevoAdmin, setNuevoAdmin] = useState('');

  const lista = useMemo(() => {
    const t = q.trim().toLowerCase();
    return filas.filter((f) => (rol === 'todos' || f.rol === rol) && (!t || `${f.email} ${f.programa || ''}`.toLowerCase().includes(t)));
  }, [filas, rol, q]);
  const cuenta = (r) => filas.filter((f) => f.rol === r).length;

  async function quitar(email) {
    setError('');
    try {
      await api('/admin/listas', { method: 'DELETE', body: { email } });
      router.refresh();
    } catch (e) {
      setError(e.message);
    }
  }
  async function anadirAdmin(e) {
    e.preventDefault();
    setError('');
    try {
      await api('/admin/administradores', { method: 'POST', body: { email: nuevoAdmin } });
      setNuevoAdmin('');
      router.refresh();
    } catch (err) {
      setError(err.message);
    }
  }
  async function quitarAdmin(id) {
    setError('');
    try {
      await api('/admin/administradores', { method: 'DELETE', body: { userId: id } });
      router.refresh();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="apc-wrap" style={{ padding: '28px 32px 56px', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        {[
          ['todos', `Todos ${filas.length}`],
          ['alumni', `Alumni ${cuenta('alumni')}`],
          ['alumno', `Alumnos ${cuenta('alumno')}`],
        ].map(([v, t]) => (
          <button key={v} type="button" onClick={() => setRol(v)} className={rol === v ? 'apc-btn-osc apc-btn-peq' : 'apc-btn-sec apc-btn-peq'} aria-pressed={rol === v}>
            {t}
          </button>
        ))}
        <label className="apc-buscar" style={{ flex: '1 1 220px', maxWidth: 320 }}>
          <input placeholder="Buscar correo o programa" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar en la lista" />
        </label>
        <button type="button" className="apc-btn" style={{ marginLeft: 'auto' }} onClick={() => setSubiendo(true)}>Añadir correos</button>
      </div>
      {aviso && <div className="apc-ok" role="status">{aviso}</div>}
      {error && <div className="apc-error" role="alert">{error}</div>}

      {lista.length === 0 ? (
        <p className="apc-vacio">{filas.length ? 'Ningún correo coincide.' : 'Todavía no hay correos. Súbelos en CSV o pégalos con «Añadir correos».'}</p>
      ) : (
        <div className="apc-tabla-caja">
          <table className="apc-tabla" style={{ minWidth: 760 }}>
            <thead>
              <tr>
                <th>Correo</th>
                <th>Rol</th>
                <th>Programa</th>
                <th>Cuenta</th>
                <th aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {lista.slice(0, 500).map((f) => (
                <tr key={f.email}>
                  <td className="apc-ink" style={{ whiteSpace: 'nowrap' }}>{f.email}</td>
                  <td className="apc-light">{ROL[f.rol]}</td>
                  <td className="apc-light">{[f.programa, f.promocion].filter(Boolean).join(', ') || 'Sin indicar'}</td>
                  <td className="apc-light">{f.activado ? 'Activada' : 'Sin activar'}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button type="button" className="apc-enlace" style={{ fontSize: 13 }} onClick={() => quitar(f.email)}>Quitar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {lista.length > 500 && <p className="apc-light" style={{ fontSize: 12, padding: '12px 0' }}>Se muestran 500 de {lista.length}. Usa el buscador para encontrar el resto.</p>}
        </div>
      )}

      <section style={{ display: 'flex', flexDirection: 'column', marginTop: 24, maxWidth: 640 }}>
        <span className="apc-lab" style={{ borderBottom: '1px solid var(--ink)', paddingBottom: 10 }}>Administradores</span>
        {administradores.map((a) => (
          <div key={a.id} className="apc-kv">
            <span>{a.nombre || a.email} <span className="apc-light" style={{ fontWeight: 300 }}>{a.nombre ? a.email : ''}</span></span>
            {a.id !== yo ? (
              <button type="button" className="apc-enlace" style={{ fontSize: 13 }} onClick={() => quitarAdmin(a.id)}>Quitar</button>
            ) : (
              <span>Tú</span>
            )}
          </div>
        ))}
        <form onSubmit={anadirAdmin} style={{ display: 'flex', gap: 8, paddingTop: 12 }}>
          <input type="email" required value={nuevoAdmin} onChange={(e) => setNuevoAdmin(e.target.value)} placeholder="correo@apinstitute.com" aria-label="Correo del nuevo administrador" className="apc-filtro" style={{ flexGrow: 1, height: 44, fontSize: 14 }} />
          <button type="submit" className="apc-btn-sec">Hacer administrador</button>
        </form>
        <span className="apc-ayuda" style={{ paddingTop: 8 }}>Los administradores de la plataforma GovTalent también lo son aquí.</span>
      </section>

      {subiendo && (
        <Subir
          onCerrar={() => setSubiendo(false)}
          onHecho={(r) => {
            setSubiendo(false);
            setAviso(`${r.guardados} correos guardados${r.descartados?.length ? `. ${r.descartados.length} descartados por formato: ${r.descartados.slice(0, 5).join(', ')}` : ''}.`);
            router.refresh();
          }}
        />
      )}
    </main>
  );
}

function Subir({ onCerrar, onHecho }) {
  const [rol, setRol] = useState('alumni');
  const [programa, setPrograma] = useState('');
  const [promocion, setPromocion] = useState('');
  const [texto, setTexto] = useState('');
  const [filasCsv, setFilasCsv] = useState(null);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  function leerCsv(e) {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    Papa.parse(archivo, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''),
      complete: (res) => {
        const filas = res.data
          .map((f) => ({
            email: f.email || f.correo || f['correo electronico'] || '',
            rol: normalizarRol(f.rol || f.tipo, rol),
            programa: f.programa || f.master || '',
            promocion: f.promocion || f.curso || f.ano || '',
          }))
          .filter((f) => f.email);
        if (!filas.length) setError('No se ha encontrado una columna «email» con correos.');
        else {
          setError('');
          setFilasCsv(filas);
        }
      },
      error: () => setError('No se ha podido leer el archivo.'),
    });
  }

  async function guardar() {
    setError('');
    const filas =
      filasCsv ||
      texto
        .split(/[\s,;]+/)
        .map((e) => e.trim())
        .filter(Boolean)
        .map((email) => ({ email, rol, programa, promocion }));
    if (!filas.length) return setError('Pega algún correo o sube un CSV.');
    setEnviando(true);
    try {
      const r = await api('/admin/listas', { method: 'POST', body: { filas } });
      onHecho(r);
    } catch (e) {
      setError(e.message);
      setEnviando(false);
    }
  }

  return (
    <Modal etiqueta="Listas de acceso" titulo="Añadir correos" onCerrar={onCerrar}>
      <div className="apc-rejilla2">
        <label className="apc-campo">
          Rol
          <select value={rol} onChange={(e) => setRol(e.target.value)}>
            <option value="alumni">Alumni (ven empleo)</option>
            <option value="alumno">Alumno (ven prácticas)</option>
          </select>
        </label>
        <label className="apc-campo">Programa<input value={programa} onChange={(e) => setPrograma(e.target.value)} placeholder="Máster en Asuntos Públicos" /></label>
        <label className="apc-campo">Promoción<input value={promocion} onChange={(e) => setPromocion(e.target.value)} placeholder="2025" /></label>
      </div>
      <label className="apc-campo">
        Correos
        <textarea rows={6} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Uno por línea" disabled={Boolean(filasCsv)} />
      </label>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <label className="apc-enlace" style={{ fontSize: 13, alignSelf: 'flex-start' }}>
          <input type="file" accept=".csv,text/csv" onChange={leerCsv} style={{ display: 'none' }} />
          O sube un CSV
        </label>
        <span className="apc-ayuda">
          Columnas: email, rol (alumni o alumno), programa y promocion. Si falta el rol, se usa el elegido arriba.
          {filasCsv ? ` Leídos ${filasCsv.length} correos del archivo.` : ''}
        </span>
      </div>
      {error && <div className="apc-error" role="alert">{error}</div>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <button type="button" className="apc-btn-sec" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="apc-btn" disabled={enviando} onClick={guardar}>{enviando ? 'Guardando...' : 'Guardar correos'}</button>
      </div>
    </Modal>
  );
}
