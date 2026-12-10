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
 * - rol: 'admin' | 'alumni' | 'alumno' | null.
 * - La primera vez que entra alguien cuyo correo está en la lista de
 *   acceso, se le da de alta como miembro con el rol de la lista.
 * - Los administradores de la plataforma GovTalent son también
 *   administradores aquí.
 * - ofertasEmpresa: ofertas abiertas a las que su correo tiene acceso
 *   como empresa.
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
  const [{ data: perfil }, { data: miembroLeido }, { data: accesos }] = await Promise.all([
    admin.from('users').select('id, email, first_name, last_name, role').eq('id', user.id).maybeSingle(),
    admin.from('careers_miembros').select('rol, programa, promocion').eq('user_id', user.id).maybeSingle(),
    admin
      .from('careers_accesos_empresa')
      .select('oferta_id, careers_ofertas!inner(estado)')
      .eq('email', email)
      .neq('careers_ofertas.estado', 'cerrada'),
  ]);

  let miembro = miembroLeido;
  if (!miembro) {
    const { data: lista } = await admin
      .from('careers_acceso')
      .select('rol, programa, promocion')
      .eq('email', email)
      .maybeSingle();
    if (lista) {
      miembro = { rol: lista.rol, programa: lista.programa, promocion: lista.promocion };
      await admin
        .from('careers_miembros')
        .upsert({ user_id: user.id, ...miembro }, { onConflict: 'user_id', ignoreDuplicates: true });
    }
  }

  let rol = miembro?.rol || null;
  if (!rol && perfil?.role === 'platform_admin') rol = 'admin';
  const adminReal = rol === 'admin';
  let ofertasEmpresa = (accesos || []).map((a) => a.oferta_id);

  const vistaCookie = cookies().get('apc_vista')?.value;
  const vista = adminReal && VISTAS.includes(vistaCookie) ? vistaCookie : null;
  if (vista === 'alumni' || vista === 'alumno') {
    rol = vista;
    ofertasEmpresa = [];
  } else if (vista === 'empresa') {
    rol = null;
    const { data: abiertas } = await admin
      .from('careers_ofertas')
      .select('id')
      .neq('estado', 'cerrada')
      .eq('inscripcion', 'plataforma');
    ofertasEmpresa = (abiertas || []).map((o) => o.id);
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
  };
});

export function nombreDe(p) {
  return [p?.first_name, p?.last_name].filter(Boolean).join(' ') || p?.email || '';
}
