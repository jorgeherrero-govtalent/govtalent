// =====================================================================
// La legislatura del Congreso, en un solo sitio.
//
// Las cargas del Congreso (diputados, sus fichas, comisiones e
// iniciativas) leen de aquí la legislatura vigente. El portal la escribe
// de tres maneras: en cifra (15) en el buscador de diputados, en romano
// (XV) en las fichas y comisiones, y «Leg.15» en los datos abiertos.
//
// CORTES DISUELTAS (06-10-2026, elecciones el 29-11-2026). Mientras
// `disuelta` tenga fecha, las cargas no dan error porque el Congreso ya
// no publique 350 diputados ni comisiones: se quedan en pausa y conservan
// lo que había (los diputados de la XV y la Diputación Permanente).
//
// CUANDO SE CONSTITUYAN LAS NUEVAS CORTES: cambiar a
//   { numero: '16', romana: 'XVI', anterior: 'XV', disuelta: null }
// Requiere sql/149 aplicado. La primera carga de diputados hace el resto:
// da de baja a los de la XV que no repitan (los reelegidos conservan su
// ficha: se reconocen por el nombre), archiva los grupos de la XV y marca
// la XVI como vigente en la tabla legislatures.
//
// CLAVES. El Congreso numera los expedientes desde 1 en cada legislatura,
// y num_expediente es la clave de es_initiatives y es_activity (y lo que
// guardan seguimientos, alarmas y proyectos). Los de la XV se quedan como
// están (121/000001/0000); desde la XVI llevan la legislatura delante
// (XVI:121/000001/0000). Al enseñarlos, numeroOficial().
// =====================================================================

export const LEGISLATURA = {
  numero: '15',
  romana: 'XV',
  // La legislatura anterior, para dar de baja a quien no repita.
  anterior: 'XIV',
  // Fecha de disolución de las Cortes (null en una legislatura en curso).
  disuelta: '2026-10-06',
};

// Sesión constitutiva de las nuevas Cortes. Solo se usa en el aviso de las
// páginas del Congreso mientras se sigue enseñando la legislatura anterior.
export const CONSTITUCION_CORTES = { fecha: '2026-12-23', romana: 'XVI' };

// PAUSA DEL CONGRESO. Con una fecha, los syncs que usan sus buscadores
// (actividad, diputados y comisiones) no lo llaman y quedan como
// pausados, sin error. Se usó del 30-11 al 15-12-2026, mientras
// congreso.es respondía 403; se levantó al pasar a identificarnos como
// GovTalentBot (lib/congresoWeb.js). A mano, ?forzar=1 salta la pausa.
export const CONGRESO_BLOQUEADO = null;

export const AVISO_BLOQUEO = CONGRESO_BLOQUEADO
  ? `Pausado: congreso.es bloquea las peticiones automáticas desde el ${CONGRESO_BLOQUEADO.split('-').reverse().join('/')}. Se conserva lo cargado.`
  : null;

export function congresoEnPausa(request) {
  if (!CONGRESO_BLOQUEADO) return false;
  try {
    return new URL(request.url).searchParams.get('forzar') !== '1';
  } catch {
    return true;
  }
}

export const CODIGO_DATOS_ABIERTOS = `Leg.${LEGISLATURA.numero}`;

// La primera que se cargó: sus claves no llevan prefijo. No cambiar.
const SIN_PREFIJO = 'XV';

/** Número oficial → clave con la que se guarda. */
export function claveExpediente(numero, romana = LEGISLATURA.romana) {
  return romana === SIN_PREFIJO ? numero : `${romana}:${numero}`;
}

/** Clave guardada → el número tal como lo publica el Congreso. */
export function numeroOficial(clave) {
  return String(clave ?? '').replace(/^[IVXLC]+:/, '');
}

/** Clave guardada → su legislatura, en romano. Igual que legislatura_de() en SQL. */
export function legislaturaDeClave(clave) {
  return (String(clave ?? '').match(/^([IVXLC]+):/) || [])[1] || SIN_PREFIJO;
}

/** «Leg.16» o «XVI» → 16, para saber cuál de dos es posterior. */
export function numeroLegislatura(codigo) {
  const c = String(codigo || '').trim();
  const cifra = c.match(/(\d+)$/);
  if (cifra) return Number(cifra[1]);
  const V = { I: 1, V: 5, X: 10, L: 50, C: 100 };
  return [...c].reduce((t, l, i) => t + (V[l] < (V[c[i + 1]] || 0) ? -V[l] : V[l] || 0), 0);
}

/** Los grupos de la legislatura vigente: los nombres se repiten de una a otra. */
export async function gruposVigentes(supabase, columnas = 'id, name, short_name') {
  const id = await idLegislaturaVigente(supabase);
  if (!id) return [];
  const { data, error } = await supabase.from('parliamentary_groups').select(columnas).eq('legislature_id', id);
  if (error) throw new Error(`No se pudieron leer los grupos: ${error.message}`);
  return data || [];
}

/** Id en la base de la legislatura vigente; null si aún no se han cargado sus diputados. */
export async function idLegislaturaVigente(supabase) {
  const { data, error } = await supabase.from('legislatures').select('id').eq('code', LEGISLATURA.romana).limit(1).maybeSingle();
  if (error) throw new Error(`No se pudo leer la legislatura: ${error.message}`);
  return data?.id || null;
}

export const AVISO_DISOLUCION = LEGISLATURA.disuelta
  ? `Cortes disueltas el ${LEGISLATURA.disuelta.split('-').reverse().join('/')}: el Congreso ya no publica la legislatura completa. Se conserva lo cargado hasta la constitución de las nuevas Cortes.`
  : null;
