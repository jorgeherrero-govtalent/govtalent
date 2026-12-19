// =====================================================================
// Buscador unificado (18-12-2026): una frase, una lista. Solo servidor.
//
//   1. La IA traduce la frase (lib/contactos.js para dentro, plan.js para fuera).
//   2. Se busca a la vez en el directorio y en Coresignal.
//   3. A quien viene de fuera se le busca en TODO el directorio: si ya está,
//      se completa con lo que tenemos (cargo y correo oficiales).
//   4. Se juntan los repetidos y se ordena (unir.js).
//
// De fuera no se guarda nada: falta aclarar si el contrato de Coresignal
// deja conservar los datos. El correo se busca aparte y solo si se pide
// (correo.js).
// =====================================================================

import { interpretarConDatos } from '@/lib/busquedaDirectorio';
import { filtrosDeTexto, filtrosVacios, normalizarFiltros } from '@/lib/contactosFiltros';
import { palabras, nombreNatural } from '@/lib/fuentes/comparar';
import * as coresignal from '@/lib/fuentes/coresignal';
import { correosVerificados } from '@/lib/correosVerificados';
import { nombreInstitucion } from '@/lib/lugares';
import { planificar, normalizarPlan } from './plan';
import { planDePantalla } from './pantalla';
import { deDentro, deFuera, mismaPersona, mismaCasa, unir, porQue, ordenar, encajaFuera, esPublico } from './unir';

const FILAS_DENTRO = 100;
export const COSTE_PAGINA = 20; // créditos de Coresignal por página de 20 personas

/** Nombres de quienes han pedido no aparecer: tampoco vuelven por un proveedor. */
async function objeciones(admin) {
  const tablas = [['fuentes_personas', 'nombre'], ['government_officials', 'full_name'], ['parliamentary_staff', 'full_name']];
  const listas = await Promise.all(tablas.map(async ([tabla, campo]) => {
    const { data, error } = await admin.from(tabla).select(campo).eq('objecion', true).limit(1000);
    // Si no se puede comprobar, no se enseña a nadie de fuera.
    if (error) throw new Error(`No se han podido comprobar las objeciones: ${error.message}`);
    return (data || []).map((f) => f[campo]);
  }));
  return listas.flat().filter(Boolean);
}

async function buscarDentro(admin, frase, avisos, puestos = null) {
  let filtros = puestos;
  try {
    if (!filtros) {
      const r = await interpretarConDatos(admin, frase);
      filtros = r.filtros;
      if (r.aviso) avisos.push(r.aviso);
    }
  } catch (e) {
    console.error('[buscador] interpretar:', e.message);
    filtros = filtrosDeTexto(frase);
    avisos.push('En el directorio se ha buscado por las palabras de la frase: la IA no ha respondido.');
  }
  // Sin filtros saldría el directorio entero.
  if (filtrosVacios(filtros)) return { filtros, total: 0, personas: [] };
  const { data, error } = await admin.rpc('buscar_contactos', { p_filtros: filtros, p_desde: 0, p_cuantos: FILAS_DENTRO });
  if (error) throw new Error(`Directorio: ${error.message}`);
  const personas = (data?.filas || []).map(deDentro);
  // El correo que alguien ya verificó vale para todos: no se vuelve a buscar.
  const sin = personas.filter((p) => !p.email);
  if (sin.length) {
    const ya = await correosVerificados(admin, sin.map((p) => p.id)).catch((e) => {
      console.error('[buscador] verificados:', e.message);
      return {};
    });
    for (const p of sin) if (ya[p.id]) Object.assign(p, { email: ya[p.id], verificado: true });
  }
  return { filtros, total: Number(data?.total) || 0, personas };
}

async function buscarFuera(plan, pagina, avisos) {
  const vacio = { total: 0, personas: [], creditos: 0, quedan: null };
  if (!coresignal.hay()) {
    avisos.push('Solo se ha buscado en el directorio: falta la clave de Coresignal.');
    return vacio;
  }
  let consultas; // [{ cuerpo, total }]
  if (plan.persona) {
    const r = await coresignal.localizar(plan.persona);
    const total = r.posibles || 0;
    consultas = [{ cuerpo: r.cuerpo, total }];
    // Un nombre muy común: pagar una página de veinte no acierta.
    if (total > 20) {
      avisos.push(`Hay ${total >= 1000 ? 'más de 1.000' : total} perfiles con ese nombre y ninguno claro. Añade la empresa.`);
      return { ...vacio, total: 0 };
    }
  } else {
    // Contar es gratis: si no hay nadie, no se paga la página.
    const contadas = async (p) => {
      const r = [];
      for (const cuerpo of coresignal.consultasPlan(p)) r.push({ cuerpo, total: await coresignal.contar(cuerpo) });
      return r;
    };
    consultas = await contadas(plan);
    if (plan.directivos && !consultas.some((c) => c.total)) {
      consultas = await contadas({ ...plan, directivos: false });
      if (consultas.some((c) => c.total)) avisos.push('Nadie con un cargo directivo lo cumple todo: se enseñan todos los niveles.');
    }
  }
  const total = consultas.reduce((s, c) => s + c.total, 0);
  const listas = [];
  let quedan = null;
  for (const c of consultas) {
    if (c.total <= (pagina - 1) * 20) continue;
    const { personas, cabeceras } = await coresignal.verCandidatas(c.cuerpo, pagina);
    listas.push(personas.map(deFuera));
    quedan = cabeceras['x-credits-remaining'] ?? quedan;
  }
  // Una de cada, para que ninguna de las dos consultas tape a la otra.
  const personas = [];
  for (let i = 0; i < 20; i++) for (const l of listas) if (l[i]) personas.push(l[i]);
  return { total, personas, creditos: listas.length * COSTE_PAGINA, quedan, hayMas: consultas.some((c) => c.total > pagina * 20) };
}

/** ¿Está ya en el directorio? Se mira en todo, no solo en lo que cumple los filtros. */
async function cruzar(admin, personas) {
  const encontradas = [];
  for (let i = 0; i < personas.length; i += 5) {
    const tanda = await Promise.all(personas.slice(i, i + 5).map(async (p) => {
      const nombre = palabras(nombreNatural(p.nombre));
      if (nombre.length < 2 || !p.organizacion) return null;
      const { data, error } = await admin.rpc('contactos_filtrados', { p_filtros: { terminos: nombre.slice(0, 2) } }).limit(200);
      if (error) throw new Error(`Directorio: ${error.message}`);
      const suyas = (data || []).filter((f) => mismaPersona(p.nombre, f.nombre) && mismaCasa(p.organizacion, nombreInstitucion(f)));
      return suyas.find((f) => f.email) || suyas[0] || null;
    }));
    encontradas.push(...tanda.filter(Boolean));
  }
  return encontradas.map(deDentro);
}

/** La web de las organizaciones del directorio que no la traen, por el dominio de sus correos: para el logo. */
async function ponerWebs(admin, personas) {
  const faltan = [...new Set(personas.filter((p) => !p.web && p.institucion).map((p) => p.institucion))];
  for (let i = 0; i < faltan.length; i += 50) {
    const { data, error } = await admin.from('email_dominios_institucion').select('institucion, dominio').in('institucion', faltan.slice(i, i + 50));
    if (error) return console.error('[buscador] dominios:', error.message);
    const dominios = new Map((data || []).map((d) => [d.institucion, d.dominio]));
    for (const p of personas) if (!p.web && dominios.get(p.institucion)) p.web = `https://${dominios.get(p.institucion)}`;
  }
}

/**
 * frase → { resumen, personas, totales, creditos, quedan, avisos, plan }
 * pagina: la de fuera (cada una cuesta). Lo de dentro sale siempre en la 1.
 * tocados: { conPlan, plan, filtros, cambios } si en pantalla se han cambiado
 * los filtros o se pide otra página: no se vuelve a planificar la frase.
 */
export async function buscar(admin, frase, { pagina = 1, tocados = null } = {}) {
  const avisos = [];
  let plan;
  let puestos = null;
  let fraseDentro = frase;
  if (tocados?.conPlan) {
    plan = planDePantalla(tocados.plan);
    if (!plan.fuera && !plan.persona) avisos.push('Falta un cargo, un nivel o una organización: solo se ha buscado en el directorio.');
    // Los filtros del directorio los vuelve a sacar la IA con lo cambiado.
    if (tocados.cambios.length) fraseDentro = `${frase.slice(0, 280)}. Cambios: ${tocados.cambios.join('; ')}`;
    else if (tocados.filtros) puestos = normalizarFiltros(tocados.filtros);
  } else if (tocados) {
    plan = normalizarPlan({ dentro: true, fuera: false, resumen: tocados.plan?.resumen });
    puestos = normalizarFiltros(tocados.filtros || {});
  } else {
    try {
      plan = await planificar(frase);
    } catch (e) {
      console.error('[buscador] planificar:', e.message);
      plan = normalizarPlan({ dentro: true, fuera: false });
      avisos.push('Solo se ha buscado en el directorio: la IA no ha podido preparar el resto. Vuelve a intentarlo.');
    }
  }

  // Si una de las dos falla, la otra se enseña igualmente.
  const nada = { total: 0, personas: [] };
  const [dentro, fuera] = await Promise.all([
    plan.dentro && pagina === 1
      ? buscarDentro(admin, fraseDentro, avisos, puestos).catch((e) => {
          console.error('[buscador] dentro:', e.message);
          avisos.push('No se ha podido buscar en el directorio.');
          return nada;
        })
      : nada,
    plan.fuera
      ? buscarFuera(plan, pagina, avisos).catch((e) => {
          console.error('[buscador] fuera:', e.message);
          avisos.push(e.status === 402 ? 'No quedan créditos en Coresignal.' : 'Solo se ha podido buscar en el directorio: los perfiles profesionales no responden.');
          return nada;
        })
      : nada,
  ]);

  let deAfuera = fuera.personas.filter((p) => encajaFuera(p, plan));
  let yaDentro = [];
  if (deAfuera.length) {
    try {
      const vetadas = await objeciones(admin);
      deAfuera = deAfuera.filter((p) => !vetadas.some((n) => mismaPersona(n, p.nombre)));
      yaDentro = await cruzar(admin, deAfuera);
    } catch (e) {
      console.error('[buscador] cruce:', e.message);
      avisos.push('Solo se enseñan personas del directorio: las demás no se han podido cruzar con él.');
      deAfuera = [];
      yaDentro = [];
    }
  }

  if (dentro.total > dentro.personas.length) avisos.push(`En el directorio hay ${dentro.total.toLocaleString('es-ES')} y se enseñan las ${dentro.personas.length} primeras. Concreta más o guarda la búsqueda para tenerlas todas.`);
  const ids = new Set(dentro.personas.map((p) => p.id));
  let personas = unir([...dentro.personas, ...yaDentro.filter((p) => !ids.has(p.id))], deAfuera)
    .map((p) => ({ ...p, porQue: porQue(p, plan) }));
  // Si la búsqueda es solo de empresas, quien resulta ser cargo público sobra.
  if (!plan.dentro) personas = personas.filter((p) => !esPublico(p));
  await ponerWebs(admin, personas);
  const deVerdadDeFuera = personas.filter((p) => p.idFuera).length;
  return {
    resumen: plan.resumen,
    personas: ordenar(personas, plan),
    totales: { dentro: dentro.total, fuera: fuera.total, recibidasDeFuera: fuera.personas.length, descartadas: Math.max(0, fuera.personas.length - deVerdadDeFuera), enLasDos: personas.filter((p) => p.origenes.length > 1).length },
    pagina,
    hayMas: fuera.hayMas || false,
    creditos: fuera.creditos || 0,
    quedan: fuera.quedan ?? null,
    avisos,
    plan,
    filtros: dentro.filtros || null,
  };
}
