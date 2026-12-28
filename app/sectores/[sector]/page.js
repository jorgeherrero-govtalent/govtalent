import { notFound } from 'next/navigation';
import { SECTORES, sectorPorSlug } from '@/lib/sectores';
import SectorLanding from './SectorLanding';

/**
 * Landing de un sector (govtalent.app/sectores/<slug>): cabecera con el AI
 * Finder, órganos y decisores del sector, licitaciones y banner final. Es
 * pública y se genera en el despliegue, una por sector.
 */
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://govtalent.app';

export const dynamicParams = false;

export function generateStaticParams() {
  return SECTORES.map((s) => ({ sector: s.slug }));
}

export async function generateMetadata({ params }) {
  const { sector } = await params;
  const s = sectorPorSlug(sector);
  if (!s) return {};
  const url = `${SITE_URL}/sectores/${s.slug}`;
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
  const url = `${SITE_URL}/sectores/${s.slug}`;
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
        { '@type': 'ListItem', position: 2, name: 'Sectores', item: `${SITE_URL}/sectores/${SECTORES[0].slug}` },
        { '@type': 'ListItem', position: 3, name: s.nombre, item: url },
      ],
    },
  ];
}

export default async function Sector({ params }) {
  const { sector } = await params;
  const s = sectorPorSlug(sector);
  if (!s) notFound();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datosEstructurados(s)) }} />
      <SectorLanding sector={s} />
    </>
  );
}
