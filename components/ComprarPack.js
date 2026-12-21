'use client';

import { useState } from 'react';

/**
 * Un pack de créditos de /precios. Al pulsarlo abre el Checkout de Stripe
 * (api/creditos/checkout). Solo lo pueden comprar cuentas con plan de pago:
 * si no, la ruta devuelve el motivo y se enseña debajo.
 */
export default function ComprarPack({ creditos, precio, ahorro, cifra, volver }) {
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);

  async function comprar() {
    if (cargando) return;
    setCargando(true);
    setError(null);
    try {
      const res = await fetch('/api/creditos/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creditos, volver }),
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
    <div className="pp-pack-celda">
      <button
        type="button"
        className="pp-pack"
        onClick={comprar}
        disabled={cargando}
        aria-label={`Comprar ${cifra} créditos por ${precio}`}
      >
        <span className="pp-pack-ahorro">{ahorro > 0 && <span>Ahorra {ahorro} %</span>}</span>
        <span className="pp-pack-n">{cifra}</span>
        <span className="pp-pack-u">créditos</span>
        <span className="pp-pack-p">{precio}</span>
        <span className="pp-pack-cta">{cargando ? 'Abriendo el pago…' : 'Comprar'}</span>
      </button>
      {error && (
        <p className="pp-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
