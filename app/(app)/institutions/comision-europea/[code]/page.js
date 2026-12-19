import { redirect } from 'next/navigation';

// Dirección antigua de la ficha de una dirección general.
export default function Page({ params }) {
  redirect(`/institutions/eu-commission/${params.code}`);
}
