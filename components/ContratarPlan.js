'use client';

import { useState } from 'react';
import { CONTRATACION_ONLINE, correoAlta } from '@/lib/planes';

/**
 * Botón «Contratar Basic / Professional» de /precios.
 *
 * /precios solo se ve con sesión (middleware), así que aquí no hay caso
 * sin sesión: el botón pide la sesión de Checkout y lleva a Stripe. Si la
 * contratación online está apagada (lib/planes.js), abre un correo.
 */
export default function ContratarPlan({ plan, nombre }) {
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);

  if (!CONTRATACION_ONLINE) {
    return (
      <a className="pp-btn" href={correoAlta(nombre)}>
        Contratar {nombre}
      </a>
    );
  }

  async function contratar() {
    if (cargando) return;
    setCargando(true);
    setError(null);
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json().catch(() => ({}));
      if (data?.url) {
        window.location.href = data.url;
        return;
      }
      setError(data?.error || 'No hemos podido iniciar el pago. Inténtalo de nuevo.');
    } catch {
      setError('No hemos podido conectar. Comprueba tu conexión e inténtalo de nuevo.');
    }
    setCargando(false);
  }

  return (
    <>
      <button type="button" className="pp-btn" onClick={contratar} disabled={cargando}>
        {cargando ? 'Abriendo el pago…' : `Contratar ${nombre}`}
      </button>
      {error && (
        <p className="pp-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
