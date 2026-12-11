import { datosCabecera } from '../../_lib/servidor';
import { ofertasPortal, nombreEmpresa } from './datos';

/** Propiedades del marco del portal (menú lateral) para cualquier página. */
export async function propsShell(ctx) {
  const esAdmin = ctx.rol === 'admin';
  const [ofertas, empresa] = await Promise.all([ofertasPortal(ctx), nombreEmpresa(ctx)]);
  return { cuenta: datosCabecera(ctx, esAdmin ? 'admin' : 'empresa'), empresa, esAdmin, ofertas };
}
