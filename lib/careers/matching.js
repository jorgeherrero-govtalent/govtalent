import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Matching con IA de AP Careers: compara cada perfil (experiencia,
 * formación, idiomas, resumen y, si hay, la carta) con la oferta y
 * devuelve una puntuación de 0 a 100 y una frase que la explica.
 * Es lo único de AP Careers que usa IA (decisión de Jorge, 09-12-2026).
 */

const MODELO = 'claude-sonnet-5-5';
const LOTE = 20;

function anio(d) {
  return d ? String(d).slice(0, 4) : '';
}

/** Perfiles de varias personas en texto, para el prompt. */
export async function perfilesEnTexto(userIds) {
  if (!userIds.length) return new Map();
  const admin = createAdminClient();
  const [u, cp, ex, ed, la, mi] = await Promise.all([
    admin.from('users').select('id, professional_title, location').in('id', userIds),
    admin.from('candidate_profiles').select('user_id, bio').in('user_id', userIds),
    admin.from('experiences').select('user_id, title, organization_name, start_date, end_date').in('user_id', userIds),
    admin.from('education').select('user_id, degree, institution, end_date').in('user_id', userIds),
    admin.from('languages').select('user_id, language_name, proficiency').in('user_id', userIds),
    admin.from('careers_miembros').select('user_id, programa, promocion').in('user_id', userIds),
  ]);
  const de = (lista, id, campo = 'user_id') => (lista.data || []).filter((x) => x[campo] === id);
  const textos = new Map();
  for (const id of userIds) {
    const usuario = de(u, id, 'id')[0] || {};
    const bio = de(cp, id)[0]?.bio;
    const programa = de(mi, id)[0];
    textos.set(
      id,
      [
        `Titular: ${usuario.professional_title || 'sin indicar'}. Ciudad: ${usuario.location || 'sin indicar'}.`,
        programa?.programa ? `Programa en AP institute: ${programa.programa}${programa.promocion ? ` (${programa.promocion})` : ''}.` : '',
        `Experiencia: ${de(ex, id).map((e) => `${e.title} en ${e.organization_name} (${anio(e.start_date)}-${e.end_date ? anio(e.end_date) : 'hoy'})`).join('; ') || 'sin indicar'}.`,
        `Formación: ${de(ed, id).map((e) => `${e.degree}, ${e.institution}`).join('; ') || 'sin indicar'}.`,
        `Idiomas: ${de(la, id).map((l) => `${l.language_name}${l.proficiency ? ` ${l.proficiency}` : ''}`).join(', ') || 'sin indicar'}.`,
        bio ? `Resumen: ${String(bio).slice(0, 600)}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    );
  }
  return textos;
}

function textoOferta(o) {
  return [
    `Puesto: ${o.titulo}`,
    `Tipo: ${o.tipo === 'practicas' ? 'prácticas' : 'empleo'}`,
    o.area ? `Área: ${o.area}` : '',
    o.ubicacion ? `Ubicación: ${o.ubicacion}${o.modalidad ? `, ${o.modalidad}` : ''}` : '',
    o.descripcion ? `Descripción: ${String(o.descripcion).slice(0, 3000)}` : '',
    o.requisitos?.length ? `Requisitos:\n- ${o.requisitos.join('\n- ')}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

async function puntuarLote(oferta, candidatos) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('Falta ANTHROPIC_API_KEY');
  const bloque = candidatos
    .map((c) => `ID:${c.id}\n${c.texto}${c.carta ? `\nCarta: ${String(c.carta).slice(0, 800)}` : ''}\n---`)
    .join('\n');
  const prompt = `Ayudas a un equipo de selección de asuntos públicos y gobierno a valorar candidatos para una oferta concreta.

OFERTA
${textoOferta(oferta)}

CANDIDATOS
${bloque}

Puntúa el encaje de cada candidato con esta oferta de 0 a 100. Básate solo en lo que dice su perfil: si falta información, no la supongas y puntúa más bajo. El motivo es una sola frase en castellano, concreta, que diga qué encaja y, si lo hay, qué le falta. Sin nombres propios de personas.

Responde SOLO con un array JSON: [{"id":"ID","puntuacion":85,"motivo":"..."}], una entrada por candidato.`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: MODELO, max_tokens: 3000, messages: [{ role: 'user', content: prompt }] }),
  });
  if (!res.ok) throw new Error(`Anthropic ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const texto = data.content?.find((b) => b.type === 'text')?.text || '[]';
  const json = texto.match(/\[[\s\S]*\]/);
  const lista = JSON.parse(json ? json[0] : texto);
  const validos = new Set(candidatos.map((c) => c.id));
  return lista
    .filter((r) => validos.has(String(r.id)) && Number.isFinite(Number(r.puntuacion)))
    .map((r) => ({
      id: String(r.id),
      puntuacion: Math.max(0, Math.min(100, Math.round(Number(r.puntuacion)))),
      motivo: String(r.motivo || '').slice(0, 400),
    }));
}

/** candidatos: [{ id, texto, carta? }]. Devuelve [{ id, puntuacion, motivo }]. */
export async function puntuar(oferta, candidatos) {
  const resultados = [];
  for (let i = 0; i < candidatos.length; i += LOTE) {
    resultados.push(...(await puntuarLote(oferta, candidatos.slice(i, i + LOTE))));
  }
  return resultados;
}
