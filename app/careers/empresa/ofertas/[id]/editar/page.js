import { notFound } from 'next/navigation';
import { exigir } from '../../../../_lib/servidor';
import { ofertaGestionable } from '@/lib/careers/empresaOfertas';
import { propsShell } from '../../../_lib/shell';
import FormularioPagina from '../../../_lib/FormularioPagina';

export default async function EditarOfertaEmpresa({ params }) {
  const ctx = await exigir('empresa');
  const { oferta, fallo } = await ofertaGestionable(ctx, params.id);
  if (fallo) notFound();
  const shell = await propsShell(ctx);
  return <FormularioPagina shell={shell} oferta={oferta} titulo="Editar oferta" />;
}
