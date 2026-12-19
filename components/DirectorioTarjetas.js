import Link from 'next/link';
import LogoOrg from '@/components/LogoOrg';

/**
 * Las tarjetas del Directorio (estilos .gt-dir-* en globals.css): las mismas
 * en la portada, en Instituciones y en Organizaciones (Jorge, 19-12-2026).
 *   Grande:    ilustración sobre fondo de puntos arriba (children) y texto.
 *   Pequena:   icono morado, título y texto.
 * cifra/etiqueta: opcionales, al pie. cifra null mientras carga.
 */
function Cifra({ cifra, etiqueta }) {
  if (!etiqueta) return null;
  return (
    <span className="gt-dir-cifra">
      <b>{cifra === null || cifra === undefined ? '—' : cifra.toLocaleString('es-ES')}</b> {etiqueta}
    </span>
  );
}

export function Grande({ href, icono, titulo, texto, cifra, etiqueta, children }) {
  return (
    <Link href={href} className="gt-dir-grande">
      {children}
      <div className="gt-dir-pie">
        <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <i className={`ti ${icono}`} style={{ fontSize: 20, color: '#1a1a18' }} aria-hidden="true" />
          <b className="gt-dir-tit">{titulo}</b>
        </span>
        <span style={{ color: '#55524c', fontSize: 14, lineHeight: 1.45 }}>{texto}</span>
        <Cifra cifra={cifra} etiqueta={etiqueta} />
      </div>
    </Link>
  );
}

/** muestra: caras, banderas o logos, a la derecha del icono. */
export function Pequena({ href, icono, titulo, texto, cifra, etiqueta, muestra = null }) {
  return (
    <Link href={href} className="gt-dir-peq">
      <span className="gt-dir-cab">
        <span className="gt-dir-ico">
          <i className={`ti ${icono}`} style={{ fontSize: 18, color: '#6d5aef' }} aria-hidden="true" />
        </span>
        {muestra}
      </span>
      <b style={{ fontSize: 15.5 }}>{titulo}</b>
      <span style={{ color: '#55524c', fontSize: 13.5, lineHeight: 1.45 }}>{texto}</span>
      <Cifra cifra={cifra} etiqueta={etiqueta} />
    </Link>
  );
}

const LOGOS = 'https://ozerphqxzpinqedlxwvs.supabase.co/storage/v1/object/public/directorio-logos/';

/** Círculos solapados, como las caras: nodos de 28 px. */
export function Circulos({ children }) {
  return (
    <span style={{ display: 'flex', paddingLeft: 7 }} aria-hidden="true">
      {children.map((c, i) => (
        <span key={i} style={{ width: 28, height: 28, borderRadius: '50%', border: '2px solid #fff', marginLeft: -7, background: '#fff', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 0 0 .5px #e0dfd8' }}>
          {c}
        </span>
      ))}
    </span>
  );
}

/** logos: [[nombre, fichero]]. */
export function CirculosLogos({ logos }) {
  return <Circulos>{logos.map(([n, f]) => <LogoOrg key={n} nombre={n} logo={`${LOGOS}${f}`} tam={24} />)}</Circulos>;
}

/** filas: [[nombre, tipo, fichero del logo]], ejemplos reales del directorio. */
export function IlustracionLogos({ filas }) {
  return (
    <div className="gt-dir-ilu" aria-hidden="true">
      <div className="gt-dir-mini" style={{ padding: '8px 14px', gap: 0 }}>
        {filas.map(([t, tipo, logo], i) => (
          <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: i ? '1px solid #efeee8' : 'none' }}>
            <LogoOrg nombre={t} logo={`${LOGOS}${logo}`} tam={28} />
            <span style={{ display: 'flex', flexDirection: 'column', gap: 1, flex: 1, minWidth: 0 }}>
              <span style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t}</span>
              <span style={{ fontSize: 11.5, color: '#6e6a63' }}>{tipo}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
