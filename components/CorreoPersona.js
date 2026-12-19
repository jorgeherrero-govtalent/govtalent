'use client';

import { useEffect, useState } from 'react';
import BuscarCorreo, { CorreoEncontrado, CorreoProbable } from '@/components/BuscarCorreo';
import { limpiarEmail, PASOS_CORREO } from '@/components/ContactosUI';
import ConCopia from '@/components/ConCopia';
import EnCurso from '@/components/EnCurso';

/**
 * El correo de una persona, igual en la Base de datos y en el Directorio
 * (Jorge, 19-12-2026: Rafael Sánchez salía con rsanchez@cersa-sme.es en su
 * ficha y con direccion@cersa-sme.es en la Base de datos). El orden es uno:
 *   1. el suyo publicado;
 *   2. el suyo encontrado;
 *   3. el suyo verificado o probable;
 *   4. el general de su unidad u organización, debajo, mientras el suyo no
 *      esté verificado.
 * Sin ninguno, «Buscar correo».
 */
export default function CorreoPersona({ persona, email, general, encontrado, probable, onResultado, buscando = false, onDetener = null }) {
  const [prob, setProb] = useState(probable || null);
  useEffect(() => setProb(probable || null), [probable]);

  const suyo = limpiarEmail(email);
  if (suyo) return <Enlace email={suyo} />;
  if (buscando) return <EnCurso pasos={PASOS_CORREO} icono="ti-mail-search" onDetener={onDetener} />;

  const gen = limpiarEmail(general);
  const hallado = encontrado?.tipo === 'personal' ? encontrado : null;
  // Ninguna forma de su dirección existe: si hay uno general, vale más ese.
  const deducido = !hallado && prob?.email && !(prob.noConfirmado && gen) ? prob : null;
  const seguro = hallado ? hallado.calidad === 'verificado' : !!deducido?.verificado;
  if (!hallado && !deducido && !gen) return <BuscarCorreo persona={persona} encontrado={encontrado} onResultado={onResultado} alinear="left" />;
  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
      {hallado ? <CorreoEncontrado r={hallado} /> : deducido ? <CorreoProbable id={persona.id} p={deducido} onCambio={setProb} /> : null}
      {gen && !seguro ? (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Enlace email={gen} />
          <span className="gt-etq">General</span>
        </span>
      ) : null}
    </span>
  );
}

function Enlace({ email }) {
  return (
    <ConCopia email={email}>
      <a href={`mailto:${email}`} className="gt-correo">{email}</a>
    </ConCopia>
  );
}
