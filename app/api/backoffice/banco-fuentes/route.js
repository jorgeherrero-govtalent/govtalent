// =====================================================================
// BACKOFFICE: banco de pruebas de fuentes de personas (17-12-2026, temporal)
// app/api/backoffice/banco-fuentes/route.js
//
//   ?                                  → qué haría y qué fuentes hay, sin llamar a nadie
//   ?fuente=coresignal&prueba=busquedas&ejecutar=1  → las cinco búsquedas
//   ?fuente=coresignal&prueba=personas&ejecutar=1   → personas con cargo y correo conocidos
//   ?prueba=lista  → formulario para pegar una lista propia (nombre | organización | cargo)
//   &n=40          personas (máximo 90)
//   &creditos=900  tope de créditos en fichas; al llegar, se para
//   &solo=energia  una sola búsqueda
//
// No guarda nada: el resultado sale en la respuesta. Solo platform_admin.
// Al proveedor se le da el nombre, nunca el correo que ya conocemos.
// Borrar la ruta al terminar la prueba; lib/fuentes se queda.
// =====================================================================

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { limpiar, pareceNoPersona, DOMINIOS_GENERICOS } from '@/lib/patronesCorreo';
import { FUENTES } from '@/lib/fuentes';
import { BUSQUEDAS } from '@/lib/fuentes/busquedasPrueba';
import { nombreNatural, sirveParaLaMuestra, elegirCandidata, elegirPorOrganizacion, leerLista, mismaOrganizacion, compararCorreo, resumirPersonas } from '@/lib/fuentes/comparar';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const GRUPOS = {
  'Cargos públicos': ['ejecutivo', 'legislativo', 'autonómico', 'local'],
  Medios: ['medios'],
  Organizaciones: ['sector público', 'agentes sociales', 'tercer sector', 'institucional'],
};
// En LinkedIn ponen la institución, no la dirección general en la que trabajan.
const MATRICES = { 'ec.europa.eu': 'European Commission', 'europarl.europa.eu': 'European Parliament' };
const MAX_PERSONAS = 90;
const LIMITE_MS = 270000;

async function requireSuperadmin() {
  const supabase = createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return null;
  const { data: profile } = await supabase.from('users').select('role').eq('id', authData.user.id).single();
  return profile?.role === 'platform_admin' ? authData.user : null;
}

// Orden fijo y repartido: la misma muestra en cada llamada y con cada fuente.
function mezcla(texto) {
  let h = 2166136261;
  for (const c of `banco-2026-12|${texto}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

function nominativo(nombre, email) {
  const local = limpiar(email.split('@')[0]).replace(/[^a-z]/g, '');
  return limpiar(nombre).split(/[^a-z]+/).filter((w) => w.length >= 4).some((w) => local.includes(w));
}

async function muestra(admin, n) {
  const porGrupo = Math.ceil(n / Object.keys(GRUPOS).length);
  const elegidas = [];
  for (const [grupo, tipos] of Object.entries(GRUPOS)) {
    const filas = [];
    for (let desde = 0; desde < 12000; desde += 1000) {
      const { data, error } = await admin
        .from('directorio_pro_mat')
        .select('id, nombre, cargo, institucion, email')
        .in('tipo_institucion', tipos)
        .not('email', 'is', null)
        .not('cargo', 'is', null)
        .order('id', { ascending: true })
        .range(desde, desde + 999);
      if (error) throw new Error(error.message);
      filas.push(...(data || []));
      if (!data || data.length < 1000) break;
    }
    const porDominio = new Map();
    const vistos = new Set();
    let cuantas = 0;
    const validas = filas
      .map((f) => ({ ...f, email: String(f.email).trim().toLowerCase() }))
      .filter((f) => /^[^@\s,;]+@[^@\s,;]+\.[a-z]{2,}$/.test(f.email))
      .filter((f) => !DOMINIOS_GENERICOS.has(f.email.split('@')[1]) && !pareceNoPersona(f.nombre) && sirveParaLaMuestra(f) && nominativo(f.nombre, f.email))
      .sort((a, b) => mezcla(a.id) - mezcla(b.id));
    for (const f of validas) {
      const dom = f.email.split('@')[1];
      if (vistos.has(f.email) || (porDominio.get(dom) || 0) >= 2) continue;
      vistos.add(f.email);
      porDominio.set(dom, (porDominio.get(dom) || 0) + 1);
      elegidas.push({ grupo, nombre: nombreNatural(f.nombre), cargo: f.cargo, institucion: f.institucion, esperado: f.email });
      if (++cuantas >= porGrupo) break;
    }
  }
  // Alternando grupos: si se para a mitad, siguen los tres representados.
  const colas = Object.keys(GRUPOS).map((g) => elegidas.filter((e) => e.grupo === g));
  const orden = [];
  for (let i = 0; i < porGrupo; i++) for (const c of colas) if (c[i]) orden.push(c[i]);
  return orden.slice(0, n);
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
// Clave mala, sin créditos o límite alcanzado: se para, no se insiste.
const grave = (e) => [401, 402, 403, 429].includes(e?.status);

async function probarBusquedas(fuente, solo) {
  const salida = [];
  let parada = null;
  for (const b of BUSQUEDAS.filter((x) => !solo || x.id === solo)) {
    try {
      const r = await fuente.buscarPersonas(b.filtros, { limite: 20 });
      salida.push({ id: b.id, frase: b.frase, devueltas: r.personas.length, con_cargo: r.personas.filter((p) => p.cargo).length, avisos: r.avisos, cabeceras: r.cabeceras, claves: r.claves, personas: r.personas });
    } catch (e) {
      salida.push({ id: b.id, frase: b.frase, error: e.message });
      if (grave(e)) {
        parada = e.message;
        break;
      }
    }
    await espera(1000);
  }
  return { parada, busquedas: salida };
}

async function probarPersonas(fuente, personas, tope) {
  const inicio = Date.now();
  const filas = [];
  let gastados = 0;
  let quedan = null;
  let claves = null;
  let parada = null;
  for (const p of personas) {
    if (gastados + fuente.COSTE_FICHA > tope) {
      parada = `Tope de ${tope} créditos`;
      break;
    }
    if (Date.now() - inicio > LIMITE_MS) {
      parada = 'Tiempo agotado';
      break;
    }
    const base = { grupo: p.grupo, nombre: p.nombre, cargo: p.cargo, institucion: p.institucion, esperado: p.esperado };
    try {
      // Localizar es gratis. Ante la duda no se adivina ni se gasta una ficha.
      const { id, motivo } = await fuente.localizar({ nombre: p.nombre, organizacion: p.institucion, matriz: MATRICES[p.esperado.split('@')[1]] });
      if (!id) {
        filas.push({ ...base, encontrada: false, motivo });
        continue;
      }
      gastados += fuente.COSTE_FICHA;
      const { persona: f, cabeceras } = await fuente.ficha(id);
      claves = claves || f.claves;
      quedan = cabeceras['x-credits-remaining'] ?? quedan;
      const { elegida, motivo: descarte } = elegirCandidata(p, [f]);
      if (!elegida) {
        filas.push({ ...base, encontrada: false, motivo: descarte, descartada: { nombre: f.nombre, organizacion: f.organizacion } });
        continue;
      }
      filas.push({
        ...base,
        encontrada: true,
        cargo_fuente: f.cargo,
        organizacion_fuente: f.organizacion,
        misma_organizacion: mismaOrganizacion(p, f),
        correo: compararCorreo(p.esperado, f.correos),
        correos_fuente: f.correos,
        foto: !!f.foto,
        puestos: f.puestos.length,
        formacion: f.formacion.length,
        linkedin: f.linkedin,
        actualizado: f.actualizado,
      });
    } catch (e) {
      filas.push({ ...base, encontrada: false, motivo: e.message, error: true });
      if (grave(e)) {
        parada = e.message;
        break;
      }
    }
    await espera(400);
  }
  // Un fallo de la API no es una persona que falte: no cuenta en el resumen.
  const medidas = filas.filter((f) => !f.error);
  const resumen = { total: resumirPersonas(medidas) };
  for (const g of Object.keys(GRUPOS)) resumen[g] = resumirPersonas(medidas.filter((f) => f.grupo === g));
  return { parada, pedidas: personas.length, errores: filas.length - medidas.length, creditos_estimados: gastados, creditos_restantes: quedan, campos_ficha: claves, resumen, filas };
}

// Lista pegada: localizar gratis y mirar a los candidatos (20 créditos por persona como mucho).
async function probarLista(fuente, personas, tope) {
  const inicio = Date.now();
  const filas = [];
  let gastados = 0;
  let quedan = null;
  let parada = null;
  for (const p of personas) {
    if (gastados + fuente.COSTE_FICHA > tope) parada = `Tope de ${tope} créditos`;
    if (Date.now() - inicio > LIMITE_MS) parada = 'Tiempo agotado';
    if (parada) break;
    try {
      const { motivo, posibles = 0, cuerpo } = await fuente.localizar({ nombre: p.nombre, organizacion: p.institucion, matriz: p.matriz });
      if (!posibles || posibles > 20) {
        filas.push({ ...p, encontrada: false, motivo });
        continue;
      }
      gastados += fuente.COSTE_FICHA;
      const { personas: candidatas, cabeceras } = await fuente.verCandidatas(cuerpo);
      quedan = cabeceras['x-credits-remaining'] ?? quedan;
      const { elegida, mismas } = elegirPorOrganizacion(p, candidatas);
      const corta = (c) => ({ nombre: c.nombre, cargo: c.cargo, organizacion: c.organizacion, linkedin: c.linkedin });
      filas.push(elegida
        ? { ...p, encontrada: true, fuente: corta(elegida) }
        : { ...p, encontrada: false, motivo: 'nadie con ese nombre en esa organización', posibles, candidatas: (mismas.length ? mismas : candidatas).slice(0, 6).map(corta) });
    } catch (e) {
      filas.push({ ...p, encontrada: false, motivo: e.message, error: true });
      if (grave(e)) {
        parada = e.message;
        break;
      }
    }
  }
  const medidas = filas.filter((f) => !f.error);
  const encontradas = medidas.filter((f) => f.encontrada).length;
  return { parada, pedidas: personas.length, errores: filas.length - medidas.length, creditos_estimados: gastados, creditos_restantes: quedan, medidas: medidas.length, encontradas, cobertura_pct: medidas.length ? Math.round((encontradas / medidas.length) * 100) : null, filas };
}

const FORMULARIO = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Prueba con lista</title>
<body style="font:16px/1.5 system-ui;max-width:760px;margin:40px auto;padding:0 16px">
<h1 style="font-size:22px">Prueba con lista</h1>
<p>Una persona por línea: <b>nombre | organización | cargo</b>. Sin correos. Máximo 40.</p>
<form method="post" onsubmit="b.disabled=true;b.textContent='Buscando, no cierres la pestaña…'">
<textarea name="lista" required rows="18" style="width:100%;box-sizing:border-box;font:14px/1.5 monospace"></textarea>
<p><label>Tope de créditos <input name="creditos" type="number" value="700" min="20" max="700"></label></p>
<button id="b" style="font:inherit;padding:8px 16px">Lanzar la prueba</button></form></body></html>`;

export async function POST(request) {
  const origen = request.headers.get('origin');
  if (!origen || new URL(origen).host !== request.headers.get('host')) return NextResponse.json({ error: 'Origen no válido' }, { status: 403 });
  if (!(await requireSuperadmin())) return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  const fuente = FUENTES.coresignal;
  if (!fuente.hay()) return NextResponse.json({ error: 'Falta la clave de Coresignal en Vercel' }, { status: 500 });
  const datos = await request.formData();
  const { buenas, malas } = leerLista(datos.get('lista'));
  // Si hay líneas mal escritas no se gasta nada: se corrigen antes.
  if (malas.length || !buenas.length || buenas.length > 40) {
    return NextResponse.json({ error: malas.length ? 'Corrige estas líneas: nombre | organización | cargo, sin correos' : 'La lista tiene que tener entre 1 y 40 personas', lineas: malas }, { status: 400 });
  }
  const tope = Math.min(700, Math.max(0, Number(datos.get('creditos')) || 0));
  const r = await probarLista(fuente, buenas, tope);
  return NextResponse.json({ fuente: 'coresignal', prueba: 'lista', ...r }, { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function GET(request) {
  if (!(await requireSuperadmin())) return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  const sp = new URL(request.url).searchParams;
  if (sp.get('prueba') === 'lista') return new NextResponse(FORMULARIO, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store' } });
  const prueba = sp.get('prueba') === 'personas' ? 'personas' : 'busquedas';
  const n = Math.min(MAX_PERSONAS, Math.max(3, Number(sp.get('n')) || 40));
  const tope = Math.max(0, Number(sp.get('creditos')) || 900);
  const nombreFuente = sp.get('fuente') || 'coresignal';
  const fuente = Object.hasOwn(FUENTES, nombreFuente) ? FUENTES[nombreFuente] : null;
  if (!fuente) return NextResponse.json({ error: 'Fuente desconocida' }, { status: 400 });
  if (prueba === 'personas' && !fuente.localizar) return NextResponse.json({ error: 'Esta fuente solo tiene la prueba de búsquedas' }, { status: 400 });

  try {
    const personas = prueba === 'personas' ? await muestra(createAdminClient(), n) : [];
    if (sp.get('ejecutar') !== '1') {
      return NextResponse.json({
        ensayo: true,
        fuentes: Object.fromEntries(Object.entries(FUENTES).map(([k, f]) => [k, f.hay() ? 'lista' : 'sin clave'])),
        prueba,
        coste_maximo: prueba === 'personas' ? Math.min(tope, personas.length * fuente.COSTE_FICHA) : null,
        busquedas: BUSQUEDAS,
        muestra: personas.map(({ grupo, nombre, cargo, institucion }) => ({ grupo, nombre, cargo, institucion })),
      });
    }
    if (!fuente.hay()) return NextResponse.json({ error: `Faltan las claves de ${nombreFuente} en Vercel` }, { status: 500 });
    const r = prueba === 'personas' ? await probarPersonas(fuente, personas, tope) : await probarBusquedas(fuente, sp.get('solo'));
    return NextResponse.json({ fuente: nombreFuente, prueba, ...r }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
