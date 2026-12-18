// =====================================================================
// Conector de FullEnrich (API v2): el correo de trabajo de una persona,
// preguntando a varios proveedores en cascada. Solo servidor.
// Clave en FULLENRICH_API_KEY. 1 crédito por correo encontrado.
//
//   hay()               ¿está configurado?
//   pedirCorreos(personas) → id de la petición (máximo 100 personas)
//   resultado(id)       → { listo, estado, creditos, filas: [{ correos, estado }] }
// =====================================================================

const API = 'https://app.fullenrich.com/api/v2';
export const hay = () => !!process.env.FULLENRICH_API_KEY;

async function pedir(ruta, opciones = {}) {
  const res = await fetch(`${API}${ruta}`, {
    ...opciones,
    headers: { accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.FULLENRICH_API_KEY || ''}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(30000),
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}

const fallo = (r) => new Error(`FullEnrich respondió ${r.status}: ${JSON.stringify(r.json || {}).slice(0, 200)}`);

/** Solo correo de trabajo: ni móvil ni correo personal. */
export function cuerpoPeticion(personas) {
  return {
    name: 'GovTalent',
    data: personas.map((p, i) => ({
      first_name: p.pila,
      last_name: p.apellidos,
      company_name: p.institucion,
      ...(p.linkedin ? { linkedin_url: p.linkedin } : {}),
      enrich_fields: ['contact.work_emails'],
      custom: { n: String(i) },
    })),
  };
}

export async function pedirCorreos(personas) {
  const r = await pedir('/contact/enrich/bulk', { method: 'POST', body: JSON.stringify(cuerpoPeticion(personas)) });
  if (r.status !== 200 || !r.json?.enrichment_id) throw fallo(r);
  return r.json.enrichment_id;
}

/** Respuesta → filas en el orden en que se pidieron. */
export function normalizarResultado(json, cuantas) {
  const filas = Array.from({ length: cuantas }, () => ({ correos: [], estado: null }));
  for (const [i, d] of (json?.data || []).entries()) {
    const fila = filas[Number(d.custom?.n ?? i)];
    if (!fila) continue;
    const mejor = d.contact_info?.most_probable_work_email;
    const todos = [mejor, ...(d.contact_info?.work_emails || [])].filter((e) => e?.email && !/^INVALID/.test(e.status || ''));
    fila.correos = [...new Set(todos.map((e) => String(e.email).trim().toLowerCase()))];
    fila.estado = todos[0]?.status || null;
  }
  return filas;
}

export async function resultado(id, cuantas) {
  const r = await pedir(`/contact/enrich/bulk/${encodeURIComponent(id)}`);
  // 400 = aún no está; 429 = demasiado pronto para volver a preguntar.
  if (r.status === 429 || (r.status === 400 && /in_progress/.test(JSON.stringify(r.json)))) return { listo: false, estado: 'IN_PROGRESS' };
  if (r.status !== 200 && r.status !== 402) throw fallo(r);
  const estado = r.json?.status || 'UNKNOWN';
  if (['CREATED', 'IN_PROGRESS', 'RATE_LIMIT'].includes(estado)) return { listo: false, estado };
  return { listo: true, estado, creditos: r.json?.cost?.credits ?? null, filas: normalizarResultado(r.json, cuantas) };
}
