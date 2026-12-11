import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { baseDesdeHost, origenCareers } from '@/lib/careers/config';

/** Prefijo de rutas y origen público, según el host de la petición. */
export function rutasCareers() {
  const host = headers().get('host');
  return { base: baseDesdeHost(host), origen: origenCareers(host) };
}

/**
 * Quién es el usuario dentro de AP Careers. Se resuelve una vez por
 * petición (cache de React).
 *
 * - rol: 'admin' | 'alumni' | 'alumno' | 'empresa' | null. Las cuentas las
 *   crea el administrador (careers_miembros); no hay alta libre.
 * - Los administradores de la plataforma GovTalent son también
 *   administradores aquí.
 * - ofertasEmpresa: ofertas abiertas, con inscripción en la plataforma, de
 *   la empresa de la persona (rol 'empresa').
 * - debeCambiar: entró con la contraseña temporal y aún no la ha cambiado.
 * - «Ver como» (cookie apc_vista): el administrador puede ver la
 *   plataforma como alumni, alumno o empresa con su propia cuenta. Entonces
 *   rol pasa a ser el de la vista, adminReal sigue en true y, como empresa,
 *   tiene acceso a todas las ofertas abiertas.
 */
export const VISTAS = ['alumni', 'alumno', 'empresa'];
export const contextoCareers = cache(async () => {
  const supabase = createClient();
  const { data } = await supabase.auth.getUser();
  const user = data?.user;
  if (!user) return { user: null, rol: null, ofertasEmpresa: [] };

  const admin = createAdminClient();
  const email = (user.email || '').toLowerCase();
  const [{ data: perfil }, { data: miembro }] = await Promise.all([
    admin.from('users').select('id, email, first_name, last_name, role, avatar_url').eq('id', user.id).maybeSingle(),
    admin
      .from('careers_miembros')
      .select('rol, programa, promocion, empresa_id, password_temporal, avisos_ofertas')
      .eq('user_id', user.id)
      .maybeSingle(),
  ]);

  let rol = miembro?.rol || null;
  if (!rol && perfil?.role === 'platform_admin') rol = 'admin';
  const adminReal = rol === 'admin';

  async function ofertasAbiertas(empresaId) {
    let q = admin.from('careers_ofertas').select('id').neq('estado', 'cerrada').eq('inscripcion', 'plataforma');
    if (empresaId) q = q.eq('empresa_id', empresaId);
    const { data: filas } = await q;
    return (filas || []).map((o) => o.id);
  }

  let ofertasEmpresa = rol === 'empresa' && miembro?.empresa_id ? await ofertasAbiertas(miembro.empresa_id) : [];

  const vistaCookie = cookies().get('apc_vista')?.value;
  const vista = adminReal && VISTAS.includes(vistaCookie) ? vistaCookie : null;
  if (vista === 'alumni' || vista === 'alumno') {
    rol = vista;
  } else if (vista === 'empresa') {
    rol = 'empresa';
    ofertasEmpresa = await ofertasAbiertas(null);
  }

  return {
    user,
    email,
    perfil,
    miembro,
    rol,
    adminReal,
    vista,
    ofertasEmpresa,
    // Empresa de la persona; null en la vista «empresa» del administrador (ve todas).
    empresaId: vista === 'empresa' ? null : miembro?.empresa_id || null,
    debeCambiar: Boolean(miembro?.password_temporal) && !vista,
  };
});

export function nombreDe(p) {
  return [p?.first_name, p?.last_name].filter(Boolean).join(' ') || p?.email || '';
}
