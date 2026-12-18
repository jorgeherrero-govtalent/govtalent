'use client';

import { useEffect, useState } from 'react';
import BuscarCorreoModal from '@/components/BuscarCorreoModal';
import { limpiarEmail, etiquetaProbable, estiloEtiquetaProbable, VerificarCorreo } from '@/components/ContactosUI';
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
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [clave]);

  function apuntar(id, r) {
    if (r?.estado === 'encontrado' && r.email) setEncontrados((prev) => ({ ...prev, [id]: r }));
  }

  return { encontrados, probables, apuntar };
}

/** El correo encontrado, con su fuente. */
export function CorreoEncontrado({ r, alinear = 'right' }) {
  const email = limpiarEmail(r?.email);
  if (!email) return null;
  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: alinear === 'right' ? 'flex-end' : 'flex-start', gap: 1, minWidth: 0 }}>
      <ConCopia email={email}><a href={`mailto:${email}`} style={{ fontSize: 12, color: '#3d3a35', textDecoration: 'none', borderBottom: '1px solid #e0dfd8', overflowWrap: 'anywhere' }}>
        {email}
      </a></ConCopia>
      {r.calidad ? (
        <span style={{ fontSize: 10.5, color: '#a8a49c' }}>{r.calidad === 'verificado' ? 'Verificado' : 'Probable, no verificable en su servidor'}</span>
      ) : null}
    </span>
  );
}

/** Un correo probable: deducido del patrón del organismo, con «Verificar». */
export function CorreoProbable({ id, p: inicial, alinear = 'right', onCambio }) {
  const [p, setP] = useState(inicial || null);
  useEffect(() => setP(inicial || null), [inicial]);
  const cambiar = (n) => {
    setP(n);
    if (onCambio) onCambio(n);
  };
  if (!p?.email) return null;
  return (
    <span
      style={{ display: 'inline-flex', flexDirection: 'column', alignItems: alinear === 'right' ? 'flex-end' : 'flex-start', gap: 1, minWidth: 0 }}
    >
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <ConCopia email={p.email}><a href={`mailto:${p.email}`} style={{ fontSize: 12, color: '#3d3a35', textDecoration: 'none', borderBottom: p.verificado ? '1px solid #cfc9f8' : '1px dashed #cfc9f8', overflowWrap: 'anywhere' }}>
          {p.email}
        </a></ConCopia>
        <span style={{ fontSize: 10, fontWeight: 600, borderRadius: 999, padding: '1px 7px', ...estiloEtiquetaProbable(p) }}>{etiquetaProbable(p)}</span>
      </span>
      {id ? (
        <span style={{ marginTop: 4 }}>
          <VerificarCorreo id={id} p={p} onCambio={cambiar} alinear={alinear} />
        </span>
      ) : null}
    </span>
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
  if (encontrado && !generico) return <CorreoEncontrado r={encontrado} alinear={alinear} />;
  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: alinear === 'right' ? 'flex-end' : 'flex-start', gap: 6 }}>
      {generico ? <CorreoEncontrado r={encontrado} alinear={alinear} /> : null}
      {probable ? <CorreoProbable id={persona.id} p={probable} alinear={alinear} onCambio={setProb} /> : null}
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
