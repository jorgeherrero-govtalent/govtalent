'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import EstadoLegislatura from '@/components/EstadoLegislatura';

/**
 * Las pestañas del Congreso, en un solo sitio.
 *
 * POR QUÉ UN COMPONENTE Y NO EL MISMO JSX EN CADA PÁGINA: estaba
 * copiado cuatro veces —Diputados, Grupos, Comisiones y Órganos de
 * gobierno— y cada una llevaba su propia marca de pestaña activa. Con
 * cuatro copias, cambiar el orden significa acertar cuatro veces, y basta
 * fallar en una para que el usuario vea las pestañas bailar al navegar.
 *
 * La activa se deduce de la ruta y no de una prop: la ruta ya es la
 * verdad, y pasarla a mano abre la puerta a que una página se declare
 * activa en la pestaña equivocada.
 *
 * EL ORDEN lo decidió Jorge el 23-12-2026: diputados, órganos de gobierno,
 * comisiones y grupos.
 */

const PESTANAS = [
  { href: '/institutions/deputies', label: 'Diputados' },
  { href: '/institutions/organos-gobierno', label: 'Órganos de gobierno' },
  { href: '/institutions/comisiones', label: 'Comisiones' },
  { href: '/institutions/groups', label: 'Grupos parlamentarios' },
];


export default function PestanasCongreso() {
  const pathname = usePathname();

  return (
    <>
    {/* Cortes disueltas: el estado de la legislatura, en las cuatro pestañas. */}
    <EstadoLegislatura />
    <div
      style={{
        display: 'flex',
        gap: 16,
        borderBottom: '.5px solid #e0dfd8',
        marginBottom: 14,
        flexWrap: 'wrap',
      }}
    >
      {PESTANAS.map((p) => {
        // startsWith y no igualdad estricta: desde la ficha de una
        // comisión la pestaña debe seguir marcada.
        const activa = pathname === p.href || pathname.startsWith(p.href + '/');

        if (activa) {
          return (
            <span
              key={p.href}
              aria-current="page"
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: '#1a1a18',
                borderBottom: `2px solid #1a1a18`,
                paddingBottom: 8,
              }}
            >
              {p.label}
            </span>
          );
        }

        return (
          <Link
            key={p.href}
            href={p.href}
            style={{ fontSize: 13, color: '#999', paddingBottom: 8, textDecoration: 'none' }}
          >
            {p.label}
          </Link>
        );
      })}
    </div>
    </>
  );
}
