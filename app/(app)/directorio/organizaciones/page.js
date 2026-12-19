'use client';

import { useEffect, useState } from 'react';
import { Grande, Pequena, IlustracionLogos } from '@/components/DirectorioTarjetas';
import DirectorioPestanasMovil from '@/components/DirectorioPestanasMovil';
import { SECCIONES_DIRECTORIO, FUSIONES } from '@/lib/directorio';

/**
 * Organizaciones: quien no es institución pero cuenta en asuntos públicos.
 *
 * Dos bloques, con las tarjetas de la portada del Directorio (19-12-2026):
 *   - Organizaciones: patronales y asociaciones sectoriales (una sola
 *     tarjeta con dos pestañas), sociedades estatales y corporaciones de
 *     derecho público.
 *   - Medios y actores sociales: prensa, radio y televisión, partidos,
 *     sindicatos, ONG y organismos internacionales.
 *
 * A diferencia de Instituciones, aquí las cifras se consultan en vivo: salen
 * de una sola fuente cargada de una vez (la Agenda de la Comunicación) y
 * no hay una cifra «de oficio» con la que contradecirse.
 */

// Ejemplos reales de cada sección, con su logo.
const EJEMPLOS = {
  patronales: [
    ['CEOE', 'Patronal', '2669.png'],
    ['CEPYME', 'Patronal', '2670.png'],
    ['Farmaindustria', 'Asociación sectorial', '3343.png'],
  ],
  'sociedades-estatales': [
    ['Aena', 'Sociedad estatal', '541.png'],
    ['Grupo Correos', 'Sociedad estatal', '554-m.png'],
    ['Mercasa', 'Sociedad estatal', '558.png'],
  ],
  'corporaciones-derecho-publico': [
    ['Cámara de Comercio de España', 'Cámara de Comercio', '574-v2.png'],
    ['Consejo General de la Abogacía Española', 'Consejo General', '2777-v2.png'],
    ['Consejo General de Colegios Oficiales de Farmacéuticos', 'Consejo General', '2787.png'],
  ],
};

function etiqueta(seccion, cifra) {
  if (!cifra) return seccion.unidad;
  if (cifra.personas === null || cifra.personas === undefined) return seccion.unidad;
  return `${seccion.unidad}, ${cifra.personas.toLocaleString('es-ES')} contactos`;
}

// Las secciones fusionadas (FUSIONES) se pintan como una sola tarjeta que
// enlaza a la primera; sus cifras se suman.
function tarjetasDe(bloque, cifras) {
  const vistas = new Set();
  const out = [];
  for (const s of SECCIONES_DIRECTORIO.filter((x) => x.bloque === bloque)) {
    if (!s.fusion) {
      out.push({ seccion: s, cifra: cifras[s.slug] });
      continue;
    }
    if (vistas.has(s.fusion)) continue;
    vistas.add(s.fusion);
    const grupo = SECCIONES_DIRECTORIO.filter((x) => x.fusion === s.fusion);
    const partes = grupo.map((x) => cifras[x.slug]).filter(Boolean);
    const cifra = partes.length
      ? {
          organizaciones: partes.reduce((n, p) => n + (p.organizaciones || 0), 0),
          personas: partes.some((p) => typeof p.personas === 'number')
            ? partes.reduce((n, p) => n + (p.personas || 0), 0)
            : null,
        }
      : null;
    out.push({ seccion: { ...FUSIONES[s.fusion], slug: s.slug, icono: s.icono }, cifra });
  }
  return out;
}

function datosTarjeta({ seccion, cifra }) {
  return {
    href: `/directorio/organizaciones/${seccion.slug}`,
    icono: seccion.icono,
    titulo: seccion.titulo,
    texto: seccion.descripcion,
    cifra: cifra?.organizaciones,
    etiqueta: etiqueta(seccion, cifra),
  };
}

export default function OrganizacionesPage() {
  const [cifras, setCifras] = useState({});

  useEffect(() => {
    let vivo = true;
    fetch('/api/directorio?vista=resumen')
      .then((r) => (r.ok ? r.json() : { cifras: {} }))
      .then((d) => {
        if (vivo) setCifras(d.cifras || {});
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);

  return (
    <div className="sec" style={{ maxWidth: 1080 }}>
      <DirectorioPestanasMovil activa="organizaciones" />
      <h1 style={{ fontSize: 21, fontWeight: 600, margin: '0 0 20px', letterSpacing: '-.3px' }}>Organizaciones</h1>
      <div className="gt-dir-tres">
        {tarjetasDe('organizaciones', cifras).map((t) => (
          <Grande key={t.seccion.slug} {...datosTarjeta(t)}>
            <IlustracionLogos filas={EJEMPLOS[t.seccion.slug] || []} />
          </Grande>
        ))}
      </div>

      <h2 style={{ fontSize: 17, fontWeight: 600, margin: '32px 0 14px', letterSpacing: '-.2px' }}>Medios y actores sociales</h2>
      <div className="gt-dir-tres">
        {tarjetasDe('medios', cifras).map((t) => (
          <Pequena key={t.seccion.slug} {...datosTarjeta(t)} />
        ))}
      </div>
    </div>
  );
}
