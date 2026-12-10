'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Lockup } from '../_components/Cabecera';
import { useBase } from '../_lib/cliente';

export default function NuevaContrasena() {
  const base = useBase();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function guardar(e) {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('La contraseña tiene que tener al menos 8 caracteres.');
    setEnviando(true);
    const supabase = createClient();
    const { error: err } = await supabase.auth.updateUser({ password });
    if (err) {
      setError('No se ha podido guardar. Pide un enlace nuevo desde la pantalla de entrada.');
      setEnviando(false);
      return;
    }
    window.location.href = `${base}/`;
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header className="apc-tech">
        <div className="apc-wrap"><div className="apc-cab-fila"><Lockup /></div></div>
      </header>
      <main style={{ flex: 1, display: 'flex', justifyContent: 'center', padding: '64px 24px' }}>
        <form onSubmit={guardar} style={{ width: '100%', maxWidth: 400, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <h1 style={{ fontSize: 28 }}>Elige una contraseña nueva</h1>
          {error && <div className="apc-error" role="alert">{error}</div>}
          <label className="apc-campo">
            Contraseña nueva
            <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="Al menos 8 caracteres" />
          </label>
          <button type="submit" className="apc-btn" disabled={enviando}>{enviando ? 'Guardando...' : 'Guardar y entrar'}</button>
        </form>
      </main>
    </div>
  );
}
