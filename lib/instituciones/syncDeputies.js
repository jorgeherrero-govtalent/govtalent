import { createClient } from '@supabase/supabase-js';
import { LEGISLATURA, AVISO_DISOLUCION } from '@/lib/legislatura';
import { leerDatosAbiertos } from '@/lib/congresoDatosAbiertos';

function admin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function slugify(text) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

// "Abades Martínez, Cristina" -> { firstName: 'Cristina', lastName: 'Abades Martínez' }
function splitName(nombreOficial) {
  const [lastName, firstName] = nombreOficial.split(',').map((s) => s.trim());
  return { firstName: firstName || '', lastName: lastName || nombreOficial };
}

// "17/08/2023" -> "2023-08-17"
function parseFechaEs(fecha) {
  if (!fecha) return null;
  const [d, m, y] = fecha.split('/');
  if (!d || !m || !y) return null;
  return `${y}-${m}-${d}`;
}

// Hasta la XV la biografía venía en un campo; desde la XVI, por apartados.
// Los datos personales (estado civil, hijos) no se guardan.
const APARTADOS_BIO = [
  ['FORMACIONACADEMICA', 'Formación académica'],
  ['ACTIVIDADPROFESIONAL', 'Actividad profesional'],
  ['ACTIVIDADPOLITICA', 'Actividad política'],
  ['OTRASACTIVIDADES', 'Otras actividades'],
];

function biografia(row) {
  if (row.BIOGRAFIA) return row.BIOGRAFIA;
  const partes = APARTADOS_BIO.map(([campo, titulo]) => [titulo, String(row[campo] || '').trim()])
    .filter(([, texto]) => texto)
    .map(([titulo, texto]) => `${titulo}\n${texto}`);
  return partes.length ? partes.join('\n\n') : null;
}

export async function syncDeputiesFase1() {
  const supabase = admin();
  const stats = { records_received: 0, records_created: 0, records_updated: 0, records_deactivated: 0 };

  // 1. Descargar el JSON del día. Antes de escribir nada: si la lista aún
  // no es la de las nuevas Cortes, no puede quedar a medias el cambio.
  const rows = (await leerDatosAbiertos('diputados', ['DiputadosActivos'])).DiputadosActivos.datos;

  // Con las Cortes disueltas el Congreso solo publica a los que siguen en
  // la Diputación Permanente: no es un fallo, se conserva lo que había.
  if (LEGISLATURA.disuelta && Array.isArray(rows) && rows.length < 300) {
    return { ...stats, pausado: AVISO_DISOLUCION, publicados_ahora: rows.length };
  }
  // Disueltas las Cortes y con la lista completa otra vez: ya son los de la
  // legislatura nueva. Guardarlos con la antigua los mezclaría.
  if (LEGISLATURA.disuelta && Array.isArray(rows)) {
    throw new Error(`El Congreso ya publica ${rows.length} diputados: hay nuevas Cortes y falta cambiar lib/legislatura.js`);
  }
  if (!Array.isArray(rows) || rows.length < 300) {
    // Punto 25 del brief: si el dataset trae muchos menos registros de lo
    // esperado (normalmente ~350), no se toca nada — se marca error y ya.
    throw new Error(`El dataset trajo ${Array.isArray(rows) ? rows.length : 0} registros — muy pocos, no se continúa`);
  }
  stats.records_received = rows.length;

  // 2. Legislatura vigente (lib/legislatura.js). La primera vez se crea sin
  // activar: pasa a ser la vigente al final, con los diputados ya cargados.
  const { data: legislature, error: legError } = await supabase
    .from('legislatures')
    .upsert({ code: LEGISLATURA.romana, name: `${LEGISLATURA.romana} Legislatura` }, { onConflict: 'code' })
    .select()
    .single();
  if (legError) throw new Error(`No se pudo preparar la legislatura: ${legError.message}`);
  const estrena = !legislature.active;

  // Los códigos de diputado se reasignan en cada legislatura y son únicos
  // en la tabla: se sueltan los de la anterior para que no choquen con los
  // nuevos, que pone la Fase 2. Los de las comisiones de entonces siguen
  // guardados en es_committee_members.
  const { error: errorCodigos } = await supabase
    .from('deputies')
    .update({ cod_parlamentario: null })
    .neq('legislature_id', legislature.id)
    .not('cod_parlamentario', 'is', null);
  if (errorCodigos) throw new Error(`No se pudieron soltar los códigos de la legislatura anterior: ${errorCodigos.message}`);

  // 3. Grupos parlamentarios — se derivan de los propios diputados.
  const groupNames = [...new Set(rows.map((r) => r.GRUPOPARLAMENTARIO).filter(Boolean))];
  const groupIdByName = {};
  for (const name of groupNames) {
    const slug = slugify(name);
    const { data: group, error: groupError } = await supabase
      .from('parliamentary_groups')
      .upsert(
        { legislature_id: legislature.id, name, slug, source: 'congreso.es', source_updated_at: new Date().toISOString() },
        { onConflict: 'legislature_id,slug' }
      )
      .select()
      .single();
    if (groupError) throw new Error(`No se pudo guardar el grupo "${name}": ${groupError.message}`);
    groupIdByName[name] = group.id;
  }

  // 4. Diputados que ya teníamos activos, para detectar bajas por diferencia.
  // Todos los activos, sean de esta legislatura o de la anterior: al
  // empezar una nueva, quien no repita causa baja.
  const { data: existingActive } = await supabase
    .from('deputies')
    .select('id, slug, official_bio')
    .eq('active', true);
  const existingSlugs = new Set((existingActive || []).map((d) => d.slug));
  // Si el Congreso aún no publica la biografía de quien repite, se conserva
  // la que había.
  const bioPrevia = new Map((existingActive || []).map((d) => [d.slug, d.official_bio]));
  const incomingSlugs = new Set();

  // 5. Preparar todos los diputados y guardarlos en un único envío — mucho
  // más rápido y fiable que 350 peticiones sueltas, una por una. No se toca
  // cod_parlamentario, photo_url ni email — esos los rellena la Fase 2.
  const payloads = [];
  for (const row of rows) {
    const { firstName, lastName } = splitName(row.NOMBRE);
    const baseSlug = slugify(`${firstName} ${lastName}`);
    let slug = baseSlug;
    let attempt = 1;
    // Evita colisiones de slug entre homónimos reales (poco frecuente, pero posible).
    while (incomingSlugs.has(slug)) {
      attempt += 1;
      slug = `${baseSlug}-${attempt}`;
    }
    incomingSlugs.add(slug);

    payloads.push({
      legislature_id: legislature.id,
      full_name: row.NOMBRE,
      first_name: firstName,
      last_name: lastName,
      slug,
      constituency: row.CIRCUNSCRIPCION,
      parliamentary_group_id: row.GRUPOPARLAMENTARIO ? groupIdByName[row.GRUPOPARLAMENTARIO] : null,
      mandate_start: parseFechaEs(row.FECHAALTA),
      active: true,
      official_bio: biografia(row) || bioPrevia.get(slug) || null,
      source: 'congreso.es',
      source_updated_at: new Date().toISOString(),
    });

    if (existingSlugs.has(slug)) stats.records_updated += 1;
    else stats.records_created += 1;
  }

  const { error: upsertError } = await supabase.from('deputies').upsert(payloads, { onConflict: 'slug' });
  if (upsertError) throw new Error(`No se pudo guardar el lote de diputados: ${upsertError.message}`);

  // 6. Bajas: quien estaba activo y ya no aparece en el dataset de hoy.
  const droppedSlugs = [...existingSlugs].filter((s) => !incomingSlugs.has(s));
  if (droppedSlugs.length > 0) {
    const { error: deactivateError } = await supabase
      .from('deputies')
      .update({ active: false, mandate_end: new Date().toISOString().slice(0, 10) })
      .in('slug', droppedSlugs);
    if (deactivateError) throw new Error(`No se pudieron marcar las bajas: ${deactivateError.message}`);
    stats.records_deactivated = droppedSlugs.length;
  }

  // Los grupos de la legislatura anterior quedan archivados: los nombres se
  // repiten y no puede haber dos «Grupo Parlamentario Socialista» activos.
  const { error: errorGrupos } = await supabase
    .from('parliamentary_groups')
    .update({ active: false })
    .neq('legislature_id', legislature.id)
    .eq('active', true);
  if (errorGrupos) throw new Error(`No se pudieron archivar los grupos anteriores: ${errorGrupos.message}`);

  if (estrena) {
    // Grupos y comisiones se siguen por su nombre en la dirección, igual en
    // las dos legislaturas. Sin borrar la huella, el detector compararía el
    // grupo nuevo con el de antes y avisaría de cambios que no lo son.
    const { error: errorHuellas } = await supabase.from('entity_snapshots').delete().in('kind', ['grupo', 'comision']);
    if (errorHuellas) throw new Error(`No se pudieron reiniciar las huellas: ${errorHuellas.message}`);
    stats.legislatura_estrenada = LEGISLATURA.romana;
  }

  // La legislatura vigente es solo una.
  const { error: errorVigente } = await supabase.from('legislatures').update({ active: true }).eq('id', legislature.id);
  if (errorVigente) throw new Error(`No se pudo activar la legislatura: ${errorVigente.message}`);
  await supabase.from('legislatures').update({ active: false }).neq('id', legislature.id).eq('active', true);

  // 7. Recalcular member_count por grupo (dato informativo, no fuente de verdad).
  for (const [name, groupId] of Object.entries(groupIdByName)) {
    const { count } = await supabase
      .from('deputies')
      .select('id', { count: 'exact', head: true })
      .eq('parliamentary_group_id', groupId)
      .eq('active', true);
    await supabase.from('parliamentary_groups').update({ member_count: count || 0 }).eq('id', groupId);
  }

  return stats;
}
