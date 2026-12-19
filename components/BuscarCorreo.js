'use client';

import { useEffect, useState } from 'react';
import BuscarCorreoModal from '@/components/BuscarCorreoModal';
import { limpiarEmail, VerificarCorreo } from '@/components/ContactosUI';
import { CorreoConMarca } from '@/components/CorreoMarcas';
import ConCopia from '@/components/ConCopia';

/**
 * «Buscar correo» en las fichas (Organizaciones, diputados, asesores,
 * cargos de la AGE, direcciones generales de la Comisión, Base de datos).
 *
 * Solo para quien tiene el Directorio y solo en personas sin correo. Si el
 * correo ya se encontró antes (caché compartida), se enseña en su lugar,
 * con la fuente.
 *
 *   const { encontrados, apuntar } = useCorreosEncontrados(ids, activo);
 *   <BuscarCorreo persona={{ id, nombre, cargo }} encontrado={encontrados[id]} onResultado={(r) => apuntar(id, r)} />
 */

export function useCorreosEncontrados(ids, activo = true) {
  const [encontrados, setEncontrados] = useState({});
  // Correos probables por el patrón del organismo (sql/86).
  const [probables, setProbables] = useState({});
  // Los de la fuente: el suyo, el general y el teléfono.
  const [publicados, setPublicados] = useState({});
  // Por quién ya se ha preguntado: sin nada aquí, es que aún está en camino.
  const [listos, setListos] = useState(() => new Set());
  const clave = activo ? (ids || []).filter(Boolean).join('|') : '';

  useEffect(() => {
    if (!clave) return;
    let vivo = true;
    fetch('/api/contactos/enriquecidos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: clave.split('|') }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (vivo && j?.resultados) setEncontrados((prev) => ({ ...prev, ...j.resultados }));
        if (vivo && j?.probables) setProbables((prev) => ({ ...prev, ...j.probables }));
        if (vivo && j?.publicados) setPublicados((prev) => ({ ...prev, ...j.publicados }));
      })
      .catch(() => {})
      .finally(() => vivo && setListos((prev) => new Set([...prev, ...clave.split('|')])));
    return () => {
      vivo = false;
    };
  }, [clave]);

  function apuntar(id, r) {
    if (r?.estado === 'encontrado' && r.email) setEncontrados((prev) => ({ ...prev, [id]: r }));
  }

  return { encontrados, probables, publicados, listos, apuntar };
}

const ENLACE = { fontSize: 12, color: '#3d3a35', textDecoration: 'none', borderBottom: '1px solid #e0dfd8', whiteSpace: 'nowrap' };

/** El correo encontrado: verificado, probable o el genérico de su organismo. */
export function CorreoEncontrado({ r }) {
  const email = limpiarEmail(r?.email);
  if (!email) return null;
  const correo = <ConCopia email={email}><a href={`mailto:${email}`} style={ENLACE}>{email}</a></ConCopia>;
  if (!r.calidad) return correo;
  return (
    <CorreoConMarca verificado={r.calidad === 'verificado'} debajo={<span style={{ fontSize: 11.5, color: '#6b6b70' }}>Su servidor no permite verificar</span>}>
      {correo}
    </CorreoConMarca>
  );
}

/** Un correo probable: deducido del patrón del organismo, con «Verificar». */
export function CorreoProbable({ id, p: inicial, onCambio }) {
  const [p, setP] = useState(inicial || null);
  useEffect(() => setP(inicial || null), [inicial]);
  const cambiar = (n) => {
    setP(n);
    if (onCambio) onCambio(n);
  };
  if (!p?.email) return null;
  return (
    <CorreoConMarca verificado={p.verificado} debajo={id ? <VerificarCorreo id={id} p={p} onCambio={cambiar} /> : null}>
      <ConCopia email={p.email}><a href={`mailto:${p.email}`} style={ENLACE}>{p.email}</a></ConCopia>
    </CorreoConMarca>
  );
}

/** El botón (o el correo, si ya se encontró). */
export default function BuscarCorreo({ persona, encontrado, probable, onResultado, alinear = 'right' }) {
  const [abierto, setAbierto] = useState(false);
  // El resultado se pasa a la ficha al cerrar el modal: si se pasara al
  // llegar, el botón se cambiaría por el correo y el modal se cerraría solo.
  const [pendiente, setPendiente] = useState(null);
  const [prob, setProb] = useState(probable || null);
  useEffect(() => setProb(probable || null), [probable]);
  if (!persona?.id) return null;
  // Un correo genérico (comunicacion@, prensa@…): se enseña.
  const generico = !!encontrado && encontrado.tipo !== 'personal';
  // «Buscar correo» solo sale cuando no hay ningún correo que enseñar, ni
  // probable ni encontrado: entonces es una búsqueda fuera de GovTalent, a
  // 6 créditos. Si hay correo, se enseña y ya está (decisión de Jorge,
  // 11-11-2026; antes salía también con un probable no verificable o con
  // un correo genérico).
  const conBuscar = !prob && !generico;
  if (encontrado && !generico) return <CorreoEncontrado r={encontrado} />;
  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: alinear === 'right' ? 'flex-end' : 'flex-start', gap: 6 }}>
      {generico ? <CorreoEncontrado r={encontrado} /> : null}
      {probable ? <CorreoProbable id={persona.id} p={probable} onCambio={setProb} /> : null}
      {conBuscar ? (
        <button
        type="button"
        onClick={() => setAbierto(true)}
        title="Buscar correo"
        aria-label={`Buscar el correo de ${persona.nombre}`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          border: '.5px solid #cfc9f8',
          background: '#fff',
          borderRadius: 7,
          padding: '4px 9px',
          fontFamily: 'inherit',
          fontSize: 11.5,
          color: '#5443d6',
          cursor: 'pointer',
          flexShrink: 0,
          whiteSpace: 'nowrap',
        }}
      >
        <i className="ti ti-search" style={{ fontSize: 13 }} aria-hidden="true"></i>
        {generico ? 'Buscar su correo nominativo' : 'Buscar correo'}
        </button>
      ) : null}
      {abierto ? (
        <BuscarCorreoModal
          persona={persona}
          onClose={() => {
            setAbierto(false);
            if (pendiente && onResultado) onResultado(pendiente);
          }}
          onResultado={setPendiente}
        />
      ) : null}
    </span>
  );
}
