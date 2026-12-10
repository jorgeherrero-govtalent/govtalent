import { createAdminClient } from '@/lib/supabase/admin';
import { enviarCorreo, passwordTemporal } from '@/lib/careers/correo';
import { enTandas } from '@/lib/careers/datos';
import { cuerpo, error, ok, exigirAdmin, correoValido, origenDe } from '@/lib/careers/api';

export const maxDuration = 300;

/**
 * Cuentas de AP Careers. Solo el administrador las crea: no hay alta libre
 * (decisión de Jorge, 11-12-2026).
 *
 * POST { usuarios: [{ email, nombre, apellidos, rol, programa, promocion,
 * empresa_id }], enviarCorreo } crea las cuentas con una contraseña
 * temporal que la persona cambia la primera vez que entra. Si el correo ya
 * tenía cuenta (en GovTalent o aquí), no se le toca la contraseña: solo se
 * le da el rol. Devuelve, por correo, el resultado y la contraseña temporal.
 *
 * PATCH { userId, accion: 'restablecer', enviarCorreo } le da otra
 * contraseña temporal. PATCH { userId, rol, programa, promocion,
 * empresa_id } cambia sus datos de AP Careers.
 *
 * DELETE { userId } le quita el acceso a AP Careers. La cuenta no se
 * borra, porque es la misma que la de GovTalent.
 */
const ROLES = ['alumni', 'alumno', 'empresa', 'admin'];

function limpiar(u) {
  const t = (v, n = 200) => String(v ?? '').trim().slice(0, n) || null;
  const rol = ROLES.includes(u.rol) ? u.rol : null;
  return {
    email: String(u.email || '').trim().toLowerCase(),
    nombre: t(u.nombre, 100),
    apellidos: t(u.apellidos, 150),
    rol,
    programa: rol === 'alumni' || rol === 'alumno' ? t(u.programa) : null,
    promocion: rol === 'alumni' || rol === 'alumno' ? t(u.promocion, 50) : null,
    empresa_id: rol === 'empresa' ? u.empresa_id || null : null,
  };
}

async function correoAcceso({ para, nombre, password, origen }) {
  await enviarCorreo({
    para,
    asunto: 'Tu acceso a AP Careers',
    etiqueta: 'AP CAREERS',
    titulo: `${nombre ? `${nombre}, ya` : 'Ya'} tienes acceso a AP Careers`,
    parrafos: [
      'AP institute te ha dado acceso a AP Careers, el espacio de empleo y prácticas de su comunidad.',
      `Correo: ${para}`,
      `Contraseña temporal: ${password}`,
      'La primera vez que entres te pediremos que elijas tu propia contraseña.',
    ],
    boton: 'Iniciar sesión',
    enlace: `${origen}/login`,
    pie: 'Si no esperabas este correo, escribe a AP institute.',
  });
}

export async function POST(request) {
  const { ctx, fallo } = await exigirAdmin();
  if (fallo) return fallo;
  const b = await cuerpo(request);
  const lista = Array.isArray(b.usuarios) ? b.usuarios.map(limpiar) : [];
  if (!lista.length) return error('No hay nadie que dar de alta.');
  if (lista.length > 1000) return error('Como mucho 1.000 personas cada vez.');
  const origen = origenDe(request);
  const admin = createAdminClient();

  const { data: empresas } = await admin.from('careers_empresas').select('id');
  const empresasValidas = new Set((empresas || []).map((e) => e.id));
  const existentes = new Map(
    (await enTandas((t) => admin.from('users').select('id, email').in('email', t), lista.map((u) => u.email).filter(Boolean))).map((u) => [
      String(u.email).toLowerCase(),
      u.id,
    ])
  );

  const resultados = [];
  const vistos = new Set();
  for (const u of lista) {
    const fila = { email: u.email };
    try {
      if (!correoValido(u.email)) throw new Error('Correo no válido');
      if (vistos.has(u.email)) throw new Error('Repetido en la lista');
      vistos.add(u.email);
      if (!u.rol) throw new Error('Falta el rol');
      if (u.rol === 'empresa' && !empresasValidas.has(u.empresa_id)) throw new Error('Falta la empresa');

      let userId = existentes.get(u.email);
      let password = null;
      if (!userId) {
        password = passwordTemporal();
        const { data, error: err } = await admin.auth.admin.createUser({
          email: u.email,
          password,
          email_confirm: true,
          user_metadata: { first_name: u.nombre || undefined, last_name: u.apellidos || undefined },
        });
        if (err) throw new Error(err.message);
        userId = data.user.id;
      } else if (u.nombre) {
        // Cuenta que ya existía: completa el nombre si no lo tenía.
        await admin.from('users').update({ first_name: u.nombre, last_name: u.apellidos || '' }).eq('id', userId).is('first_name', null);
      }

      const { error: errM } = await admin.from('careers_miembros').upsert(
        {
          user_id: userId,
          rol: u.rol,
          programa: u.programa,
          promocion: u.promocion,
          empresa_id: u.empresa_id,
          password_temporal: Boolean(password),
          created_by: ctx.user.id,
        },
        { onConflict: 'user_id' }
      );
      if (errM) throw new Error(errM.message);

      fila.estado = password ? 'creada' : 'existente';
      fila.password = password;
      if (password && b.enviarCorreo) {
        try {
          await correoAcceso({ para: u.email, nombre: u.nombre, password, origen });
          fila.correo = true;
        } catch (e) {
          console.error('[careers] correo de acceso', e);
          fila.correo = false;
        }
      }
    } catch (e) {
      fila.estado = 'error';
      fila.motivo = e.message;
    }
    resultados.push(fila);
  }
  return ok({ resultados });
}

export async function PATCH(request) {
  const { fallo } = await exigirAdmin();
  if (fallo) return fallo;
  const b = await cuerpo(request);
  const admin = createAdminClient();
  const { data: miembro } = await admin.from('careers_miembros').select('user_id').eq('user_id', b.userId).maybeSingle();
  if (!miembro) return error('No se ha encontrado a esa persona.', 404);

  if (b.accion === 'restablecer') {
    const { data: u } = await admin.from('users').select('email, first_name').eq('id', b.userId).maybeSingle();
    const password = passwordTemporal();
    const { error: err } = await admin.auth.admin.updateUserById(b.userId, { password });
    if (err) return error('No se ha podido cambiar la contraseña.', 500);
    await admin.from('careers_miembros').update({ password_temporal: true }).eq('user_id', b.userId);
    let correo = null;
    if (b.enviarCorreo && u?.email) {
      try {
        await correoAcceso({ para: u.email, nombre: u.first_name, password, origen: origenDe(request) });
        correo = true;
      } catch {
        correo = false;
      }
    }
    return ok({ password, correo });
  }

  const d = limpiar({ ...b, email: 'x@x.x' });
  if (!d.rol) return error('Falta el rol.');
  if (d.rol === 'empresa' && !d.empresa_id) return error('Elige la empresa.');
  const { error: err } = await admin
    .from('careers_miembros')
    .update({ rol: d.rol, programa: d.programa, promocion: d.promocion, empresa_id: d.empresa_id })
    .eq('user_id', b.userId);
  if (err) return error('No se ha podido guardar.', 500);
  return ok();
}

export async function DELETE(request) {
  const { ctx, fallo } = await exigirAdmin();
  if (fallo) return fallo;
  const { userId } = await cuerpo(request);
  if (userId === ctx.user.id) return error('No puedes quitarte el acceso a ti mismo.');
  const admin = createAdminClient();
  await admin.from('careers_miembros').delete().eq('user_id', userId);
  return ok();
}
