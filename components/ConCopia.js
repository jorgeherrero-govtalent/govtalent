'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from '@/lib/toast';
import useCabeCorreo from '@/lib/useCabeCorreo';

/**
 * Un correo con su botón de copiar al lado (Jorge, 18-12-2026: «en toda la
 * plataforma, siempre»). Envuelve lo que ya pinta el correo:
 *   <ConCopia email={x}><a href={`mailto:${x}`}>{x}</a></ConCopia>
 */
export default function ConCopia({ email, children }) {
  const [copiado, setCopiado] = useState(false);
  const reloj = useRef(null);
  const caja = useRef(null);
  useCabeCorreo(caja, email);
  useEffect(() => () => clearTimeout(reloj.current), []);

  const copiar = async (e) => {
    // Muchas filas se abren al pulsarlas: copiar no es abrir.
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(email);
      setCopiado(true);
      clearTimeout(reloj.current);
      reloj.current = setTimeout(() => setCopiado(false), 1600);
    } catch {
      toast('No se ha podido copiar');
    }
  };

  return (
    <span className="gt-copia" ref={caja}>
      {children}
      <button type="button" onClick={copiar} aria-label={copiado ? 'Correo copiado' : `Copiar ${email}`} title={copiado ? 'Copiado' : 'Copiar'}>
        <i className={`ti ${copiado ? 'ti-check' : 'ti-copy'}`} aria-hidden="true" />
      </button>
    </span>
  );
}
