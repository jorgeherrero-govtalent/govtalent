import Link from 'next/link';
import { Pequena } from '@/components/DirectorioTarjetas';
import DirectorioPestanasMovil from '@/components/DirectorioPestanasMovil';

/**
 * Portada de Instituciones, dividida en España y Unión Europea (10-11-2026),
 * igual que Regulatorio: /institutions es España y
 * /institutions/union-europea es la UE, con pestañas arriba.
 *
 * Directorio institucional.
 *
 * Las tarjetas son las de la portada del Directorio (19-12-2026). (La tarjeta negra de la Base de datos pasó al
 * menú el 05-10-2026.)
 *
 * Dos cambios respecto a la lista anterior.
 *
 * España va antes que Europa. Quien usa esto busca antes un director
 * general que un jefe de unidad de la Comisión, y la lista lo tenía al
 * revés.
 *
 * Y cada tarjeta lleva su cifra, consultada en vivo. El subtítulo decía
 * "más de 3.000" con un margen deliberadamente amplio para no tener que
 * mantenerlo; con las cifras en las tarjetas eso ya no hace falta, y
 * además dicen algo útil: 77 organismos y 720 eurodiputados sitúan el
 * tamaño de cada sección antes de entrar.
 *
 * No llevan las líneas ornamentales del regulatorio. Allí acompañan a
 * algo que se mueve; un directorio es estático y una curva sugeriría una
 * actividad que no existe.
 */

/**
 * CIFRAS FIJAS. HAY QUE MANTENERLAS A MANO.
 *
 * Se fijaron a petición: son las cifras "de oficio", las que diría un
 * profesional del sector, y no siempre coinciden con lo que devuelve la
 * base de datos.
 *
 * QUÉ VA DELANTE Y QUÉ VA DETRÁS. El número grande es la unidad
 * institucional —22 ministerios, 350 diputados, 27 comisarios— y el
 * volumen de personas va en la etiqueta. Antes estaba al revés en
 * Ministerios y en la Comisión, y eso hacía dos cosas malas: ponía el
 * foco en un recuento interno en vez de en la institución, y dejaba las
 * cinco tarjetas sumando 3.500 cargos cuando el login habla de más de
 * 12.000. Quien entra por el login y suma lo que ve, resta credibilidad.
 *
 * Dos discrepancias conocidas a día de hoy:
 *   - deputies devuelve 351 filas y aquí se dice 350, que son los
 *     escaños reales del Congreso. Sobra una fila en la tabla.
 *   - eu_committees_directory devuelve 26 y aquí se dice 22, que son
 *     las comisiones permanentes; las otras cuatro son subcomisiones o
 *     comisiones especiales.
 *
 * Mientras esas dos diferencias existan, consultarlas en vivo haría que
 * la portada y la sección se contradijeran a la vista. Cuando se limpie
 * la tabla de diputados y haya con qué filtrar las comisiones del PE,
 * esto debería volver a ser una consulta: un número escrito a mano
 * envejece solo y nadie se entera.
 *
 * Los separadores de millar de las etiquetas van escritos a mano porque
 * son parte de la cadena; solo el número grande pasa por
 * toLocaleString.
 */
const CIFRAS = {
  ministerios: { n: 22, etiqueta: 'ministerios, 820 altos cargos' },
  // Los 321 asesores son los mismos que cuentan las tarjetas de grupos
  // parlamentarios: activos y sin objeción. Si esa cifra se mueve, hay
  // que tocarla aquí también.
  congreso: { n: 350, etiqueta: 'diputados, 321 asesores de la XV' },
  // Senadores de la XVI al constituirse la Cámara (sql/159, 23-12-2026).
  senado: { n: 267, etiqueta: 'senadores de la XVI Legislatura' },
  organismos: { n: 77, etiqueta: 'organismos' },
  // Solo los parlamentos desde el 14-10-2026: los 17 y las asambleas de
  // Ceuta y Melilla. Gobiernos y TSJ, en la Base de datos.
  comunidades: { n: 19, etiqueta: 'parlamentos, diputados, grupos y técnicos' },
  parlamentoUe: { n: 720, etiqueta: 'eurodiputados, 22 comisiones' },
  comisionUe: { n: 27, etiqueta: 'comisarios, 2.096 cargos y funcionarios en DG' },
};

const ESTRELLAS = [
  [9, 3], [10.5, 3.4], [11.6, 4.5], [12, 6], [11.6, 7.5], [10.5, 8.6],
  [9, 9], [7.5, 8.6], [6.4, 7.5], [6, 6], [6.4, 4.5], [7.5, 3.4],
];

function Bandera({ pais }) {
  if (pais === 'ue') {
    return (
      <svg viewBox="0 0 18 12" width="15" height="10" role="img" aria-label="Unión Europea" style={{ display: 'block', flexShrink: 0 }}>
        <rect width="18" height="12" rx="2" fill="#003399" />
        <g fill="#FFCC00">
          {ESTRELLAS.map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r="0.55" />
          ))}
        </g>
      </svg>
    );
  }
  if (pais === 'es') {
    return (
      <svg viewBox="0 0 18 12" width="15" height="10" role="img" aria-label="España" style={{ display: 'block', flexShrink: 0 }}>
        <rect width="18" height="12" rx="2" fill="#C60B1E" />
        <rect y="3" width="18" height="6" fill="#FFC400" />
      </svg>
    );
  }
  return null;
}

const AMBITOS = {
  espana: { titulo: 'España', pais: 'es', href: '/institutions' },
  ue: { titulo: 'Unión Europea', pais: 'ue', href: '/institutions/union-europea' },
};

export default function InstitucionesPortada({ ambito = 'espana' }) {
  return (
    <div className="sec" style={{ maxWidth: 1080 }}>
      <DirectorioPestanasMovil activa="instituciones" />
      <h1 style={{ fontSize: 21, fontWeight: 600, margin: '0 0 12px', letterSpacing: '-.3px' }}>Instituciones</h1>
      <nav aria-label="Ámbito" style={{ display: 'flex', gap: 4, borderBottom: '1px solid #e5e4de', marginBottom: 18 }}>
        {Object.entries(AMBITOS).map(([id, a]) => {
          const on = id === ambito;
          return (
            <Link
              key={id}
              href={a.href}
              aria-current={on ? 'page' : undefined}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                fontSize: 13.5,
                fontWeight: on ? 600 : 500,
                color: on ? '#1a1a18' : '#57534e',
                borderBottom: `2px solid ${on ? '#1a1a18' : 'transparent'}`,
                marginBottom: -1,
                padding: '9px 12px',
                textDecoration: 'none',
              }}
            >
              <Bandera pais={a.pais} />
              {a.titulo}
            </Link>
          );
        })}
      </nav>

      <div className={ambito === 'ue' ? 'gt-dir-dos' : 'gt-dir-tres'}>
        {ambito === 'ue' ? (
          <>
        <Pequena
          href="/institutions/eu-parliament"
          icono="ti-building-arch"
          titulo="Parlamento Europeo"
          texto="Eurodiputados, comisiones, grupos políticos y órganos de gobierno."
          cifra={CIFRAS.parlamentoUe.n}
          etiqueta={CIFRAS.parlamentoUe.etiqueta}
        />
        <Pequena
          href="/institutions/eu-commission"
          icono="ti-building-skyscraper"
          titulo="Comisión Europea"
          texto="Comisarios, gabinetes, direcciones generales y jefes de unidad."
          cifra={CIFRAS.comisionUe.n}
          etiqueta={CIFRAS.comisionUe.etiqueta}
        />
          </>
        ) : (
          <>
        <Pequena
          href="/institutions/deputies"
          icono="ti-building-community"
          titulo="Congreso de los Diputados"
          texto="Diputados, órganos de gobierno, comisiones, grupos parlamentarios y sus asesores."
          cifra={CIFRAS.congreso.n}
          etiqueta={CIFRAS.congreso.etiqueta}
        />
        <Pequena
          href="/institutions/senado"
          icono="ti-building-monument"
          titulo="Senado"
          texto="Senadores electos y designados por las comunidades, órganos de gobierno y grupos parlamentarios."
          cifra={CIFRAS.senado.n}
          etiqueta={CIFRAS.senado.etiqueta}
        />
        <Pequena
          href="/institutions/ministries"
          icono="ti-building-bank"
          titulo="Ministerios"
          texto="Ministros, secretarios de Estado, direcciones generales y gabinetes."
          cifra={CIFRAS.ministerios.n}
          etiqueta={CIFRAS.ministerios.etiqueta}
        />
        {/* Las comunidades: solo sus parlamentos (14-10-2026). Gobiernos y
            TSJ, en la Base de datos. También cuadra la rejilla. */}
        <Pequena
          href="/institutions/comunidades"
          icono="ti-map"
          titulo="Comunidades autónomas"
          texto="Gobiernos y parlamentos de las 17 comunidades, y las asambleas de Ceuta y Melilla."
          cifra={CIFRAS.comunidades.n}
          etiqueta={CIFRAS.comunidades.etiqueta}
        />
        {/* Los organismos van aparte de Ministerios: no son parte de un
            ministerio sino entes con personalidad jurídica propia, y
            varios —CNMC, AEPD— son autoridades independientes. */}
        <Pequena
          href="/institutions/organismos"
          icono="ti-gavel"
          titulo="Organismos y reguladores"
          texto="CNMC, AEPD, agencias estatales y organismos autónomos que regulan tu sector."
          cifra={CIFRAS.organismos.n}
          etiqueta={CIFRAS.organismos.etiqueta}
        />
          </>
        )}
      </div>

      {/* Al pie y en una línea, igual que en el regulatorio. */}
      {ambito === 'ue' && (
        <div style={{ fontSize: 11.5, color: '#a8a49c', paddingTop: 16 }}>Próximamente: organismos y agencias de la UE</div>
      )}
    </div>
  );
}
