import { notFound } from 'next/navigation';
import { SOLUCIONES, solucionPorSlug } from '@/lib/soluciones';
import SectorLanding from '../../sectores/[sector]/SectorLanding';

/**
 * Landing de una solución (govtalent.app/soluciones/<slug>): asuntos públicos,
 * ventas B2G y comunicación corporativa. Usa el mismo componente que las
 * landings por sector. Es pública y se genera en el despliegue.
 */
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://govtalent.app';

export const dynamicParams = false;

export function generateStaticParams() {
  return SOLUCIONES.map((s) => ({ solucion: s.slug }));
}

export async function generateMetadata({ params }) {
  const { solucion } = await params;
  const s = solucionPorSlug(solucion);
  if (!s) return {};
  const url = `${SITE_URL}/soluciones/${s.slug}`;
  const imagen = `${SITE_URL}/landing/sectores/foto-${s.clave}.jpg`;
  return {
    title: { absolute: `${s.titulo} | GovTalent` },
    description: s.descripcion,
    keywords: s.keywords,
    alternates: { canonical: url },
    robots: { index: true, follow: true, 'max-image-preview': 'large' },
    openGraph: {
      title: s.titulo,
      description: s.descripcion,
      url,
      siteName: 'GovTalent',
      locale: 'es_ES',
      type: 'website',
      images: [{ url: imagen, width: 1440, height: 900, alt: s.h1 }],
    },
    twitter: { card: 'summary_large_image', title: s.titulo, description: s.descripcion, images: [imagen] },
  };
}

function datosEstructurados(s) {
  const url = `${SITE_URL}/soluciones/${s.slug}`;
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: s.titulo,
      description: s.descripcion,
      url,
      inLanguage: 'es',
      isPartOf: { '@type': 'WebSite', name: 'GovTalent', url: SITE_URL },
      about: s.instituciones.map((i) => ({ '@type': 'GovernmentOrganization', name: i.nombre })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'GovTalent', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Soluciones', item: `${SITE_URL}/soluciones/${SOLUCIONES[0].slug}` },
        { '@type': 'ListItem', position: 3, name: s.nombre, item: url },
      ],
    },
  ];
}

export default async function Solucion({ params }) {
  const { solucion } = await params;
  const s = solucionPorSlug(solucion);
  if (!s) notFound();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datosEstructurados(s)) }} />
      <SectorLanding sector={s} miga="Soluciones" />
    </>
  );
}
