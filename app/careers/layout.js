import './careers.css';
import { headers } from 'next/headers';
import { baseDesdeHost, CAREERS_URL } from '@/lib/careers/config';
import { CareersBase } from './_lib/cliente';

export const dynamic = 'force-dynamic';

export const metadata = {
  metadataBase: new URL(CAREERS_URL),
  title: 'AP Careers | AP institute',
  description: 'Empleo y prácticas para la comunidad de AP institute | Universidad Nebrija.',
  icons: { icon: '/careers/isotipo-azul.png' },
  robots: { index: false, follow: false },
  openGraph: null,
  twitter: null,
};

export default function CareersLayout({ children }) {
  const base = baseDesdeHost(headers().get('host'));
  return (
    <div className="apc">
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500&display=swap" rel="stylesheet" />
      <CareersBase base={base}>{children}</CareersBase>
    </div>
  );
}
