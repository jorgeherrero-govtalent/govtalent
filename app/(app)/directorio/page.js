import DirectorioCaras from '@/components/DirectorioCaras';
import BanderaCcaa from '@/components/BanderaCcaa';
import { LEGISLATURA } from '@/lib/legislatura';
import { Grande, Pequena, IlustracionLogos, Circulos, CirculosLogos } from '@/components/DirectorioTarjetas';

/**
 * Portada de Directorio (10-11-2026; canvas «GovTalent: navegación con
 * tres productos», «Portada 4. Tarjetas ilustradas»).
 *
 * Es la entrada «Directorio» del menú: dos tarjetas grandes, Instituciones
 * y Organizaciones, con una ilustración sobre fondo de puntos en la mitad
 * de arriba (estilo del modal «Crear campaña» de Enginy), y una fila «Más
 * consultados». Sin subtítulo (decisión de Jorge). Las ilustraciones son
 * dibujos con ejemplos reales: el Congreso con su Mesa (leída en vivo,
 * components/DirectorioCaras.js) y tres organizaciones del directorio.
 */

const MAS_CONSULTADOS = [
  { href: '/institutions/ministries', icono: 'ti-building-bank', titulo: 'Ministerios', texto: 'Organigramas y altos cargos de cada ministerio.', muestra: <DirectorioCaras de="ministros" tam={28} /> },
  { href: '/institutions/comunidades', icono: 'ti-map', titulo: 'Comunidades autónomas', texto: 'Gobiernos y parlamentos de las 17 comunidades.', muestra: <Circulos>{['Andalucía', 'Cataluña', 'Galicia', 'Madrid', 'País Vasco'].map((c) => <BanderaCcaa key={c} ccaa={c} ancho={42} />)}</Circulos> },
  { href: '/institutions/eu-parliament', icono: 'ti-building-arch', titulo: 'Parlamento Europeo', texto: 'Eurodiputados, comisiones y grupos políticos.', muestra: <DirectorioCaras de="eurodiputados" tam={28} /> },
  { href: '/directorio/organizaciones/patronales', icono: 'ti-building-factory-2', titulo: 'Patronales y asociaciones', texto: 'Quién representa a cada sector.', muestra: <CirculosLogos logos={[['CEOE', '2669.png'], ['CEPYME', '2670.png'], ['Farmaindustria', '3343.png']]} /> },
];

function IlustracionInstituciones() {
  return (
    <div className="gt-dir-ilu" aria-hidden="true">
      <span className="gt-dir-chip">Actualizada legislatura {LEGISLATURA.romana}</span>
      <div className="gt-dir-mini">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ width: 30, height: 30, borderRadius: 8, background: '#f0efe9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <i className="ti ti-building-community" style={{ fontSize: 17, color: '#1a1a18' }} />
          </span>
          <b style={{ fontSize: 14.5 }}>Congreso de los Diputados</b>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingLeft: 14, borderLeft: '2px solid #e5e4de', marginLeft: 14 }}>
          <span style={{ fontSize: 12.5, color: '#55524c' }}>Mesa del Congreso</span>
          <span style={{ fontSize: 12.5, color: '#55524c' }}>350 diputados</span>
        </div>
        <div style={{ borderTop: '1px solid #efeee8', paddingTop: 10 }}>
          <DirectorioCaras de="mesa" />
        </div>
      </div>
    </div>
  );
}

// Ejemplos reales del directorio, con su logo (ids 2669, 574 y 2777).
const EJEMPLOS = [
  ['CEOE', 'Patronal', '2669.png'],
  ['Cámara de Comercio de España', 'Cámara de Comercio', '574-v2.png'],
  ['Consejo General de la Abogacía Española', 'Consejo General', '2777-v2.png'],
];

export default function DirectorioPortada() {
  return (
    <div className="sec" style={{ maxWidth: 1080 }}>
      <h1 style={{ fontSize: 21, fontWeight: 600, margin: '0 0 20px', letterSpacing: '-.3px' }}>Directorio</h1>

      <div className="gt-dir-dos">
        <Grande href="/institutions" icono="ti-building-bank" titulo="Instituciones" texto="Congreso, Senado, Gobierno, comunidades autónomas y Unión Europea.">
          <IlustracionInstituciones />
        </Grande>
        <Grande href="/directorio/organizaciones" icono="ti-users" titulo="Organizaciones" texto="Patronales, asociaciones, corporaciones, empresa pública y medios.">
          <IlustracionLogos filas={EJEMPLOS} />
        </Grande>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 26 }}>
        <span style={{ alignSelf: 'flex-start', fontSize: 13, color: '#6d5aef', fontWeight: 600, background: '#f3f1fe', borderRadius: 7, padding: '4px 10px' }}>
          Más consultados
        </span>
        <div className="gt-dir-cuatro">
          {MAS_CONSULTADOS.map((m) => (
            <Pequena key={m.href} {...m} />
          ))}
        </div>
      </div>
    </div>
  );
}
