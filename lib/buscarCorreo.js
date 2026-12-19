import { saldoCreditos, consumirCreditos } from '@/lib/creditos';
import { CREDITOS_CORREO, CREDITOS_CORREO_FUERA } from '@/lib/costesCreditos';
import { enriquecerPersona, buscarCorreoPublicado } from '@/lib/enriquecer';
import { enriquecidoPublico } from '@/lib/enriquecidoPublico';
import { correoPorServidor, dominioDe } from '@/lib/correoPorServidor';
import { probableParaDominio, correosProbables, puedeVerProbables } from '@/lib/correosProbables';
import { limpiar } from '@/lib/patronesCorreo';
import { reveladosDe, revelar } from '@/lib/revelados';
import { buscarDentro } from '@/lib/dentroDelDirectorio';
import { estaDetenida } from '@/lib/detener';


// «Buscar correo»: la búsqueda del correo de una persona, con su caché y
// su cobro. Solo servidor. La usan la ruta /api/contactos/enriquecer y el
// MCP (buscar_correo), para que las reglas y las tarifas sean las mismas.
//
//   body: { id }                                   (id de directorio_pro)
//   body: { persona: { nombre, institucion } }     (alguien que no está en el directorio)
//   body: { persona, soloDentro: true }            (solo mira si ya está en el directorio; gratis)
//   body: { persona, forzar: true }                (el usuario ha dicho que no es ninguna de las de dentro)
//   body.operacion: identificador para poder detenerla (lib/detener.js)
//
// Devuelve { status, cuerpo }: lo que la ruta contesta tal cual.
//
// 0. Antes de buscar fuera, se mira dentro (17-11-2026): si el nombre y la
//    organización escritos coinciden con alguien del directorio, se
//    devuelven esas personas en `dentro`, sin caché, sin IA y sin cobrar.
//
// Una persona por llamada (la búsqueda tarda 20–40 s); «Enriquecer todos»
// las lanza desde el navegador de pocas en pocas.
//
// 1. Caché compartida (sql/76): si alguien ya la enriqueció hace poco, se
//    devuelve gratis.
// 2. Si no, hacen falta los créditos disponibles: 1 si está en el
//    directorio, 6 si no (CREDITOS_CORREO_FUERA, 02-11-2026).
// 3. Primero se deduce con el patrón de su dominio y se comprueba en su
//    servidor de correo (lib/correoPorServidor.js); si no se confirma,
//    Claude busca en fuentes oficiales (lib/enriquecer.js).
// 4. Se guarda en la caché y, solo si ha encontrado un correo, se
//    descuentan esos créditos.

const VIGENCIA_ENCONTRADO_DIAS = 180;
const VIGENCIA_NO_ENCONTRADO_DIAS = 30;

function vigente(fila) {
  const dias = (Date.now() - new Date(fila.created_at).getTime()) / 86400000;
  return dias < (fila.estado === 'encontrado' ? VIGENCIA_ENCONTRADO_DIAS : VIGENCIA_NO_ENCONTRADO_DIAS);
}

// Sin enlace a la fuente ni notas (09-10-2026): ver lib/enriquecidoPublico.js.
const publico = (f) =>
  enriquecidoPublico({
    estado: f.estado,
    email: f.email,
    telefono: f.telefono,
    tipo: f.tipo,
    verificado: f.verificado,
    created_at: f.created_at,
  });

// Lo que devuelve el servidor de correo, como resultado. Si es un correo
// deducido en un dominio que acepta cualquier dirección (s.probable), se
// busca esa dirección exacta en fuentes públicas: si aparece, verificado;
// si no, probable. Las dos cosas cobran 1 crédito (decisión de Jorge).
async function desdeServidor(s, persona, costePrevio = 0) {
  const costeServidor = costePrevio + s.probados.length * 0.002;
  if (!s.probable) {
    return {
      estado: 'encontrado',
      email: s.email,
      tipo: 'personal',
      fuente_url: null,
      verificado: true,
      notas: `Comprobado en el servidor de correo de ${s.dominio}`,
      coste_usd: Number(costeServidor.toFixed(5)),
    };
  }
  const pub = await buscarCorreoPublicado(s.email, persona).catch((e) => {
    console.error('[contactos/enriquecer] publicado:', e.message);
    return null;
  });
  return {
    estado: 'encontrado',
    email: s.email,
    tipo: 'personal',
    fuente_url: pub?.fuente_url || null,
    verificado: pub?.publicado === true,
    notas:
      pub?.publicado === true
        ? `Publicado en una fuente pública; sigue el patrón de ${s.dominio}`
        : `Probable: sigue el patrón de ${s.dominio} (${s.patron}, ${s.muestras} correos reales); su servidor acepta cualquier dirección y no permite comprobarlo`,
    coste_usd: Number((costeServidor + (pub?.coste_usd || 0)).toFixed(5)),
  };
}

/** Quien llama ya ha comprobado la sesión y que tiene el Directorio. */
export async function buscarCorreo(admin, userId, body = {}) {
  // Alguien fuera del directorio: su id sale del nombre y la organización,
  // para que la caché sirva a quien busque a la misma persona.
  let libre = null;
  if (body.persona && typeof body.persona === 'object') {
    const nombre = String(body.persona.nombre || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    const institucion = String(body.persona.institucion || '').replace(/\s+/g, ' ').trim().slice(0, 160);
    if (nombre.split(' ').length < 2 || !institucion) {
      return { status: 400, cuerpo: { error: 'Indica nombre, apellido y organización' } };
    }
    const clave = (t) => limpiar(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    libre = { id: `libre:${clave(nombre)}|${clave(institucion)}`.slice(0, 120), nombre, institucion, cargo: null };
  }
  const parada = () => estaDetenida(admin, userId, body.operacion);
  const DETENIDA = { status: 200, cuerpo: { detenida: true, cobrado: false } };
  const id = libre ? libre.id : String(body.id || '').slice(0, 120);
  const coste = libre ? CREDITOS_CORREO_FUERA : CREDITOS_CORREO;
  if (!id) return { status: 400, cuerpo: { error: 'Falta la persona' } };

  // 0. Antes de buscar fuera, mirar dentro. Va delante de la caché: lo que
  // se dedujo en su día para alguien que sí estaba no se vuelve a servir.
  if (libre && body.forzar !== true) {
    const dentro = await buscarDentro(admin, libre.nombre, libre.institucion).catch((e) => {
      console.error('[contactos/enriquecer] dentro:', e.message);
      return [];
    });
    if (dentro.length || body.soloDentro === true) {
      // Con una sola persona y correo publicado, la respuesta lleva también
      // la forma de siempre (resultado y persona_id), para quien no lee
      // `dentro` (la extensión ya instalada).
      const unica = dentro.length === 1 && dentro[0].email ? dentro[0] : null;
      return { status: 200, cuerpo: {
        dentro,
        resultado: unica
          ? { estado: 'encontrado', email: unica.email, telefono: null, tipo: 'personal', verificado: true, calidad: 'verificado' }
          : null,
        persona_id: unica ? unica.id : null,
        cobrado: false,
        cache: false,
        saldo: await saldoCreditos(admin, userId),
      } };
    }
  }
  if (body.soloDentro === true) return { status: 200, cuerpo: { dentro: [], cobrado: false } };

  // 1. Caché compartida.
  const { data: cache } = await admin.from('contactos_enriquecidos').select('*').eq('persona_id', id).maybeSingle();
  // Con correo nominativo: sale al momento. Gratis si su equipo ya lo pagó;
  // si no, sus créditos (sql/88: cada equipo paga la primera vez que lo ve).
  // Con un correo genérico (comunicacion@, prensa@…) o sin correo: no se
  // repite la IA, pero sí se busca el nominativo en el servidor de correo,
  // que es barato. Si no aparece, se devuelve lo que había.
  const enVigor = cache && vigente(cache);
  const cacheNominativo = enVigor && cache.email && cache.tipo === 'personal';
  const cacheGenerico = enVigor && cache.email && cache.tipo !== 'personal';
  const cacheSinCorreo = enVigor && !cache.email;

  async function devolverCache() {
    const pagado = (await reveladosDe(admin, userId, [id])).has(id);
    let cobrado = false;
    if (!pagado) {
      if (await parada()) return DETENIDA;
      const saldo0 = await saldoCreditos(admin, userId);
      if (!(saldo0.disponibles >= coste)) {
        return { status: 402, cuerpo: { error: 'No te quedan créditos este mes', sinCreditos: true, saldo: saldo0 } };
      }
      const c = await consumirCreditos(admin, userId, coste, `Enriquecer: ${cache.nombre || id}`, `enr:${id}:${userId}:${Date.now()}`);
      if (c?.ok !== true) {
        return { status: 402, cuerpo: { error: 'No te quedan créditos este mes', sinCreditos: true, saldo: await saldoCreditos(admin, userId) } };
      }
      cobrado = true;
      await revelar(admin, userId, id);
    }
    return { status: 200, cuerpo: { resultado: publico(cache), cobrado, cache: true, persona_id: id, saldo: await saldoCreditos(admin, userId) } };
  }

  if (cacheNominativo) return devolverCache();

  // 2. Saldo.
  const saldo = await saldoCreditos(admin, userId);
  if (!(saldo.disponibles >= coste)) {
    return { status: 402, cuerpo: { error: 'No te quedan créditos este mes', sinCreditos: true, saldo } };
  }

  // La persona, tal como está en el directorio (o como la ha escrito el usuario).
  let persona = libre;
  if (!persona) {
    const { data: filas, error: errFila } = await admin.rpc('contactos_por_ids', { p_ids: [id] });
    persona = Array.isArray(filas) ? filas[0] : null;
    if (errFila || !persona) return { status: 404, cuerpo: { error: 'Persona no encontrada' } };
  }

  // 3. Búsqueda: servidor de correo y, si no, IA.
  let r;
  try {
    const pistas = cache?.email ? [String(cache.email).toLowerCase().split('@')[1]] : [];
    const s = await correoPorServidor(admin, persona, { pistas }).catch((e) => {
      console.error('[contactos/enriquecer] servidor:', e.message);
      return null;
    });
    // Antes de la búsqueda con IA, que es lo que tarda y lo que cuesta.
    if (await parada()) return DETENIDA;
    r = s
      ? { ...(await desdeServidor(s, persona)), telefono: cache?.telefono || null }
      : cacheSinCorreo || cacheGenerico
        ? null
        : await enriquecerPersona(persona);
  } catch (e) {
    console.error('[contactos/enriquecer]', id, e.message);
    return { status: 502, cuerpo: { error: 'No se pudo completar la búsqueda. No se ha descontado ningún crédito.' } };
  }

  // La IA solo ha encontrado un correo genérico: con su dominio, se busca
  // aún el nominativo en el servidor (comunicacion@correos.com → correos.com).
  if (r && r.email && r.tipo !== 'personal') {
    const dom = String(r.email).toLowerCase().split('@')[1];
    const s2 = await correoPorServidor(admin, persona, { pistas: [dom] }).catch(() => null);
    if (s2) r = { ...r, ...(await desdeServidor(s2, persona, r.coste_usd || 0)) };
  }

  // Fuera del directorio, siempre un correo (decisión de Jorge, 13-10-2026):
  // si no hay uno nominativo, el deducido del patrón del dominio de su
  // organización. El correo genérico encontrado queda como respaldo.
  const ident = r?.identificacion || null;
  let probable = null;
  let respaldo = null;
  if (libre && !(r?.email && r.tipo === 'personal')) {
    const generico = r?.email || (cacheGenerico ? cache.email : null);
    respaldo = generico ? { email: generico, tipo: r?.email ? r.tipo : cache.tipo } : null;
    const dom =
      (generico && String(generico).toLowerCase().split('@')[1]) ||
      ident?.dominio ||
      (await dominioDe(admin, libre.institucion).catch(() => null)) ||
      (await dominioManual(admin, libre.institucion));
    probable = dom ? await probableParaDominio(admin, libre.nombre, dom).catch(() => null) : null;
    if (probable) {
      r = {
        ...(r || {}),
        estado: 'encontrado',
        email: probable.email,
        tipo: 'personal',
        verificado: false,
        telefono: r?.telefono || cache?.telefono || null,
        fuente_url: r?.fuente_url || null,
        notas: `Deducido del patrón de ${probable.dominio}`,
        coste_usd: r?.coste_usd || 0,
      };
    }
  }

  // Dentro del directorio, tampoco se queda nadie sin correo (11-11-2026):
  // si no hay uno nominativo publicado, se devuelve el probable de su
  // organismo, el mismo que enseñan las fichas. No cuesta créditos: lo que
  // se cobra es verificarlo.
  let probableDir = null;
  if (!libre && !(r?.email && r.tipo === 'personal') && puedeVerProbables()) {
    probableDir = (await correosProbables(admin, [persona]).catch(() => ({})))[id] || null;
  }

  if (!r) {
    if (cacheGenerico) return devolverCache();
    return { status: 200, cuerpo: { resultado: publico(cache), cobrado: false, cache: true, persona_id: id, probable: probableDir, saldo: await saldoCreditos(admin, userId) } };
  }

  // Detenida mientras buscaba: ni se guarda ni se cobra.
  if (await parada()) return DETENIDA;

  // 4. Caché y cobro.
  const { identificacion: _ident, ...rGuardar } = r;
  const fila = {
    persona_id: id,
    nombre: persona.nombre || null,
    institucion: persona.institucion || null,
    ...rGuardar,
    creado_por: userId,
    created_at: new Date().toISOString(),
  };
  const { data: guardada, error: errGuardar } = await admin
    .from('contactos_enriquecidos')
    .upsert(fila, { onConflict: 'persona_id' })
    .select('*')
    .single();
  if (errGuardar) console.error('[contactos/enriquecer] guardar:', errGuardar.message);

  // Solo se cobra si hay correo: un teléfono suelto (casi siempre la
  // centralita) se enseña, pero no cuesta un crédito.
  let cobrado = false;
  if (r.estado === 'encontrado' && r.email) {
    const c = await consumirCreditos(admin, userId, coste, `Enriquecer: ${persona.nombre || id}`, `enr:${id}:${userId}:${Date.now()}`);
    cobrado = c?.ok === true;
    if (cobrado) await revelar(admin, userId, id);
  }

  // Alta en el directorio de quien no estaba, si la IA ha confirmado su
  // cargo en una fuente oficial. Su correo deducido no se guarda como
  // publicado: el directorio lo vuelve a deducir (y se puede verificar).
  let personaId = id;
  let alta = false;
  if (libre && ident?.cargo && ident?.organizacion) {
    const dirId = await darDeAlta(admin, libre, ident, respaldo, probable?.dominio || ident.dominio).catch((e) => {
      console.error('[contactos/enriquecer] alta:', e.message);
      return null;
    });
    if (dirId) {
      personaId = dirId;
      alta = true;
      await admin.from('contactos_enriquecidos').upsert({ ...fila, persona_id: dirId, institucion: ident.organizacion }, { onConflict: 'persona_id' });
      if (cobrado) await revelar(admin, userId, dirId);
    }
  }

  return { status: 200, cuerpo: {
    resultado: publico(guardada || fila),
    cobrado,
    cache: false,
    persona_id: personaId,
    alta,
    cargo: alta ? ident.cargo : null,
    institucion: alta ? ident.organizacion : null,
    probable: probable ? { ...probable } : probableDir,
    respaldo: respaldo ? { email: respaldo.email, tipo: respaldo.tipo } : null,
    saldo: await saldoCreditos(admin, userId),
  } };
}

// Dominio puesto a mano (sql/96) para una organización escrita por el usuario.
async function dominioManual(admin, institucion) {
  const t = String(institucion || '').trim();
  if (t.length < 3) return null;
  const { data } = await admin.from('email_dominios_manual').select('dominio').ilike('institucion', `%${t.replace(/[%_]/g, '')}%`).limit(1);
  return data?.[0]?.dominio || null;
}

function tipoInstitucion(ident) {
  if (ident.ambito === 'UE') return 'órganos UE';
  if (ident.ambito === 'internacional') return 'internacional';
  const o = String(ident.organizacion || '').toLowerCase();
  if (/generalitat|xunta|junta de|gobierno de (?!españa)|govern|consejer|conselleria|comunidad de|comunitat|principado|cabildo|parlament|cortes de|asamblea de|diputación foral|eusko/.test(o)) return 'autonómico';
  if (/ayuntamiento|ajuntament|concello|diputación|udala|consell comarcal/.test(o)) return 'local';
  if (/ministerio|secretaría de estado|agencia estatal|gobierno de españa/.test(o)) return 'ejecutivo';
  return 'institucional';
}

/** Alta en fuentes_personas (sql/78). Devuelve el id de directorio_pro. */
async function darDeAlta(admin, libre, ident, respaldo, dominio) {
  const hoy = new Date().toISOString().slice(0, 10);
  const { data, error } = await admin
    .from('fuentes_personas')
    .upsert(
      {
        fuente: 'Búsqueda en fuentes oficiales',
        fuente_fecha: hoy,
        fuente_clave: libre.id,
        jurisdiccion: ident.ambito === 'UE' ? 'UE' : 'España',
        tipo_institucion: tipoInstitucion(ident),
        institucion: ident.organizacion,
        nombre: libre.nombre,
        cargo: ident.cargo,
        email_unidad: respaldo?.email || null,
        extra: { alta: 'busqueda', fecha: hoy },
      },
      { onConflict: 'fuente_clave' }
    )
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  // Para que el directorio deduzca el mismo dominio: si la organización no
  // tiene dominio conocido, se apunta el que ha confirmado la búsqueda.
  if (dominio) {
    const { data: ya } = await admin.from('email_dominios_institucion').select('institucion').eq('institucion', ident.organizacion).maybeSingle();
    if (!ya) {
      await admin.from('email_dominios_manual').upsert({ institucion: ident.organizacion, dominio }, { onConflict: 'institucion', ignoreDuplicates: true });
    }
  }
  return `fuente:${data.id}`;
}
