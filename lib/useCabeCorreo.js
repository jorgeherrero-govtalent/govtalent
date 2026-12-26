'use client';

import { useEffect } from 'react';

/**
 * Un correo y su botón de copiar se ven siempre enteros (Jorge, 26-12-2026):
 * si no caben en su hueco, la letra del correo se reduce lo justo, hasta
 * LETRA_MIN. Lo usa components/ConCopia.js; `ref`: el elemento que envuelve
 * el correo (su primer hijo) y el botón.
 *
 * En las tablas no hace falta mirar más allá de la celda: crecen o tienen
 * su propia barra de desplazamiento.
 */
const LETRA_MIN = 9.5;

export default function useCabeCorreo(ref, email) {
  useEffect(() => {
    const caja = ref.current;
    const texto = caja?.firstElementChild;
    if (!texto) return undefined;
    const propia = texto.style.fontSize;

    // Los contenedores que pueden recortarlo, de dentro afuera.
    const padres = [];
    for (let p = caja.parentElement; p && p !== document.body && padres.length < 8; p = p.parentElement) {
      if (p.tagName === 'TD') break;
      padres.push(p);
      const { overflowX } = getComputedStyle(p);
      if (overflowX === 'auto' || overflowX === 'scroll' || p.classList.contains('card')) break;
    }

    const ajustar = () => {
      texto.style.fontSize = propia;
      const entero = texto.scrollWidth;
      if (!entero) return;
      let sobra = Math.max(0, entero - texto.clientWidth);
      let salido = 0;
      // El botón puede quedar fuera de su propia caja sin ensancharla.
      const fin = caja.lastElementChild.getBoundingClientRect().right;
      let hijo = caja;
      for (const p of padres) {
        const s = getComputedStyle(p);
        if (s.display !== 'inline') {
          const borde = p.getBoundingClientRect().right - parseFloat(s.paddingRight || 0) - parseFloat(s.borderRightWidth || 0);
          salido = Math.max(salido, hijo.getBoundingClientRect().right - borde, fin - borde);
        }
        hijo = p;
      }
      sobra += salido;
      if (sobra <= 0.5) return;
      const letra = parseFloat(getComputedStyle(texto).fontSize);
      const nueva = Math.floor(((letra * (entero - sobra - 1)) / entero) * 10) / 10;
      texto.style.fontSize = `${Math.max(LETRA_MIN, nueva)}px`;
    };

    ajustar();
    // Al cambiar el ancho (ventana, menú lateral) y al llegar la tipografía.
    let ancho = padres.map((p) => p.clientWidth).join();
    const ro = new ResizeObserver(() => {
      const ahora = padres.map((p) => p.clientWidth).join();
      if (ahora === ancho) return;
      ajustar();
      ancho = padres.map((p) => p.clientWidth).join();
    });
    padres.forEach((p) => ro.observe(p));
    let vivo = true;
    document.fonts?.ready?.then(() => vivo && ajustar());
    return () => {
      vivo = false;
      ro.disconnect();
      texto.style.fontSize = propia;
    };
  }, [ref, email]);
}
