// =====================================================================
// Buscador de personas: los filtros que se ven y se tocan en la pantalla
// (components/buscador/BuscarPersonas.js). Puro: sirve en el navegador y
// en el servidor.
//
// Hay dos juegos de filtros por debajo: el plan (empresas, asociaciones,
// medios y administración local, plan.js) y los del directorio
// (lib/contactosFiltros.js). Si la búsqueda usa el plan, se enseña el plan;
// si solo mira el directorio, los del directorio.
// =====================================================================

import { BANDAS, PAPELES, TIPO_LABEL, filtrosVacios } from '../contactosFiltros.js';
import { normalizarPlan } from './planNormal.js';

// Sectores con los nombres de LinkedIn. En pantalla sale una etiqueta por
// grupo: quitarla quita todos sus nombres.
export const SECTORES = {
  Energía: ['Electric Power Generation', 'Utilities', 'Oil and Gas', 'Renewable Energy', 'Renewable Energy Power Generation', 'Renewables & Environment', 'Oil & Energy', 'Electric Power Transmission, Control, and Distribution'],
  Farmacéutico: ['Pharmaceutical Manufacturing', 'Pharmaceuticals', 'Biotechnology Research', 'Biotechnology'],
  Sanidad: ['Hospitals and Health Care', 'Hospital & Health Care', 'Medical Equipment Manufacturing', 'Medical Devices', 'Medical Practices'],
  'Banca y finanzas': ['Banking', 'Financial Services', 'Capital Markets', 'Investment Management'],
  Seguros: ['Insurance'],
  'Patronales y asociaciones': ['Industry Associations'],
  'Entidades sociales': ['Civic and Social Organizations', 'Non-profit Organizations', 'Non-profit Organization Management', 'Fundraising'],
  'Defensa y aeroespacial': ['Defense and Space Manufacturing', 'Defense & Space', 'Aviation and Aerospace Component Manufacturing', 'Aviation & Aerospace'],
  'Asuntos públicos y comunicación': ['Government Relations', 'Government Relations Services', 'Public Policy Offices', 'Public Policy', 'Public Relations and Communications Services'],
  'Medios de comunicación': ['Broadcast Media Production and Distribution', 'Newspaper Publishing', 'Newspapers', 'Online Audio and Video Media', 'Online Media', 'Broadcast Media', 'Book and Periodical Publishing', 'Media Production', 'Publishing'],
  Telecomunicaciones: ['Telecommunications', 'Wireless Services'],
  Tecnología: ['Software Development', 'Computer Software', 'IT Services and IT Consulting', 'Information Technology & Services', 'Technology, Information and Internet', 'Internet'],
  Consultoría: ['Business Consulting and Services', 'Management Consulting', 'Strategic Management Services'],
  Despachos: ['Law Practice', 'Legal Services'],
  Construcción: ['Construction', 'Civil Engineering'],
  Inmobiliario: ['Real Estate', 'Leasing Non-residential Real Estate'],
  Automoción: ['Motor Vehicle Manufacturing', 'Automotive'],
  'Transporte y logística': ['Transportation, Logistics, Supply Chain and Storage', 'Transportation/Trucking/Railroad', 'Logistics and Supply Chain', 'Airlines and Aviation', 'Rail Transportation', 'Maritime Transportation'],
  'Alimentación y bebidas': ['Food and Beverage Services', 'Food and Beverage Manufacturing', 'Food & Beverages', 'Beverage Manufacturing', 'Food Production'],
  'Agricultura y ganadería': ['Farming', 'Farming, Ranching, Forestry', 'Agriculture'],
  'Comercio y gran consumo': ['Retail', 'Consumer Goods', 'Manufacturing'],
  Turismo: ['Hospitality', 'Travel Arrangements', 'Leisure, Travel & Tourism'],
  Educación: ['Higher Education', 'Education Administration Programs', 'Education Management', 'Education'],
  'Medio ambiente y agua': ['Environmental Services', 'Water Supply and Irrigation Systems', 'Waste Treatment and Disposal'],
};
const GRUPO_DE = new Map(Object.entries(SECTORES).flatMap(([g, l]) => l.map((s) => [s.toLowerCase(), g])));
export const grupoSector = (s) => GRUPO_DE.get(String(s || '').toLowerCase()) || s;

export const CAMPOS = ['cargo', 'especialidad', 'comision', 'nivel', 'sector', 'zona', 'organizacion'];
const ES_LOCAL = /ayuntamiento|ajuntament|concello|udal|diputaci|deputaci|aldundi|cabildo|consell|consejo insular/i;
const PAIS = { Spain: 'España' };
const sin = (l, quitar) => (l || []).filter((x) => !quitar.includes(x));
const mas = (l, v) => [...new Set([...(l || []), ...[].concat(v)])];

/** Niveles que se pueden añadir con cada juego de filtros. */
export function opcionesNivel({ conPlan, plan }) {
  if (!conPlan) return Object.values(BANDAS).filter((b) => b !== 'Otros');
  return plan?.palabrasEmpresa?.length ? ['Dirección', 'Socios y dueños'] : ['Dirección'];
}
export const opcionesSector = ({ conPlan }) => (conPlan ? Object.keys(SECTORES) : Object.values(TIPO_LABEL));

/**
 * Las etiquetas de cada campo: { cargo: [{ texto, quitar }], … }
 * `quitar(estado)` devuelve el estado sin ella. estado = { conPlan, plan, filtros }
 */
export function etiquetas(estado) {
  const r = { cargo: [], especialidad: [], comision: [], nivel: [], sector: [], zona: [], organizacion: [] };
  const { plan, filtros, conPlan } = estado;
  const pon = (campo, texto, cambio) => r[campo].push({ texto, quitar: (e) => (conPlan ? { ...e, plan: { ...e.plan, ...cambio(e.plan) } } : { ...e, filtros: { ...e.filtros, ...cambio(e.filtros) } }) });
  const lista = (campo, clave, o, texto = (v) => v) => (o[clave] || []).forEach((v) => pon(campo, texto(v), (x) => ({ [clave]: sin(x[clave], [v]) })));

  if (conPlan) {
    if (!plan) return r;
    for (const v of mas(plan.funciones, plan.cargos || [])) pon('cargo', v, (x) => ({ funciones: sin(x.funciones, [v]), cargos: sin(x.cargos, [v]) }));
    lista('especialidad', 'especialidad', plan);
    if (plan.directivos) pon('nivel', 'Dirección', () => ({ directivos: false }));
    if (plan.socios) pon('nivel', 'Socios y dueños', () => ({ socios: false }));
    for (const g of new Set((plan.sectores || []).map(grupoSector))) {
      const suyos = plan.sectores.filter((s) => grupoSector(s) === g);
      pon('sector', g, (x) => ({ sectores: sin(x.sectores, suyos) }));
    }
    lista('zona', 'zonas', plan);
    if (plan.pais && plan.pais !== 'Spain') pon('zona', PAIS[plan.pais] || plan.pais, () => ({ pais: 'Spain' }));
    for (const v of plan.empresas || []) pon('organizacion', v, (x) => ({ empresas: sin(x.empresas, [v]), local: sin(x.local, [v]) }));
    return r;
  }
  if (!filtros) return r;
  lista('cargo', 'cargos', filtros);
  lista('cargo', 'cargos_exactos', filtros);
  lista('especialidad', 'terminos', filtros);
  if (filtros.solo_titulares) pon('cargo', 'Solo titulares', () => ({ solo_titulares: false }));
  lista('comision', 'comisiones', filtros);
  lista('comision', 'cargos_comision', filtros, (v) => PAPELES[v] || v);
  lista('nivel', 'bandas', filtros, (v) => BANDAS[v] || v);
  lista('sector', 'tipos', filtros, (v) => TIPO_LABEL[v] || v);
  if (filtros.provincia) pon('zona', filtros.provincia, () => ({ provincia: null }));
  if (filtros.jurisdiccion) pon('zona', filtros.jurisdiccion === 'UE' ? 'Unión Europea' : 'España', () => ({ jurisdiccion: null }));
  lista('zona', 'paises', filtros);
  lista('organizacion', 'instituciones', filtros);
  lista('organizacion', 'unidades', filtros);
  lista('organizacion', 'grupos', filtros);
  return r;
}

const claveDe = (mapa, texto) => Object.keys(mapa).find((k) => mapa[k] === texto);

/** Añade un valor a un campo. Devuelve el mismo estado si no se puede. */
export function anadir(estado, campo, valor) {
  const v = String(valor || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (v.length < 2) return estado;
  if (estado.conPlan) {
    const p = estado.plan || {};
    const con = (c) => ({ ...estado, plan: { ...p, ...c } });
    if (campo === 'cargo') return con(p.cargos?.length && !p.funciones?.length ? { cargos: mas(p.cargos, v) } : { funciones: mas(p.funciones, v) });
    if (campo === 'especialidad') return con({ especialidad: mas(p.especialidad, v) });
    if (campo === 'nivel') return v === 'Dirección' ? con({ directivos: true }) : v === 'Socios y dueños' && p.palabrasEmpresa?.length ? con({ socios: true }) : estado;
    if (campo === 'sector') return con({ sectores: mas(p.sectores, SECTORES[v] || v) });
    if (campo === 'zona') return con({ zonas: mas(p.zonas, v) });
    if (campo === 'organizacion') return con({ empresas: mas(p.empresas, v), ...(ES_LOCAL.test(v) ? { local: mas(p.local, v) } : {}) });
    return estado;
  }
  const f = estado.filtros || {};
  const con = (c) => ({ ...estado, filtros: { ...f, ...c } });
  if (campo === 'cargo') return con({ cargos: mas(f.cargos, v) });
  if (campo === 'especialidad') return con({ terminos: mas(f.terminos, v) });
  if (campo === 'comision') return con(claveDe(PAPELES, v) ? { cargos_comision: mas(f.cargos_comision, claveDe(PAPELES, v)) } : { comisiones: mas(f.comisiones, v) });
  if (campo === 'nivel') return claveDe(BANDAS, v) ? con({ bandas: mas(f.bandas, claveDe(BANDAS, v)) }) : estado;
  if (campo === 'sector') return claveDe(TIPO_LABEL, v) ? con({ tipos: mas(f.tipos, claveDe(TIPO_LABEL, v)) }) : estado;
  if (campo === 'zona') return con({ provincia: v });
  if (campo === 'organizacion') return con({ instituciones: mas(f.instituciones, v) });
  return estado;
}

/** Deja un campo vacío. */
export const borrar = (estado, campo) => etiquetas(estado)[campo].reduce((e, x) => x.quitar(e), estado);

/** ¿Queda algo con lo que buscar? */
export function sePuedeBuscar({ conPlan, plan, filtros }) {
  if (!conPlan) return !!filtros && !filtrosVacios(filtros);
  return !!plan && (!!plan.persona || planDePantalla(plan).fuera);
}

/** El plan que llega del navegador, limpio y con las mismas reglas que el de la IA. */
export function planDePantalla(p = {}) {
  const o = p && typeof p === 'object' ? p : {};
  const plan = normalizarPlan({ ...o, fuera: true, palabras_empresa: o.palabrasEmpresa, empleados_min: o.empleadosMin, entidades_locales: o.local });
  // Con una administración local, normalizarPlan deja solo esa: aquí se
  // respetan también las empresas que se hayan añadido a mano.
  if (plan.local.length && !plan.persona) plan.empresas = normalizarPlan({ empresas: [...plan.local, ...(Array.isArray(o.empresas) ? o.empresas : [])] }).empresas;
  return plan;
}
