import { createHmac, timingSafeEqual } from 'crypto';
import { resend } from '@/lib/resend';
import { createAdminClient } from '@/lib/supabase/admin';
import { CAREERS_URL, TIPOS, MODALIDADES } from '@/lib/careers/config';
import { CAREERS_FROM, enviarCorreo, plantilla } from '@/lib/careers/correo';
import { enTandas, hoyMadrid } from '@/lib/careers/datos';

/**
 * Correos de AP Careers (decisiones de Jorge, 11-12-2026):
 * - Alta: datos de acceso según el rol; a la empresa, bienvenida al portal.
 * - Candidatura recibida: confirmación al candidato y aviso a AP.
 * - Empresa: oferta publicada desde su portal, y aviso agrupado (cron cada
 *   hora) de los candidatos nuevos que puede ver.
 * - Alumni y alumnos: resumen semanal de ofertas nuevas (cron de los
 *   lunes), con baja desde el perfil o desde el enlace del correo.
 * Un fallo al enviar nunca rompe la acción que lo provoca: se registra.
 */

const URL = CAREERS_URL;

function secreto() {
  return process.env.CAREERS_BAJA_SECRET || process.env.CRON_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
}

function firma(userId) {
  return createHmac('sha256', secreto()).update(`baja:${userId}`).digest('base64url').slice(0, 32);
}

export function enlaceBaja(userId) {
  return `${URL}/baja?u=${encodeURIComponent(userId)}&t=${firma(userId)}`;
}

export function bajaValida(userId, token) {
  if (!userId || !token) return false;
  const a = Buffer.from(firma(userId));
  const b = Buffer.from(String(token));
  return a.length === b.length && timingSafeEqual(a, b);
}

function nombreDe(u) {
  return [u?.first_name, u?.last_name].filter(Boolean).join(' ') || u?.email || '';
}

function detalleOferta(o) {
  return [o.careers_empresas?.nombre, o.ubicacion, MODALIDADES[o.modalidad]].filter(Boolean).join(', ');
}

async function seguro(etiqueta, fn) {
  try {
    return await fn();
  } catch (e) {
    console.error(`[careers] correo ${etiqueta}`, e);
    return null;
  }
}

/* ---------- Alta ---------- */

/**
 * Datos de acceso al dar de alta o restablecer. password null: la cuenta ya
 * existía (por ejemplo, en GovTalent) y entra con su contraseña de siempre.
 */
export async function correoAcceso({ para, nombre, password, rol, empresa, origen = URL }) {
  const hola = nombre ? `${nombre}, ` : '';
  const acceso = password
    ? [`Correo: ${para}`, `Contraseña temporal: ${password}`, 'La primera vez que entres te pediremos que elijas tu propia contraseña.']
    : [`Entra con tu correo (${para}) y tu contraseña de siempre. Si no la recuerdas, pulsa «No recuerdo mi contraseña» en la página de acceso.`];

  if (rol === 'empresa') {
    return enviarCorreo({
      para,
      asunto: `Bienvenida al portal de empresas de AP Careers${empresa ? `, ${empresa}` : ''}`,
      etiqueta: 'PORTAL DE EMPRESAS',
      titulo: `${hola ? `${nombre}, te` : 'Te'} damos la bienvenida a AP Careers`,
      parrafos: [
        `AP institute ha dado de alta a ${empresa || 'tu organización'} en AP Careers, la bolsa de empleo y prácticas de su comunidad de alumni y alumnos de asuntos públicos.`,
        'Desde tu portal puedes publicar ofertas de empleo para alumni, ver a los candidatos de tus procesos con el encaje calculado con IA, cambiar su fase, descargar su CV y contactarles.',
        ...acceso,
      ],
      boton: 'Entrar en el portal',
      enlace: `${origen}/login`,
      pie: 'Si tienes dudas, responde a este correo o escribe a AP institute.',
    });
  }
  return enviarCorreo({
    para,
    asunto: 'Tu acceso a AP Careers',
    etiqueta: 'AP CAREERS',
    titulo: `${nombre ? `${nombre}, ya` : 'Ya'} tienes acceso a AP Careers`,
    parrafos: [
      rol === 'alumno'
        ? 'AP institute te ha dado acceso a AP Careers, donde encontrarás las prácticas para alumnos de sus programas.'
        : rol === 'alumni'
          ? 'AP institute te ha dado acceso a AP Careers, donde encontrarás las ofertas de empleo para su comunidad alumni.'
          : 'AP institute te ha dado acceso a AP Careers, el espacio de empleo y prácticas de su comunidad.',
      ...acceso,
    ],
    boton: 'Iniciar sesión',
    enlace: `${origen}/login`,
    pie: 'Si no esperabas este correo, escribe a AP institute.',
  });
}

/* ---------- Candidatura recibida ---------- */

/** Confirmación al candidato y aviso a los administradores de AP Careers. */
export async function avisarInscripcion({ ofertaId, userId }) {
  const admin = createAdminClient();
  const [{ data: oferta }, { data: candidato }, { data: admins }] = await Promise.all([
    admin.from('careers_ofertas').select('id, titulo, tipo, ubicacion, modalidad, careers_empresas(nombre)').eq('id', ofertaId).maybeSingle(),
    admin.from('users').select('id, email, first_name, last_name').eq('id', userId).maybeSingle(),
    admin.from('careers_miembros').select('user_id, users(email)').eq('rol', 'admin'),
  ]);
  if (!oferta || !candidato?.email) return;
  const empresa = oferta.careers_empresas?.nombre || 'la empresa';

  await seguro('inscripción candidato', () =>
    enviarCorreo({
      para: candidato.email,
      asunto: `Candidatura enviada: ${oferta.titulo}`,
      etiqueta: 'CANDIDATURA ENVIADA',
      titulo: `${candidato.first_name ? `${candidato.first_name}, hemos` : 'Hemos'} recibido tu candidatura`,
      parrafos: [
        `Te has inscrito en «${oferta.titulo}» de ${empresa}.`,
        'AP institute y la empresa revisarán tu perfil y tu CV. Puedes seguir el estado de tu candidatura en AP Careers.',
      ],
      boton: 'Ver mis candidaturas',
      enlace: `${URL}/candidaturas`,
      pie: '',
    })
  );

  const para = (admins || []).map((a) => a.users?.email).filter(Boolean);
  if (para.length) {
    await seguro('inscripción AP', () =>
      enviarCorreo({
        para,
        asunto: `Nueva candidatura: ${nombreDe(candidato)} en ${oferta.titulo}`,
        etiqueta: 'NUEVA CANDIDATURA',
        titulo: `${nombreDe(candidato)} se ha inscrito`,
        parrafos: [`Oferta: ${oferta.titulo} (${empresa}).`],
        boton: 'Abrir el ATS',
        enlace: `${URL}/admin/ofertas/${oferta.id}`,
        pie: '',
      })
    );
  }
}

/* ---------- Empresa ---------- */

async function correosEmpresa(admin, empresaId) {
  const { data } = await admin.from('careers_miembros').select('users(email, first_name)').eq('rol', 'empresa').eq('empresa_id', empresaId);
  return (data || []).map((m) => m.users?.email).filter(Boolean);
}

/** La empresa ha publicado una oferta desde su portal. */
export async function avisarOfertaPublicada(ofertaId) {
  const admin = createAdminClient();
  const { data: o } = await admin
    .from('careers_ofertas')
    .select('id, titulo, tipo, empresa_id, inscripcion, cierra_el, careers_empresas(nombre)')
    .eq('id', ofertaId)
    .maybeSingle();
  if (!o) return;
  const para = await correosEmpresa(admin, o.empresa_id);
  if (!para.length) return;
  await seguro('oferta publicada', () =>
    enviarCorreo({
      para,
      asunto: `Oferta publicada: ${o.titulo}`,
      etiqueta: 'OFERTA PUBLICADA',
      titulo: `«${o.titulo}» ya está publicada`,
      parrafos: [
        `La ven los ${o.tipo === 'practicas' ? 'alumnos' : 'alumni'} de AP institute en AP Careers y la incluiremos en el resumen semanal de ofertas.`,
        o.inscripcion === 'plataforma'
          ? 'Te avisaremos por correo cuando tengas candidatos nuevos.'
          : 'Los candidatos se inscribirán en la web que indicaste.',
      ],
      boton: 'Ver mis ofertas',
      enlace: `${URL}/empresa/ofertas`,
      pie: '',
    })
  );
}

/**
 * Cron cada hora: a cada empresa, un solo correo con los candidatos nuevos
 * que puede ver (compartidos por AP o inscritos en ofertas «todos»).
 */
export async function enviarAvisosEmpresas() {
  const admin = createAdminClient();
  const { data: pendientes } = await admin
    .from('careers_candidaturas')
    .select('id, oferta_id, user_id, compartida, careers_ofertas!inner(id, titulo, empresa_id, compartir_modo, estado, inscripcion)')
    .is('aviso_empresa_en', null)
    .neq('careers_ofertas.estado', 'cerrada')
    .limit(2000);
  const visibles = (pendientes || []).filter((c) => c.careers_ofertas.compartir_modo === 'todos' || c.compartida);
  if (!visibles.length) return { empresas: 0, candidatos: 0 };

  const usuarios = new Map(
    (await enTandas((t) => admin.from('users').select('id, first_name, last_name, email, professional_title').in('id', t), [...new Set(visibles.map((c) => c.user_id))])).map((u) => [u.id, u])
  );
  const porEmpresa = new Map();
  for (const c of visibles) {
    const k = c.careers_ofertas.empresa_id;
    if (!porEmpresa.has(k)) porEmpresa.set(k, []);
    porEmpresa.get(k).push(c);
  }

  let empresas = 0;
  for (const [empresaId, cands] of porEmpresa) {
    const para = await correosEmpresa(admin, empresaId);
    const ids = cands.map((c) => c.id);
    if (para.length) {
      const n = cands.length;
      const r = await seguro('candidatos nuevos', () =>
        enviarCorreo({
          para,
          asunto: n === 1 ? 'Tienes un candidato nuevo en AP Careers' : `Tienes ${n} candidatos nuevos en AP Careers`,
          etiqueta: 'CANDIDATOS NUEVOS',
          titulo: n === 1 ? 'Un candidato nuevo para tus ofertas' : `${n} candidatos nuevos para tus ofertas`,
          parrafos: ['Revisa su perfil, su CV y el encaje con IA en tu portal.'],
          lista: cands.slice(0, 20).map((c) => {
            const u = usuarios.get(c.user_id);
            return {
              titulo: nombreDe(u),
              detalle: [u?.professional_title, c.careers_ofertas.titulo].filter(Boolean).join('. '),
              enlace: `${URL}/candidatura/${c.id}`,
            };
          }),
          boton: 'Ver candidatos',
          enlace: `${URL}/empresa?oferta=${cands[0].oferta_id}`,
          pie: n > 20 ? `Y ${n - 20} más en tu portal.` : '',
        })
      );
      if (r?.error) continue; // se reintenta en la próxima hora
      empresas++;
    }
    await enTandas((t) => admin.from('careers_candidaturas').update({ aviso_empresa_en: new Date().toISOString() }).in('id', t).select('id'), ids);
  }
  return { empresas, candidatos: visibles.length };
}

/* ---------- Resumen semanal ---------- */

function semanaIso(d = new Date()) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dia = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dia);
  const inicio = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return `${t.getUTCFullYear()}-W${String(Math.ceil(((t - inicio) / 86400000 + 1) / 7)).padStart(2, '0')}`;
}

/**
 * Cron de los lunes: ofertas publicadas en los últimos 7 días, a los alumni
 * (empleo) y a los alumnos (prácticas) que no se han dado de baja.
 */
export async function enviarResumenSemanal() {
  const admin = createAdminClient();
  const desde = new Date(Date.now() - 7 * 86400000).toISOString();
  const hoy = hoyMadrid();
  const semana = semanaIso();
  const salida = {};

  for (const [tipo, rol] of [
    ['empleo', 'alumni'],
    ['practicas', 'alumno'],
  ]) {
    const clave = `resumen-${tipo}-${semana}`;
    const { data: ya } = await admin.from('careers_envios').select('clave').eq('clave', clave).maybeSingle();
    if (ya) {
      salida[tipo] = 'ya enviado';
      continue;
    }
    const { data: ofertas } = await admin
      .from('careers_ofertas')
      .select('id, titulo, ubicacion, modalidad, cierra_el, careers_empresas(nombre)')
      .eq('estado', 'publicada')
      .eq('tipo', tipo)
      .gte('publicada_en', desde)
      .order('publicada_en', { ascending: false });
    const abiertas = (ofertas || []).filter((o) => !o.cierra_el || o.cierra_el >= hoy);
    if (!abiertas.length) {
      salida[tipo] = 'sin ofertas nuevas';
      continue;
    }
    const { data: miembros } = await admin.from('careers_miembros').select('user_id, users(email, first_name)').eq('rol', rol).eq('avisos_ofertas', true);
    const destinatarios = (miembros || []).filter((m) => m.users?.email);
    const n = abiertas.length;
    const lista = abiertas.slice(0, 15).map((o) => ({ titulo: o.titulo, detalle: detalleOferta(o), enlace: `${URL}/?oferta=${o.id}` }));
    const asunto = n === 1 ? `Una oferta nueva de ${TIPOS[tipo].toLowerCase()} en AP Careers` : `${n} ofertas nuevas de ${TIPOS[tipo].toLowerCase()} en AP Careers`;

    let enviados = 0;
    for (let i = 0; i < destinatarios.length; i += 100) {
      const tanda = destinatarios.slice(i, i + 100).map((m) => {
        const baja = enlaceBaja(m.user_id);
        return {
          from: CAREERS_FROM,
          to: m.users.email,
          subject: asunto,
          headers: { 'List-Unsubscribe': `<${baja}>` },
          html: plantilla({
            etiqueta: tipo === 'practicas' ? 'PRÁCTICAS DE LA SEMANA' : 'OFERTAS DE LA SEMANA',
            titulo: `${m.users.first_name ? `${m.users.first_name}, estas` : 'Estas'} son las ${tipo === 'practicas' ? 'prácticas' : 'ofertas'} nuevas`,
            parrafos: [tipo === 'practicas' ? 'Prácticas publicadas esta semana para alumnos de AP institute.' : 'Ofertas de empleo publicadas esta semana para la comunidad alumni de AP institute.'],
            lista,
            boton: 'Ver todas las ofertas',
            enlace: `${URL}/`,
            pie: n > 15 ? `Y ${n - 15} más en AP Careers.` : '',
            baja,
          }),
        };
      });
      const r = await seguro('resumen semanal', () => resend.batch.send(tanda));
      if (r && !r.error) enviados += tanda.length;
      else console.error('[careers] resumen semanal, tanda fallida', r?.error);
    }
    await admin.from('careers_envios').insert({ clave, enviados });
    salida[tipo] = { ofertas: n, enviados, destinatarios: destinatarios.length };
  }
  return salida;
}
