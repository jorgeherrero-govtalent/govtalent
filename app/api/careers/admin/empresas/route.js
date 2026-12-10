import { createAdminClient } from '@/lib/supabase/admin';
import { cuerpo, error, ok, exigirAdmin } from '@/lib/careers/api';

function fila(b) {
  const nombre = String(b.nombre || '').trim().slice(0, 200);
  let web = String(b.web || '').trim().slice(0, 300) || null;
  if (web && !/^https?:\/\//i.test(web)) web = `https://${web}`;
  return { nombre, web };
}

export async function POST(request) {
  const { fallo } = await exigirAdmin();
  if (fallo) return fallo;
  const f = fila(await cuerpo(request));
  if (!f.nombre) return error('Escribe el nombre de la empresa.');
  const admin = createAdminClient();
  const { data, error: err } = await admin.from('careers_empresas').insert(f).select('id, nombre, web').single();
  if (err) return error('No se ha podido guardar.', 500);
  return ok({ empresa: data });
}

export async function PATCH(request) {
  const { fallo } = await exigirAdmin();
  if (fallo) return fallo;
  const b = await cuerpo(request);
  const f = fila(b);
  if (!f.nombre) return error('Escribe el nombre de la empresa.');
  const admin = createAdminClient();
  const { error: err } = await admin.from('careers_empresas').update(f).eq('id', b.id);
  if (err) return error('No se ha podido guardar.', 500);
  return ok();
}

export async function DELETE(request) {
  const { fallo } = await exigirAdmin();
  if (fallo) return fallo;
  const { id } = await cuerpo(request);
  const admin = createAdminClient();
  const { count } = await admin.from('careers_ofertas').select('id', { count: 'exact', head: true }).eq('empresa_id', id);
  if (count) return error('Esta empresa tiene ofertas. Bórralas o cámbialas de empresa antes.');
  await admin.from('careers_empresas').delete().eq('id', id);
  return ok();
}
