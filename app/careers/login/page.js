'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Lockup } from '../_components/Cabecera';
import { api, useBase } from '../_lib/cliente';

const TEXTOS = {
  entrar: { titulo: 'Iniciar sesión', sub: 'Con el correo que tienes registrado en AP institute.' },
  activar: { titulo: 'Activa tu cuenta', sub: 'Solo para los correos de alumni y alumnos que AP institute tiene en su lista.' },
  recuperar: { titulo: 'Nueva contraseña', sub: 'Te enviamos un enlace para elegir una contraseña nueva.' },
  empresa: { titulo: 'Acceso empresas', sub: 'Escribe el correo al que AP institute te ha dado acceso y te enviamos un enlace para entrar.' },
};

function Formulario() {
  const base = useBase();
  const params = useSearchParams();
  const [modo, setModo] = useState(params.get('modo') && TEXTOS[params.get('modo')] ? params.get('modo') : 'entrar');
  const [f, setF] = useState({ email: '', password: '', nombre: '', apellidos: '' });
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(params.get('aviso') === 'enlace' ? 'El enlace ha caducado o ya se ha usado. Pide otro.' : '');
  const [hecho, setHecho] = useState('');

  const cambiar = (k) => (e) => setF((v) => ({ ...v, [k]: e.target.value }));
  function ir(m) {
    setModo(m);
    setError('');
    setHecho('');
  }

  async function enviar(e) {
    e.preventDefault();
    setError('');
    setHecho('');
    setEnviando(true);
    try {
      if (modo === 'entrar') {
        const supabase = createClient();
        const { error: err } = await supabase.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
        if (err) throw new Error('El correo o la contraseña no son correctos.');
        window.location.href = `${base}/`;
        return;
      }
      if (modo === 'activar') {
        await api('/auth/activar', { method: 'POST', body: f });
        setHecho(`Te hemos enviado un correo a ${f.email.trim()}. Ábrelo y pulsa «Activar mi cuenta» para entrar.`);
      } else {
        await api('/auth/enlace', { method: 'POST', body: { email: f.email, tipo: modo === 'empresa' ? 'empresa' : 'recuperar' } });
        setHecho(
          modo === 'empresa'
            ? 'Si ese correo tiene acceso a alguna oferta, te llegará un enlace para entrar en unos minutos.'
            : 'Si hay una cuenta con ese correo, te llegará un enlace en unos minutos.'
        );
      }
    } catch (err) {
      setError(err.message);
    }
    setEnviando(false);
  }

  const t = TEXTOS[modo];
  return (
    <form onSubmit={enviar} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, textAlign: 'center' }}>
        <h1 style={{ fontSize: 26 }}>{t.titulo}</h1>
        <p className="apc-light" style={{ fontSize: 14 }}>{t.sub}</p>
      </div>
      {error && <div className="apc-error" role="alert">{error}</div>}
      {hecho ? (
        <div className="apc-ok" role="status">{hecho}</div>
      ) : (
        <>
          {modo === 'activar' && (
            <div className="apc-rejilla2">
              <label className="apc-campo">Nombre<input required value={f.nombre} onChange={cambiar('nombre')} autoComplete="given-name" /></label>
              <label className="apc-campo">Apellidos<input value={f.apellidos} onChange={cambiar('apellidos')} autoComplete="family-name" /></label>
            </div>
          )}
          <label className="apc-campo">
            Correo electrónico
            <input type="email" required placeholder="nombre@correo.com" value={f.email} onChange={cambiar('email')} autoComplete="email" />
          </label>
          {(modo === 'entrar' || modo === 'activar') && (
            <label className="apc-campo">
              {modo === 'activar' ? 'Elige una contraseña' : 'Contraseña'}
              <input
                type="password"
                required
                minLength={modo === 'activar' ? 8 : undefined}
                placeholder={modo === 'activar' ? 'Al menos 8 caracteres' : 'Tu contraseña'}
                value={f.password}
                onChange={cambiar('password')}
                autoComplete={modo === 'activar' ? 'new-password' : 'current-password'}
              />
            </label>
          )}
          <button type="submit" className="apc-btn" disabled={enviando} style={{ height: 48, fontSize: 15 }}>
            {enviando ? 'Un momento...' : modo === 'entrar' ? 'Iniciar sesión' : modo === 'activar' ? 'Crear mi cuenta' : 'Enviar enlace'}
          </button>
        </>
      )}
      <nav aria-label="Otras opciones" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, paddingTop: 4, fontSize: 14 }}>
        {modo !== 'entrar' && <button type="button" onClick={() => ir('entrar')} className="apc-enlace">Iniciar sesión</button>}
        {modo !== 'recuperar' && <button type="button" onClick={() => ir('recuperar')} className="apc-enlace">No recuerdo mi contraseña</button>}
        {modo !== 'activar' && <button type="button" onClick={() => ir('activar')} className="apc-enlace">Soy alumni o alumno: activar mi cuenta</button>}
        {modo !== 'empresa' && <button type="button" onClick={() => ir('empresa')} className="apc-enlace">Soy una empresa</button>}
      </nav>
    </form>
  );
}

export default function LoginCareers() {
  return (
    <div className="apc-foto" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', padding: '32px 24px' }}>
      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 0' }}>
        <div style={{ background: '#fff', color: 'var(--text)', width: '100%', maxWidth: 460, borderRadius: 10, padding: '40px 40px 32px' }}>
          <Suspense fallback={null}>
            <Formulario />
          </Suspense>
        </div>
      </main>
      <div style={{ display: 'flex', paddingLeft: 16 }}>
        <Lockup alto={40} />
      </div>
    </div>
  );
}
