import { redirect } from 'next/navigation';
import { exigir } from '../../../_lib/servidor';
import { propsShell } from '../../_lib/shell';
import FormularioPagina from '../../_lib/FormularioPagina';

/** Nueva oferta de empleo alumni desde el portal (las prácticas las crea AP). */
export default async function NuevaOfertaEmpresa() {
  const ctx = await exigir('empresa');
  if (ctx.rol !== 'empresa' || !ctx.empresaId) redirect(`${ctx.base}/empresa/ofertas`);
  const shell = await propsShell(ctx);
  return <FormularioPagina shell={shell} titulo="Nueva oferta de empleo" />;
}
