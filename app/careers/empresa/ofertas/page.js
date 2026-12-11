import { exigir } from '../../_lib/servidor';
import { ofertasDeEmpresa } from '@/lib/careers/empresaOfertas';
import { propsShell } from '../_lib/shell';
import EmpresaOfertas from '../../_components/EmpresaOfertas';

/** «Mis ofertas» del portal de empresas. */
export default async function MisOfertas() {
  const ctx = await exigir('empresa');
  const [shell, ofertas] = await Promise.all([propsShell(ctx), ofertasDeEmpresa(ctx)]);
  return (
    <EmpresaOfertas
      shell={shell}
      ofertas={ofertas}
      puedeCrear={ctx.rol === 'empresa' && Boolean(ctx.empresaId)}
      esAdmin={Boolean(ctx.adminReal || ctx.rol === 'admin')}
    />
  );
}
