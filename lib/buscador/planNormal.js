// El plan de búsqueda, limpio y acotado. Puro: lo usan plan.js (lo que dice
// la IA) y pantalla.js (los filtros tocados a mano, también en el navegador).

const lista = (v, max = 16) =>
  Array.isArray(v) ? [...new Set(v.map((x) => String(x || '').trim().slice(0, 80)).filter((x) => x.length > 1))].slice(0, max) : [];

/** Limpia y acota el plan (venga de la IA o de una prueba). */
export function normalizarPlan(j = {}) {
  const p = j.persona && typeof j.persona === 'object' ? j.persona : null;
  const nombre = typeof p?.nombre === 'string' ? p.nombre.trim().slice(0, 120) : '';
  const plan = {
    dentro: j.dentro !== false,
    fuera: j.fuera === true,
    funciones: lista(j.funciones),
    cargos: lista(j.cargos),
    especialidad: lista(j.especialidad, 20),
    directivos: j.directivos === true,
    socios: j.socios === true && lista(j.palabras_empresa).length > 0,
    palabrasEmpresa: lista(j.palabras_empresa),
    sectores: lista(j.sectores),
    empresas: lista(j.empresas, 20),
    zonas: lista(j.zonas, 10),
    pais: typeof j.pais === 'string' && j.pais.trim() ? j.pais.trim().slice(0, 60) : 'Spain',
    empleadosMin: Number(j.empleados_min) > 0 ? Math.floor(Number(j.empleados_min)) : null,
    persona: nombre.split(/\s+/).length >= 2 ? { nombre, organizacion: typeof p.organizacion === 'string' && p.organizacion.trim() ? p.organizacion.trim().slice(0, 160) : null } : null,
    resumen: typeof j.resumen === 'string' ? j.resumen.slice(0, 240) : '',
  };
  // Una administración local nombrada: manda su nombre. Ni sector ni zona, que
  // dejarían fuera a quien vive en otro sitio.
  plan.local = lista(j.entidades_locales).filter((n) => /ayuntamiento|ajuntament|concello|udal|diputaci|deputaci|aldundi|cabildo|consell|consejo insular/i.test(n));
  if (plan.local.length && !plan.persona) {
    Object.assign(plan, { dentro: true, fuera: true, empresas: plan.local, sectores: [], zonas: [], socios: false, empleadosMin: null });
    if (!plan.funciones.length && !plan.cargos.length) plan.directivos = true;
    return plan;
  }
  // Sin nada concreto que pedir fuera, no se gasta: saldría cualquiera.
  if (!plan.persona && !plan.socios && !plan.funciones.length && !plan.cargos.length && !(plan.directivos && (plan.empresas.length || plan.sectores.length))) plan.fuera = false;
  return plan;
}
