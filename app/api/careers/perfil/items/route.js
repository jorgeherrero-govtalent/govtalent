import { createAdminClient } from '@/lib/supabase/admin';
import { cuerpo, error, ok, exigirSesion } from '@/lib/careers/api';

/**
 * Experiencia, formación e idiomas del propio usuario. Son las tablas de
 * GovTalent (backend compartido): quien ya tenía perfil allí lo ve aquí.
 */
const TABLAS = {
  experiences: { campos: ['title', 'organization_name', 'location', 'start_date', 'end_date', 'description'], requeridos: ['title', 'organization_name', 'start_date'] },
  education: { campos: ['degree', 'institution', 'start_date', 'end_date'], requeridos: ['degree', 'institution'] },
  languages: { campos: ['language_name', 'proficiency'], requeridos: ['language_name'] },
};

function limpiar(tabla, item) {
  const def = TABLAS[tabla];
  const fila = {};
  for (const k of def.campos) {
    let v = item?.[k];
    v = v == null ? null : String(v).trim().slice(0, k === 'description' ? 3000 : 300) || null;
    if (v && k.endsWith('_date')) {
      if (/^\d{4}-\d{2}$/.test(v)) v = `${v}-01`;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) v = null;
    }
    fila[k] = v;
  }
  const falta = def.requeridos.find((k) => !fila[k]);
  return { fila, falta };
}

async function preparar(request) {
  const { ctx, fallo } = await exigirSesion();
  if (fallo) return { fallo };
  const body = await cuerpo(request);
  if (!TABLAS[body.tabla]) return { fallo: error('Sección no válida.') };
  return { ctx, body };
}

export async function POST(request) {
  const { ctx, body, fallo } = await preparar(request);
  if (fallo) return fallo;
  const { fila, falta } = limpiar(body.tabla, body.item);
  if (falta) return error('Faltan campos obligatorios.');
  const admin = createAdminClient();
  const { count } = await admin.from(body.tabla).select('id', { count: 'exact', head: true }).eq('user_id', ctx.user.id);
  const { error: err } = await admin.from(body.tabla).insert({ ...fila, user_id: ctx.user.id, sort_order: count || 0 });
  if (err) {
    console.error('[careers] items', err);
    return error('No se ha podido guardar.', 500);
  }
  return ok();
}

export async function PATCH(request) {
  const { ctx, body, fallo } = await preparar(request);
  if (fallo) return fallo;
  const { fila, falta } = limpiar(body.tabla, body.item);
  if (falta) return error('Faltan campos obligatorios.');
  const admin = createAdminClient();
  const { error: err } = await admin.from(body.tabla).update(fila).eq('id', body.id).eq('user_id', ctx.user.id);
  if (err) return error('No se ha podido guardar.', 500);
  return ok();
}

export async function DELETE(request) {
  const { ctx, body, fallo } = await preparar(request);
  if (fallo) return fallo;
  const admin = createAdminClient();
  await admin.from(body.tabla).delete().eq('id', body.id).eq('user_id', ctx.user.id);
  return ok();
}
