'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Papa from 'papaparse';
import { api } from '../_lib/cliente';
import Modal from './Modal';

/**
 * Usuarios de AP Careers. El administrador crea las cuentas (una a una o
 * con un CSV) con una contraseña temporal; la persona la cambia la
 * primera vez que entra.
 */
export const ROLES = [
  ['alumni', 'Alumni', 'Ve las ofertas de empleo'],
  ['alumno', 'Alumno', 'Ve las ofertas de prácticas'],
  ['empresa', 'Empresa', 'Ve los candidatos que se le comparten de las ofertas de su empresa'],
  ['admin', 'Administrador', 'Gestiona ofertas, candidatos, empresas y usuarios'],
];
const ROL_TXT = Object.fromEntries(ROLES.map(([v, t]) => [v, t]));

function normalizarRol(v, porDefecto) {
  const t = String(v || '').trim().toLowerCase();
  if (t.startsWith('alumni')) return 'alumni';
  if (t.startsWith('alumno') || t.startsWith('pr')) return 'alumno';
  if (t.startsWith('empresa')) return 'empresa';
  if (t.startsWith('admin')) return 'admin';
  return porDefecto;
}

export default function Usuarios({ usuarios, empresas, yo, rolInicial = 'todos' }) {
  const router = useRouter();
  const [rol, setRol] = useState(rolInicial);
  const [q, setQ] = useState('');
  const [creando, setCreando] = useState(null);
  const [importando, setImportando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState('');
  const empresaNombre = useMemo(() => new Map(empresas.map((e) => [e.id, e.nombre])), [empresas]);

  const lista = useMemo(() => {
    const t = q.trim().toLowerCase();
    return usuarios.filter(
      (u) =>
        (rol === 'todos' || u.rol === rol) &&
        (!t || `${u.nombre} ${u.email} ${u.programa || ''} ${empresaNombre.get(u.empresa_id) || ''}`.toLowerCase().includes(t))
    );
  }, [usuarios, rol, q, empresaNombre]);
  const cuenta = (r) => usuarios.filter((u) => u.rol === r).length;

  async function restablecer(u) {
    if (!window.confirm(`Se creará una contraseña temporal nueva para ${u.email} y se le enviará por correo. Su contraseña actual dejará de servir, también en GovTalent si tiene cuenta allí. ¿Seguimos?`)) return;
    setError('');
    try {
      const r = await api('/admin/usuarios', { method: 'PATCH', body: { userId: u.user_id, accion: 'restablecer', enviarCorreo: true } });
      setResultado([{ email: u.email, estado: 'restablecida', password: r.password, correo: r.correo }]);
      router.refresh();
    } catch (e) {
      setError(e.message);
    }
  }
  async function quitar(u) {
    if (!window.confirm(`${u.email} dejará de poder entrar en AP Careers. ¿Seguimos?`)) return;
    setError('');
    try {
      await api('/admin/usuarios', { method: 'DELETE', body: { userId: u.user_id } });
      router.refresh();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <main className="apc-wrap" style={{ padding: '28px 32px 56px', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        {[['todos', `Todos ${usuarios.length}`], ...ROLES.map(([v, t]) => [v, `${t} ${cuenta(v)}`])].map(([v, t]) => (
          <button key={v} type="button" onClick={() => setRol(v)} className={rol === v ? 'apc-btn-osc apc-btn-peq' : 'apc-btn-sec apc-btn-peq'} aria-pressed={rol === v}>
            {t}
          </button>
        ))}
        <label className="apc-buscar" style={{ flex: '1 1 220px', maxWidth: 320 }}>
          <input placeholder="Buscar nombre, correo, programa o empresa" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar usuarios" />
        </label>
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          <button type="button" className="apc-btn-sec" onClick={() => setImportando(true)}>Importar CSV</button>
          <button type="button" className="apc-btn" onClick={() => setCreando({ rol: rol === 'todos' ? 'alumni' : rol })}>Nuevo usuario</button>
        </span>
      </div>
      {error && <div className="apc-error" role="alert">{error}</div>}

      {lista.length === 0 ? (
        <p className="apc-vacio">{usuarios.length ? 'Nadie coincide con la búsqueda.' : 'Todavía no hay usuarios. Crea el primero con «Nuevo usuario» o importa un CSV.'}</p>
      ) : (
        <div className="apc-tabla-caja">
          <table className="apc-tabla" style={{ minWidth: 860 }}>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Rol</th>
                <th>Programa o empresa</th>
                <th>Contraseña</th>
                <th aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {lista.slice(0, 500).map((u) => (
                <tr key={u.user_id}>
                  <td>
                    <span className="apc-ink" style={{ fontWeight: 500 }}>{u.nombre || u.email}</span>
                    <div className="apc-light" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{u.email}</div>
                  </td>
                  <td className="apc-light">{ROL_TXT[u.rol]}</td>
                  <td className="apc-light">
                    {u.rol === 'empresa' ? empresaNombre.get(u.empresa_id) || 'Sin empresa' : [u.programa, u.promocion].filter(Boolean).join(', ') || ''}
                  </td>
                  <td className="apc-light">{u.password_temporal ? 'Temporal, sin cambiar' : 'Propia'}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button type="button" className="apc-enlace" style={{ fontSize: 13, marginRight: 14 }} onClick={() => setCreando({ ...u, editar: true })}>Editar</button>
                    <button type="button" className="apc-enlace" style={{ fontSize: 13, marginRight: 14 }} onClick={() => restablecer(u)}>Nueva contraseña temporal</button>
                    {u.user_id !== yo && (
                      <button type="button" className="apc-enlace" style={{ fontSize: 13 }} onClick={() => quitar(u)}>Quitar acceso</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {lista.length > 500 && <p className="apc-light" style={{ fontSize: 12, padding: '12px 0' }}>Se muestran 500 de {lista.length}. Usa el buscador para encontrar el resto.</p>}
        </div>
      )}

      {creando && (
        <FormularioUsuario
          inicial={creando}
          empresas={empresas}
          onCerrar={() => setCreando(null)}
          onHecho={(res) => {
            setCreando(null);
            if (res) setResultado(res);
            router.refresh();
          }}
        />
      )}
      {importando && (
        <Importar
          empresas={empresas}
          onCerrar={() => setImportando(false)}
          onHecho={(res) => {
            setImportando(false);
            setResultado(res);
            router.refresh();
          }}
        />
      )}
      {resultado && <Resultado filas={resultado} onCerrar={() => setResultado(null)} />}
    </main>
  );
}

/** Crear o editar una cuenta. Exportado para crear personas de empresa desde «Compartir». */
export function FormularioUsuario({ inicial, empresas, onCerrar, onHecho, fijarEmpresa }) {
  const editar = Boolean(inicial.editar);
  const partes = String(inicial.nombre || '').split(' ');
  const [f, setF] = useState({
    email: inicial.email || '',
    nombre: editar ? '' : partes[0] || '',
    apellidos: editar ? '' : partes.slice(1).join(' '),
    rol: inicial.rol || 'alumni',
    programa: inicial.programa || '',
    promocion: inicial.promocion || '',
    empresa_id: inicial.empresa_id || empresas[0]?.id || '',
  });
  const [enviar, setEnviar] = useState(true);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const c = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function guardar(e) {
    e.preventDefault();
    setError('');
    setGuardando(true);
    try {
      if (editar) {
        await api('/admin/usuarios', { method: 'PATCH', body: { userId: inicial.user_id, ...f } });
        onHecho(null);
      } else {
        const r = await api('/admin/usuarios', { method: 'POST', body: { usuarios: [f], enviarCorreo: enviar } });
        if (r.resultados?.[0]?.estado === 'error') throw new Error(r.resultados[0].motivo);
        onHecho(r.resultados);
      }
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  }

  return (
    <Modal etiqueta="Usuarios" titulo={editar ? 'Editar usuario' : 'Nuevo usuario'} subtitulo={editar ? inicial.email : null} onCerrar={onCerrar}>
      <form onSubmit={guardar} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {!editar && (
          <>
            <div className="apc-rejilla2">
              <label className="apc-campo">Nombre<input required value={f.nombre} onChange={c('nombre')} /></label>
              <label className="apc-campo">Apellidos<input value={f.apellidos} onChange={c('apellidos')} /></label>
            </div>
            <label className="apc-campo">Correo electrónico<input type="email" required value={f.email} onChange={c('email')} placeholder="nombre@correo.com" /></label>
          </>
        )}
        {!fijarEmpresa && (
          <div className="apc-campo">
            Rol
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontWeight: 400 }}>
              {ROLES.map(([v, t, d]) => (
                <label key={v} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14 }}>
                  <input type="radio" name="rol" checked={f.rol === v} onChange={() => setF({ ...f, rol: v })} style={{ marginTop: 4, accentColor: '#2A4EEF' }} />
                  <span>
                    <span style={{ fontWeight: 500 }}>{t}</span> <span className="apc-light" style={{ fontSize: 13 }}>{d}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}
        {(f.rol === 'alumni' || f.rol === 'alumno') && (
          <div className="apc-rejilla2">
            <label className="apc-campo">Programa<input value={f.programa} onChange={c('programa')} placeholder="Máster en Asuntos Públicos" /></label>
            <label className="apc-campo">Promoción<input value={f.promocion} onChange={c('promocion')} placeholder="2025" /></label>
          </div>
        )}
        {f.rol === 'empresa' && !fijarEmpresa && (
          <label className="apc-campo">
            Empresa
            {empresas.length ? (
              <select value={f.empresa_id} onChange={c('empresa_id')}>
                {empresas.map((e) => (
                  <option key={e.id} value={e.id}>{e.nombre}</option>
                ))}
              </select>
            ) : (
              <span className="apc-ayuda">Da de alta la empresa en Empresas antes de crear a su gente.</span>
            )}
          </label>
        )}
        {!editar && (
          <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14, color: 'var(--ink)' }}>
            <input type="checkbox" checked={enviar} onChange={(e) => setEnviar(e.target.checked)} style={{ marginTop: 3, width: 18, height: 18, accentColor: '#2A4EEF' }} />
            <span>
              Enviarle por correo sus datos de acceso
              <br />
              <span className="apc-light" style={{ fontSize: 13 }}>
                Generamos una contraseña temporal; la verás al crear la cuenta. Al entrar por primera vez, la persona elige la suya.
              </span>
            </span>
          </label>
        )}
        {error && <div className="apc-error" role="alert">{error}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="apc-btn-sec" onClick={onCerrar}>Cancelar</button>
          <button type="submit" className="apc-btn" disabled={guardando}>{guardando ? 'Guardando...' : editar ? 'Guardar' : 'Crear usuario'}</button>
        </div>
      </form>
    </Modal>
  );
}

function Importar({ empresas, onCerrar, onHecho }) {
  const [rol, setRol] = useState('alumni');
  const [filas, setFilas] = useState(null);
  const [enviar, setEnviar] = useState(true);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const porNombre = useMemo(() => new Map(empresas.map((e) => [e.nombre.trim().toLowerCase(), e.id])), [empresas]);

  function leer(e) {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    Papa.parse(archivo, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''),
      complete: (res) => {
        const leidas = res.data
          .map((f) => ({
            email: f.email || f.correo || f['correo electronico'] || '',
            nombre: f.nombre || '',
            apellidos: f.apellidos || '',
            rol: normalizarRol(f.rol || f.tipo, rol),
            programa: f.programa || f.master || '',
            promocion: f.promocion || f.curso || '',
            empresa_id: porNombre.get(String(f.empresa || '').trim().toLowerCase()) || null,
          }))
          .filter((f) => f.email);
        if (!leidas.length) setError('No se ha encontrado una columna «email» con correos.');
        else {
          setError('');
          setFilas(leidas);
        }
      },
      error: () => setError('No se ha podido leer el archivo.'),
    });
  }

  async function guardar() {
    if (!filas?.length) return setError('Sube un CSV primero.');
    setGuardando(true);
    setError('');
    try {
      const r = await api('/admin/usuarios', { method: 'POST', body: { usuarios: filas, enviarCorreo: enviar } });
      onHecho(r.resultados);
    } catch (e) {
      setError(e.message);
      setGuardando(false);
    }
  }

  return (
    <Modal etiqueta="Usuarios" titulo="Importar CSV" onCerrar={onCerrar}>
      <span className="apc-light" style={{ fontSize: 14, lineHeight: 1.6 }}>
        Columnas: <strong style={{ fontWeight: 500 }}>email</strong>, nombre, apellidos, rol (alumni, alumno, empresa o admin), programa, promocion y, para
        las empresas, empresa (con el nombre tal como está en Empresas).
      </span>
      <label className="apc-campo">
        Rol si el CSV no lo trae
        <select value={rol} onChange={(e) => setRol(e.target.value)}>
          {ROLES.map(([v, t]) => (
            <option key={v} value={v}>{t}</option>
          ))}
        </select>
      </label>
      <label className="apc-btn-sec" style={{ alignSelf: 'flex-start' }}>
        <input type="file" accept=".csv,text/csv" onChange={leer} style={{ display: 'none' }} />
        Elegir archivo CSV
      </label>
      {filas && <div className="apc-ok">Leídas {filas.length} personas del archivo.</div>}
      <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14, color: 'var(--ink)' }}>
        <input type="checkbox" checked={enviar} onChange={(e) => setEnviar(e.target.checked)} style={{ marginTop: 3, width: 18, height: 18, accentColor: '#2A4EEF' }} />
        Enviar a cada persona sus datos de acceso por correo
      </label>
      {error && <div className="apc-error" role="alert">{error}</div>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <button type="button" className="apc-btn-sec" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="apc-btn" disabled={guardando || !filas} onClick={guardar}>
          {guardando ? 'Creando cuentas...' : `Crear ${filas?.length || ''} usuarios`}
        </button>
      </div>
    </Modal>
  );
}

/** Contraseñas temporales recién creadas: se ven una vez y se pueden descargar. */
export function Resultado({ filas, onCerrar }) {
  const creadas = filas.filter((f) => f.password);
  function descargar() {
    const csv = Papa.unparse(creadas.map((f) => ({ email: f.email, password_temporal: f.password })));
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ap-careers-accesos.csv';
    a.click();
    URL.revokeObjectURL(url);
  }
  const estado = (f) =>
    f.estado === 'error'
      ? `No creada: ${f.motivo}`
      : f.estado === 'existente'
        ? 'Ya tenía cuenta: entra con su contraseña de siempre'
        : f.correo === false
          ? 'Creada, pero el correo no ha salido'
          : f.correo
            ? 'Creada y avisada por correo'
            : 'Creada';
  return (
    <Modal etiqueta="Usuarios" titulo="Datos de acceso" onCerrar={onCerrar}>
      <span className="apc-light" style={{ fontSize: 14 }}>
        Las contraseñas temporales solo se ven ahora. Si no las has enviado por correo, cópialas o descárgalas antes de cerrar.
      </span>
      <div className="apc-tabla-caja" style={{ maxHeight: 360, overflowY: 'auto' }}>
        <table className="apc-tabla">
          <thead>
            <tr>
              <th>Correo</th>
              <th>Contraseña temporal</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.email}>
                <td className="apc-ink" style={{ whiteSpace: 'nowrap' }}>{f.email}</td>
                <td style={{ fontFamily: 'ui-monospace, monospace', fontSize: 14 }}>{f.password || ''}</td>
                <td className="apc-light" style={{ fontSize: 13 }}>{estado(f)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        {creadas.length > 0 && <button type="button" className="apc-btn-sec" onClick={descargar}>Descargar CSV</button>}
        <button type="button" className="apc-btn" onClick={onCerrar}>Hecho</button>
      </div>
    </Modal>
  );
}
