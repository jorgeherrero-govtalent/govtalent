'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { LEGISLATURA } from '@/lib/legislatura';

/**
 * Cinco caras en círculos solapados para la portada de Directorio, leídas en
 * vivo para que cambien solas. Mientras cargan, o si una foto falta o falla,
 * se ve un círculo gris.
 *   gobierno:  los cinco primeros por orden de protocolo.
 *   ministros: los cinco siguientes, para no repetir las mismas caras.
 *   mesa:      la Mesa del Congreso de la legislatura vigente, por orden de cargo.
 *   eurodiputados: presidencia y vicepresidencias del Parlamento Europeo.
 */
const TONOS = ['#d9d6cc', '#c9c5b9', '#e1ded5', '#bfbbae', '#d2cec3'];

function pedir(supabase, de) {
  if (de === 'mesa') {
    return supabase
      .from('es_committee_people')
      .select('nombre, photo_url, orden_cargo')
      .eq('committee_slug', 'mesa-del-congreso')
      .eq('legislature_code', LEGISLATURA.romana)
      .is('fecha_baja', null)
      .order('orden_cargo', { ascending: true })
      .limit(5)
      .then(({ data }) => (data || []).map((m) => ({ nombre: m.nombre, foto: m.photo_url })));
  }
  if (de === 'eurodiputados') {
    return supabase
      .from('eu_ep_governance')
      .select('full_name, photo_url, rank_order')
      .eq('body_type', 'institution')
      .order('rank_order', { ascending: true })
      .order('full_name', { ascending: true })
      .limit(5)
      .then(({ data }) => (data || []).map((m) => ({ nombre: m.full_name, foto: m.photo_url })));
  }
  return supabase
    .from('government_members')
    .select('full_name, photo_url, foto_storage_url, order_index')
    .eq('active', true)
    .order('order_index', { ascending: true })
    .limit(15)
    .then(({ data }) => {
      // Quien lleva dos carteras sale dos veces.
      const unicos = [...new Map((data || []).map((m) => [m.full_name, m])).values()];
      const desde = de === 'ministros' ? 5 : 0;
      return unicos.slice(desde, desde + 5).map((m) => ({ nombre: m.full_name, foto: m.foto_storage_url || m.photo_url }));
    });
}

function Cara({ persona, tono, tam }) {
  const [fallo, setFallo] = useState(false);
  const estilo = { width: tam, height: tam, borderRadius: '50%', border: '2px solid #fff', marginLeft: -7, flexShrink: 0, background: tono };
  if (!persona?.foto || fallo) return <span style={estilo} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={persona.foto} alt={persona.nombre} title={persona.nombre} loading="lazy" onError={() => setFallo(true)} style={{ ...estilo, objectFit: 'cover', objectPosition: 'center top' }} />
  );
}

export default function DirectorioCaras({ de = 'gobierno', tam = 30 }) {
  const [personas, setPersonas] = useState([]);
  useEffect(() => {
    let vivo = true;
    pedir(createClient(), de).then((l) => vivo && setPersonas(l));
    return () => {
      vivo = false;
    };
  }, [de]);

  return (
    <span style={{ display: 'flex', paddingLeft: 7 }}>
      {TONOS.map((tono, i) => (
        <Cara key={personas[i]?.nombre || i} persona={personas[i]} tono={tono} tam={tam} />
      ))}
    </span>
  );
}
