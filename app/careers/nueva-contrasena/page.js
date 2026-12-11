'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Lockup } from '../_components/Cabecera';
import { api, useBase } from '../_lib/cliente';

/**
 * Elegir contraseña: la primera vez que se entra con la temporal que da el
 * administrador (?primera=1), al llegar desde «No recuerdo mi contraseña»
 * o cuando la persona quiere cambiarla.
 */
function Formulario() {
  const base = useBase();
  const primera = useSearchParams().get('primera') === '1';
  const [password, setPassword] = useState('');
  const [repetida, setRepetida] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function guardar(e) {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('La contraseña tiene que tener al menos 8 caracteres.');
    if (password !== repetida) return setError('Las dos contraseñas no coinciden.');
    setEnviando(true);
    const supabase = createClient();
    const { error: err } = await supabase.auth.updateUser({ password });
    if (err) {
      setError(
        /different|same/i.test(err.message)
          ? 'La contraseña nueva tiene que ser distinta de la temporal.'
          : 'No se ha podido guardar. Vuelve a iniciar sesión e inténtalo de nuevo.'
      );
      setEnviando(false);
      return;
    }
    await api('/password', { method: 'POST' }).catch(() => {});
    window.location.href = `${base}/`;
  }

  return (
    <form onSubmit={guardar} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, textAlign: 'center' }}>
        <h1 style={{ fontSize: 26 }}>{primera ? 'Elige tu contraseña' : 'Cambiar contraseña'}</h1>
        <p className="apc-light" style={{ fontSize: 14 }}>
          {primera
            ? 'Has entrado con una contraseña temporal. Elige la tuya para seguir.'
            : 'Escribe la contraseña nueva dos veces.'}
        </p>
      </div>
      {error && <div className="apc-error" role="alert">{error}</div>}
      <label className="apc-campo">
        Contraseña nueva
        <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="Al menos 8 caracteres" />
      </label>
      <label className="apc-campo">
        Repite la contraseña
        <input type="password" required minLength={8} value={repetida} onChange={(e) => setRepetida(e.target.value)} autoComplete="new-password" />
      </label>
      <button type="submit" className="apc-btn" disabled={enviando} style={{ height: 48, fontSize: 15 }}>
        {enviando ? 'Guardando...' : 'Guardar y entrar'}
      </button>
      <a href={`${base}/salir`} style={{ textAlign: 'center', fontSize: 14, fontWeight: 500 }}>Cerrar sesión</a>
    </form>
  );
}

export default function NuevaContrasena() {
  return (
    <div className="apc-foto" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', padding: '32px 24px' }}>
      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 0' }}>
        <div style={{ background: '#fff', color: 'var(--text)', width: '100%', maxWidth: 460, borderRadius: 10, padding: '40px 40px 32px' }}>
          <Suspense fallback={null}>
            <Formulario />
          </Suspense>
        </div>
      </main>
      <div className="apc-login-logo" style={{ display: 'flex', paddingLeft: 16 }}>
        <Lockup alto={60} />
      </div>
    </div>
  );
}
