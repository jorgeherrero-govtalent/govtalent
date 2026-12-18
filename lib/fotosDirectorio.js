// =====================================================================
// Las fotos del directorio, por el id de la persona en directorio_pro.
// Solo servidor. La usa /api/directorio/fotos (Base de datos, fichas y
// «Buscar personas»).
//
// Hasta el 18-12-2026 solo salían las guardadas con la extensión
// (directorio_fotos, 9). Las oficiales ya estaban, pero en la tabla de cada
// institución: diputados, eurodiputados, parlamentos autonómicos, Gobierno
// y gobiernos autonómicos. Aquí se juntan. Sin foto en origen: Senado y
// Cortes de Castilla-La Mancha.
// =====================================================================

import { GOBIERNOS, PARLAMENTO_DE, buscadorDeFotos, norm, esConsejero, esVicepresidente, esPresidente } from '@/lib/ccaa/gobiernos';
import { emparejarFotos } from '@/lib/ccaa/fotosGobierno';

const PAGINA = 1000;
async function todas(consulta) {
  const filas = [];
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await consulta().range(desde, desde + PAGINA - 1);
    if (error) throw new Error(error.message);
    filas.push(...(data || []));
    if (!data || data.length < PAGINA) return filas;
  }
}

const buena = (u) => (/^https:\/\//.test(u || '') ? u : null);
// El mismo nombre aunque los apellidos vayan delante: «Robles Fernández, Margarita».
const clave = (n) => norm(n).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').sort().join(' ');
const claveCcaa = (n) => norm(n).replace(/\b(i|y)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

const porId = (filas, prefijo, foto) => filas.map((f) => [`${prefijo}:${f.id}`, buena(foto(f))]).filter(([, u]) => u);

async function congreso(admin) {
  return porId(await todas(() => admin.from('deputies').select('id, photo_url').eq('active', true).order('id')), 'es-legislativo', (d) => d.photo_url);
}

async function eurodiputados(admin) {
  return porId(await todas(() => admin.from('eu_meps').select('id, photo_url, foto_storage_url').eq('active', true).order('id')), 'ue-legislativo', (m) => m.foto_storage_url || m.photo_url);
}

async function gobierno(admin) {
  const [miembros, filas] = await Promise.all([
    todas(() => admin.from('government_members').select('id, full_name, photo_url, foto_storage_url').eq('active', true).order('id')),
    todas(() => admin.from('directorio_pro_mat').select('id, nombre').eq('tipo_institucion', 'ejecutivo').eq('jurisdiccion', 'España').or('cargo.ilike.%ministr%,cargo.ilike.%president%').order('id')),
  ]);
  const fotos = new Map(miembros.map((m) => [clave(m.full_name), buena(m.foto_storage_url || m.photo_url)]));
  return filas.map((f) => [f.id, fotos.get(clave(f.nombre))]).filter(([, u]) => u);
}

async function comisarios(admin) {
  const [miembros, filas] = await Promise.all([
    todas(() => admin.from('ec_commissioners').select('id, full_name, photo_url').eq('active', true).order('id')),
    todas(() => admin.from('directorio_pro_mat').select('id, nombre').eq('categoria_unidad', 'comisario').order('id')),
  ]);
  const fotos = new Map(miembros.map((m) => [clave(m.full_name), buena(m.photo_url)]));
  return filas.map((f) => [f.id, fotos.get(clave(f.nombre))]).filter(([, u]) => u);
}

/** Diputados autonómicos y, con las mismas fotos y las de cada gobierno, presidentes y consejeros. */
async function autonomicos(admin) {
  const [diputados, cargos, imagenes] = await Promise.all([
    todas(() => admin.from('ccaa_diputados').select('id, parlamento, nombre, foto_url, foto_storage_url').eq('activo', true).order('id')),
    todas(() => admin.from('directorio_pro_mat').select('id, nombre, cargo, institucion, provincia, categoria_unidad').eq('tipo_institucion', 'autonómico').or('cargo.ilike.%consej%,cargo.ilike.%consell%,cargo.ilike.%president%,cargo.ilike.%lehendakari%').order('id')),
    todas(() => admin.from('ccaa_gobierno_fotos').select('gobierno, foto_url, alt, antes, despues, orden').order('gobierno').order('orden')),
  ]);
  const salida = porId(diputados, 'ccaa-legislativo', (d) => d.foto_storage_url || d.foto_url);
  for (const g of GOBIERNOS) {
    const miembros = cargos.filter(
      (c) =>
        (String(c.id).startsWith('fuente:') ? !!g.fuentes && c.institucion === g.fuentes : c.categoria_unidad === 'ccaa' && c.provincia === g.ccaa) &&
        (esPresidente(c.cargo) || esVicepresidente(c.cargo) || esConsejero(c.cargo))
    );
    if (!miembros.length) continue;
    const gente = [...new Map(miembros.map((m) => [claveCcaa(m.nombre), { clave: claveCcaa(m.nombre), nombre: m.nombre }])).values()];
    const oficiales = emparejarFotos(gente, imagenes.filter((i) => i.gobierno === g.slug).map((i) => ({ ...i, alt: i.alt || '', antes: i.antes || '', despues: i.despues || '' })));
    const delParlamento = PARLAMENTO_DE[g.slug] ? buscadorDeFotos(diputados.filter((d) => d.parlamento === PARLAMENTO_DE[g.slug])) : () => null;
    for (const m of miembros) {
      const u = buena(oficiales.get(claveCcaa(m.nombre)) || delParlamento(m.nombre));
      if (u) salida.push([m.id, u]);
    }
  }
  return salida;
}

async function guardadas(admin) {
  return (await todas(() => admin.from('directorio_fotos').select('persona_id, url').order('persona_id'))).map((f) => [f.persona_id, f.url]);
}

let memoria = null; // { fotos, cuando }
const CADUCA_MS = 10 * 60 * 1000;

/** { <id de directorio_pro>: <url> }. Si falla una fuente, salen las demás. */
export async function fotosDelDirectorio(admin) {
  const propias = await guardadas(admin).catch((e) => {
    console.error('[fotos] guardadas:', e.message);
    return [];
  });
  if (!memoria || Date.now() - memoria.cuando > CADUCA_MS) {
    let completa = true;
    const partes = await Promise.all(
      [congreso, eurodiputados, gobierno, comisarios, autonomicos].map((f) =>
        f(admin).catch((e) => {
          console.error(`[fotos] ${f.name}:`, e.message);
          completa = false;
          return [];
        })
      )
    );
    const fotos = Object.fromEntries(partes.flat());
    if (!completa) return { ...fotos, ...Object.fromEntries(propias) };
    memoria = { fotos, cuando: Date.now() };
  }
  // Las guardadas con la extensión mandan: alguien las eligió.
  return { ...memoria.fotos, ...Object.fromEntries(propias) };
}
