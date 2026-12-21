'use client';

import { useEffect } from 'react';

/**
 * Todos los cuadros de texto de varias líneas crecen hacia abajo
 * conforme se escribe, como el cuadro de un chat (decisión de Jorge,
 * 21-12-2026: «es importante para la legibilidad»). Se lee entero sin
 * barra de scroll ni texto cortado.
 *
 * Va una vez en el layout raíz y vale para cualquier <textarea>: el
 * alto mínimo lo siguen marcando sus rows o su CSS, y a partir de ahí
 * crece hasta el 60 % de la ventana; más allá, scroll dentro. Un
 * textarea con data-fijo se queda como está.
 */

const MAX = 0.6;
// Lo último medido de cada textarea: si no ha cambiado ni el texto ni el
// ancho, no se vuelve a medir (medir obliga al navegador a recolocar).
const medido = new WeakMap();

function ajustar(el, forzar = false) {
  if (!el || el.tagName !== 'TEXTAREA' || el.dataset.fijo !== undefined) return;
  const clave = `${el.value.length}:${el.value.slice(-40)}:${el.clientWidth}:${window.innerHeight}`;
  if (!forzar && medido.get(el) === clave) return;
  medido.set(el, clave);
  const max = Math.round(window.innerHeight * MAX);
  el.style.height = 'auto';
  const cs = window.getComputedStyle(el);
  const borde = (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
  const alto = el.scrollHeight + (cs.boxSizing === 'border-box' ? borde : 0);
  el.style.height = `${Math.min(alto, max)}px`;
  el.style.overflowY = alto > max ? 'auto' : 'hidden';
}

function ajustarTodos(raiz = document) {
  raiz.querySelectorAll?.('textarea').forEach(ajustar);
}

export default function TextareasQueCrecen() {
  useEffect(() => {
    let pendiente = 0;
    const luego = () => {
      cancelAnimationFrame(pendiente);
      pendiente = requestAnimationFrame(() => ajustarTodos());
    };
    const alEscribir = (e) => ajustar(e.target, true);
    document.addEventListener('input', alEscribir, true);
    document.addEventListener('focusin', alEscribir, true);
    // React cambia el valor sin evento input (al vaciar tras enviar, al
    // cargar un texto guardado): se reajusta tras cada cambio del DOM y
    // tras cada clic o tecla.
    document.addEventListener('click', luego, true);
    document.addEventListener('keyup', luego, true);
    window.addEventListener('resize', luego);
    const obs = new MutationObserver(luego);
    obs.observe(document.body, { childList: true, subtree: true });
    luego();
    return () => {
      document.removeEventListener('input', alEscribir, true);
      document.removeEventListener('focusin', alEscribir, true);
      document.removeEventListener('click', luego, true);
      document.removeEventListener('keyup', luego, true);
      window.removeEventListener('resize', luego);
      obs.disconnect();
      cancelAnimationFrame(pendiente);
    };
  }, []);
  return null;
}
