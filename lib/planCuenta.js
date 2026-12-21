// =====================================================================
// EL PLAN DE UNA PERSONA, PARA ENSEÑARLO (diciembre 2026)
// lib/planCuenta.js
//
// Lo usan el menú lateral y Configuración › Plan (api/plan). Solo
// servidor: necesita el cliente admin.
//
// Tipos de cuenta:
//   - basic / professional: los planes nuevos (sql/156). La cuenta es del
//     titular; sus invitados (directorio_accesos) la comparten.
//   - antiguo: Vigilancia o el Directorio de 350 € (sin cuenta_plan).
//     Configuración sigue enseñando sus bloques de siempre.
//   - gratis: sin plan de pago.
// =====================================================================

import { saldoCreditos } from '@/lib/creditos';
import { LIBRE_CONTACTOS } from '@/lib/directorioLibre';

const SIRVIENDO = ['active', 'past_due'];
const INVITADOS_PROFESSIONAL = 2;

export async function planCuenta(admin, userId) {
  const { data: yo } = await admin
    .from('users')
    .select(
      'id, email, plan, plan_status, cuenta_plan, directorio_status, directorio_renews_at, directorio_cancel_at_period_end'
    )
    .eq('id', userId)
    .maybeSingle();
  if (!yo) return null;

  // ¿De quién es la cuenta? La suya, o la del titular que le invitó.
  let titular = SIRVIENDO.includes(yo.directorio_status) ? yo : null;
  if (!titular && yo.email) {
    const { data: acceso } = await admin
      .from('directorio_accesos')
      .select('titular_id')
      .ilike('email', yo.email)
      .limit(1)
      .maybeSingle();
    if (acceso?.titular_id) {
      const { data: t } = await admin
        .from('users')
        .select('id, email, first_name, last_name, cuenta_plan, directorio_status, directorio_renews_at, directorio_cancel_at_period_end')
        .eq('id', acceso.titular_id)
        .maybeSingle();
      if (t && SIRVIENDO.includes(t.directorio_status)) titular = t;
    }
  }

  const vigilancia = yo.plan === 'pro' && ['active', 'trialing', 'past_due'].includes(yo.plan_status || 'active');
  const plan = titular?.cuenta_plan || (titular || vigilancia ? 'antiguo' : 'gratis');

  const out = {
    plan,
    esTitular: !!titular && titular.id === yo.id,
    // Quien invitó, para decir a quién pedir cambios del plan.
    titular:
      titular && titular.id !== yo.id
        ? `${titular.first_name || ''} ${titular.last_name || ''}`.trim() || titular.email
        : null,
    nombre: plan === 'basic' ? 'Basic' : plan === 'professional' ? 'Professional' : plan === 'gratis' ? 'Plan gratuito' : 'Plan de pago',
    // Sin «Directorio» ni «Vigilancia»: ya no se usan como nombres comerciales.
  };

  if (titular) {
    out.estado = titular.directorio_status;
    out.renueva = titular.directorio_renews_at || null;
    out.cancela = !!titular.directorio_cancel_at_period_end;
    const saldo = await saldoCreditos(admin, userId);
    out.creditos = {
      disponibles: Number(saldo.disponibles) || 0,
      mensuales: Number(saldo.mensuales) || 0,
      mensualesDisponibles: Number(saldo.mensuales_disponibles) || 0,
      comprados: Number(saldo.comprados) || 0,
      renuevan: saldo.renuevan || null,
    };
  }

  if (plan === 'basic' || plan === 'professional') {
    // Usuarios y agentes de toda la cuenta (titular + invitados).
    const { data: accesos } = await admin.from('directorio_accesos').select('email').eq('titular_id', titular.id);
    const emails = (accesos || []).map((a) => a.email.toLowerCase());
    let ids = [titular.id];
    if (emails.length) {
      const { data: invitados } = await admin.from('users').select('id, email').in('email', emails);
      ids = ids.concat((invitados || []).map((u) => u.id));
    }
    const [{ count: activos }, { data: limite }] = await Promise.all([
      admin.from('sector_alerts').select('id', { count: 'exact', head: true }).in('user_id', ids).eq('activa', true),
      admin.rpc('limite_alarmas', { p_user: userId }),
    ]);
    out.agentes = { activos: activos || 0, limite: Number(limite) || (plan === 'basic' ? 5 : 15) };
    out.usuarios = {
      usados: 1 + emails.length,
      max: plan === 'professional' ? 1 + INVITADOS_PROFESSIONAL : 1,
    };
  }

  if (plan === 'gratis') {
    const { count } = await admin.from('contactos_gratis').select('persona_id', { count: 'exact', head: true }).eq('user_id', userId);
    const [{ count: activos }, { data: limite }] = await Promise.all([
      admin.from('sector_alerts').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('activa', true),
      admin.rpc('limite_alarmas', { p_user: userId }),
    ]);
    out.gratis = { contactosUsados: Math.min(count || 0, LIBRE_CONTACTOS), contactosDe: LIBRE_CONTACTOS };
    out.agentes = { activos: activos || 0, limite: Number(limite) || 1 };
  }

  return out;
}
