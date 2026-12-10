import { createAdminClient } from '@/lib/supabase/admin';
import { enTandas } from '@/lib/careers/datos';
import { cuerpo, error, ok, exigirAdmin, correoValido } from '@/lib/careers/api';

/**
 * Listas de acceso. POST con { filas: [{ email, rol, programa, promocion }] }
 * (lo que sale del CSV o de pegar correos). Los correos repetidos se
 * actualizan. Quien ya era miembro con otro rol pasa al de la lista.
 */
export async function POST(request) {
  const { ctx, fallo } = await exigirAdmin();
  if (fallo) return fallo;
  const { filas } = await cuerpo(request);
  if (!Array.isArray(filas) || !filas.length) return error('No hay correos que añadir.');
  if (filas.length > 5000) return error('Como mucho 5.000 correos cada vez.');

  const vistos = new Map();
  const descartados = [];
  for (const f of filas) {
    const email = String(f.email || '').trim().toLowerCase();
    const rol = f.rol === 'alumno' ? 'alumno' : f.rol === 'alumni' ? 'alumni' : null;
    if (!correoValido(email) || !rol) {
      if (email) descartados.push(email);
      continue;
    }
    vistos.set(email, {
      email,
      rol,
      programa: String(f.programa || '').trim().slice(0, 200) || null,
      promocion: String(f.promocion || '').trim().slice(0, 50) || null,
      created_by: ctx.user.id,
    });
  }
  const lote = [...vistos.values()];
  if (!lote.length) return error('Ningún correo es válido. Revisa el formato.');

  const admin = createAdminClient();
  const { error: err } = await admin.from('careers_acceso').upsert(lote, { onConflict: 'email' });
  if (err) {
    console.error('[careers] listas', err);
    return error('No se han podido guardar los correos.', 500);
  }

  // Si alguien ya era miembro, se le pone el rol y el programa de la lista.
  const usuarios = await enTandas((t) => admin.from('users').select('id, email').in('email', t), lote.map((l) => l.email));
  const porEmail = new Map(lote.map((l) => [l.email, l]));
  const miembros = usuarios.map((u) => {
    const l = porEmail.get(String(u.email).toLowerCase());
    return { user_id: u.id, rol: l.rol, programa: l.programa, promocion: l.promocion };
  });
  if (miembros.length) {
    const { data: admins } = await admin.from('careers_miembros').select('user_id').eq('rol', 'admin');
    const noTocar = new Set((admins || []).map((a) => a.user_id));
    const actualizar = miembros.filter((m) => !noTocar.has(m.user_id));
    if (actualizar.length) await admin.from('careers_miembros').upsert(actualizar, { onConflict: 'user_id' });
  }
  return ok({ guardados: lote.length, descartados });
}

export async function DELETE(request) {
  const { fallo } = await exigirAdmin();
  if (fallo) return fallo;
  const { email } = await cuerpo(request);
  const admin = createAdminClient();
  await admin.from('careers_acceso').delete().eq('email', String(email || '').toLowerCase());
  // Quien ya había entrado deja de tener acceso, salvo que sea administrador.
  const { data: u } = await admin.from('users').select('id').eq('email', String(email || '').toLowerCase()).maybeSingle();
  if (u) await admin.from('careers_miembros').delete().eq('user_id', u.id).neq('rol', 'admin');
  return ok();
}
