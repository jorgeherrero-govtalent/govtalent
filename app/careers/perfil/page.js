import { perfilCompleto } from '@/lib/careers/datos';
import { exigir, datosCabecera } from '../_lib/servidor';
import MiPerfil from '../_components/MiPerfil';

export default async function PaginaPerfil() {
  const ctx = await exigir('candidato');
  const perfil = await perfilCompleto(ctx.user.id);
  return <MiPerfil perfil={perfil} cabecera={datosCabecera(ctx, 'candidato')} avisos={ctx.miembro?.avisos_ofertas !== false} />;
}
