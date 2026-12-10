import { NextResponse } from 'next/server';
import { contextoCareers } from '@/lib/careers/sesion';
import { origenCareers } from '@/lib/careers/config';
import { createAdminClient } from '@/lib/supabase/admin';

/** Utilidades comunes de las rutas /api/careers. */

export function error(mensaje, status = 400) {
  return NextResponse.json({ error: mensaje }, { status });
}

export function ok(data = {}) {
  return NextResponse.json({ ok: true, ...data });
}

export function origenDe(request) {
  return origenCareers(request.headers.get('host'));
}

export async function cuerpo(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

export const correoValido = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || '').trim());

/** Contexto con sesión; si no hay, devuelve { fallo } con la respuesta. */
export async function exigirSesion() {
  const ctx = await contextoCareers();
  if (!ctx.user) return { fallo: error('Tienes que entrar en AP Careers.', 401) };
  return { ctx };
}

export async function exigirAdmin() {
  const { ctx, fallo } = await exigirSesion();
  if (fallo) return { fallo };
  if (ctx.rol !== 'admin') return { fallo: error('Solo para el administrador.', 403) };
  return { ctx };
}

/**
 * Para una candidatura, quién puede verla:
 * - el administrador, siempre;
 * - la empresa con acceso a la oferta, si la candidatura está compartida
 *   (o la oferta comparte todas).
 * Devuelve { ctx, candidatura, oferta, comoEmpresa } o { fallo }.
 */
export async function accesoCandidatura(candidaturaId) {
  const { ctx, fallo } = await exigirSesion();
  if (fallo) return { fallo };
  const admin = createAdminClient();
  const { data: candidatura } = await admin
    .from('careers_candidaturas')
    .select('*, careers_ofertas(*)')
    .eq('id', candidaturaId)
    .maybeSingle();
  if (!candidatura) return { fallo: error('No se ha encontrado la candidatura.', 404) };
  const oferta = candidatura.careers_ofertas;
  if (ctx.rol === 'admin') return { ctx, candidatura, oferta, comoEmpresa: false };
  const tieneAcceso = ctx.ofertasEmpresa.includes(oferta.id);
  const visible = oferta.compartir_modo === 'todos' || candidatura.compartida;
  if (tieneAcceso && visible) return { ctx, candidatura, oferta, comoEmpresa: true };
  return { fallo: error('No tienes acceso a esta candidatura.', 403) };
}

/** La empresa puede entrar a la oferta (o es administrador). */
export async function accesoOferta(ofertaId) {
  const { ctx, fallo } = await exigirSesion();
  if (fallo) return { fallo };
  const admin = createAdminClient();
  const { data: oferta } = await admin.from('careers_ofertas').select('*').eq('id', ofertaId).maybeSingle();
  if (!oferta) return { fallo: error('No se ha encontrado la oferta.', 404) };
  if (ctx.rol === 'admin') return { ctx, oferta, comoEmpresa: false };
  if (ctx.ofertasEmpresa.includes(oferta.id)) return { ctx, oferta, comoEmpresa: true };
  return { fallo: error('No tienes acceso a esta oferta.', 403) };
}
