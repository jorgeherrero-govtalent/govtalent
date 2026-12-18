// =====================================================================
// Buscador unificado: el correo de una persona, solo cuando se pide.
//   1. Dentro de GovTalent (gratis): si ya lo tenemos, ese.
//   2. FullEnrich (1 crédito si lo encuentra).
//   3. MillionVerifier comprueba que existe, y valorarCorreo (unir.js)
//      decide si es «verificado», «probable» o no se enseña.
// FullEnrich tarda: se pide, se devuelve un identificador y se pregunta
// después con `recoger`, que no vuelve a gastar. Solo servidor.
// =====================================================================

import { buscarDentro } from '@/lib/dentroDelDirectorio';
import { nombreNatural } from '@/lib/fuentes/comparar';
import { hay, pedirCorreos, resultado } from '@/lib/fuentes/fullenrich';
import { hayVerificador, verificarCorreo } from '@/lib/verificarCorreo';
import { nombreInstitucion } from '@/lib/lugares';
import { mismaPersona, mismaCasa, valorarCorreo } from './unir';

const ENLACE = /^https:\/\/www\.linkedin\.com\/in\/[^/\s?]+$/;

/** Limpia lo que llega del navegador. null si no basta para buscar. */
export function leerPersona(p = {}) {
  const t = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
  const nombre = nombreNatural(t(p.nombre, 120));
  const organizacion = t(p.organizacion, 160);
  if (nombre.split(/\s+/).length < 2 || !organizacion) return null;
  const linkedin = t(p.linkedin, 300);
  return { nombre, organizacion, linkedin: ENLACE.test(linkedin) ? linkedin : null, web: t(p.web, 200) || null, ubicacion: t(p.ubicacion, 160) };
}

export async function pedirCorreo(admin, persona) {
  const dentro = await buscarDentro(admin, persona.nombre, persona.organizacion);
  const suya = dentro.find((f) => f.email && mismaPersona(persona.nombre, f.nombre) && mismaCasa(persona.organizacion, nombreInstitucion(f)));
  if (suya) return { estado: 'verificado', email: suya.email, motivo: 'Está en el directorio de GovTalent', origen: 'GovTalent', creditos: 0 };
  if (!hay()) return { estado: 'no_encontrado', motivo: 'Falta la clave de FullEnrich', creditos: 0 };
  const [pila, ...resto] = persona.nombre.split(/\s+/);
  const id = await pedirCorreos([{ pila, apellidos: resto.join(' '), institucion: persona.organizacion, linkedin: persona.linkedin }]);
  return { estado: 'pendiente', id };
}

export async function recoger(id, persona) {
  const r = await resultado(id, 1);
  if (!r.listo) return { estado: 'pendiente', id };
  if (r.estado === 'CREDITS_INSUFFICIENT') return { estado: 'no_encontrado', motivo: 'No quedan créditos en FullEnrich', creditos: 0 };
  const { correos, estado } = r.filas[0];
  const email = correos[0] || null;
  const verificador = email && hayVerificador() ? (await verificarCorreo(email)).resultado : null;
  return {
    ...valorarCorreo({ email, estado, verificador, nombre: persona.nombre, web: persona.web, enEspana: !persona.ubicacion || /spain|españa/i.test(persona.ubicacion) }),
    origen: 'FullEnrich',
    creditos: r.creditos,
  };
}
