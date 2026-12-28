import { SECTORES } from '@/lib/sectores';
import { SOLUCIONES } from '@/lib/soluciones';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://govtalent.app';

export default function sitemap() {
  const hoy = new Date();
  return [
    { url: `${SITE_URL}/`, lastModified: hoy, changeFrequency: 'weekly', priority: 1 },
    ...SOLUCIONES.map((s) => ({ url: `${SITE_URL}/soluciones/${s.slug}`, lastModified: hoy, changeFrequency: 'monthly', priority: 0.8 })),
    ...SECTORES.map((s) => ({ url: `${SITE_URL}/sectores/${s.slug}`, lastModified: hoy, changeFrequency: 'monthly', priority: 0.8 })),
    { url: `${SITE_URL}/privacidad`, lastModified: hoy, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE_URL}/cookies`, lastModified: hoy, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE_URL}/legal`, lastModified: hoy, changeFrequency: 'yearly', priority: 0.3 },
  ];
}
