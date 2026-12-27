// =====================================================================
// ESTADO DE LOS SYNCS
// lib/estadoSyncs.js
//
// Responde a una sola pregunta: ¿qué corrió y qué no?
//
// Estaba dentro de la pantalla del backoffice. Se saca aquí porque ahora
// hay dos consumidores —la pantalla y el correo de aviso— y el día en que
// digan cosas distintas, la pantalla parecerá tranquila mientras el correo
// grita, o al revés. Un solo cálculo, dos formas de enseñarlo.
//
// EL CENSO SALE DE vercel.json, NO DE LA BASE. Esa es la decisión que
// sostiene todo esto. Si la lista de rutas se sacara de lo que hay escrito
// en `sync_log`, una ruta que lleva un mes sin ejecutarse simplemente no
// aparecería — que es exactamente cómo las comparecencias del Congreso
// estuvieron treinta y dos días sin cargarse sin que nadie lo viera.
// Partiendo del censo de crones, una ruta que no ha corrido sigue ocupando
// su fila y la fila grita.
// =====================================================================

import vercel from '@/vercel.json';
import { leerFallos } from '@/lib/fallosParciales';

// Cuántas filas se traen DE CADA RUTA. Antes era una sola consulta con las
// últimas 2.500 de todas, pero la API de Supabase devuelve 1.000 como
// máximo: con unas 300 ejecuciones al día eso son tres días, y los crones
// semanales salían como «no ha corrido nunca» de jueves a domingo.
// 300 cubren un día entero de la ruta más frecuente (144 al día) y varias
// semanas de las que comparten ruta con parámetros distintos.
const FILAS_POR_RUTA = 300;

// Margen sobre la cadencia antes de dar una ruta por caída. Un cron
// diario que lleva 26 horas sin correr se ha saltado una noche; menos
// margen daría falsos positivos por la propia hora de ejecución.
const MARGEN_DIARIO_MS = 26 * 3600 * 1000;
const MARGEN_SEMANAL_MS = 8 * 86400 * 1000;
// Los que solo corren de lunes a viernes: tres días cubren el fin de
// semana (del viernes por la noche al lunes por la mañana) sin dar una
// falsa alarma el lunes.
const MARGEN_LABORABLE_MS = 3 * 86400 * 1000;

// Una fila que abrió y nunca cerró es una invocación muerta por tiempo.
// Se le da margen para que no cuente como muerta la que está corriendo
// justo ahora.
const MARGEN_EN_CURSO_MS = 10 * 60 * 1000;
// Y se deja de señalar a los tres días si después ha corrido bien.
const VENTANA_COLGADAS_MS = 3 * 86400 * 1000;

// Lo que se le dice a quien lo lea, en palabras y no en códigos.
export const EXPLICACION = {
  nunca: 'no ha corrido nunca',
  colgada: 'se quedó a medias: abrió y no cerró',
  atrasada: 'lleva demasiado tiempo sin correr',
  error: 'terminó con error',
  cortado: 'terminó dejando trabajo pendiente',
  parcial: 'corre, pero una o más fuentes fallan siempre',
  al_dia: 'al día',
};

/**
 * La hora a la que le toca, y cada cuánto.
 *
 * Vercel programa en UTC. Se guarda la hora tal cual para ordenar y se
 * deja que la pantalla la enseñe en hora local, que es como la mira
 * quien la abre.
 */
export function leerCron(expresion) {
  const [min, hora, , , diaSemana] = String(expresion || '').split(' ');
  // «1-5»: de lunes a viernes. No es semanal aunque no sea «*».
  const laborable = diaSemana === '1-5';
  const semanal = !laborable && diaSemana !== undefined && diaSemana !== '*';
  // «*/15» en los minutos: varias veces por hora.
  const cada = /^\*\/(\d+)$/.exec(min || '');
  const etiqueta = laborable
    ? `${cada ? `cada ${cada[1]} min, ` : ''}laborables`
    : semanal
      ? 'semanal'
      : null;
  return {
    minuto: parseInt(min, 10) || 0,
    hora: parseInt(hora, 10) || 0,
    cadencia: laborable ? 'laborable' : semanal ? 'semanal' : 'diaria',
    etiqueta,
    margen: laborable ? MARGEN_LABORABLE_MS : semanal ? MARGEN_SEMANAL_MS : MARGEN_DIARIO_MS,
  };
}

// Cuántas ejecuciones seguidas tiene que fallar una fuente para avisar.
const MIN_FALLOS_SEGUIDOS = 3;

/**
 * Las fuentes que fallan en TODAS las ejecuciones recientes: las de las
 * últimas 24 horas o, si son menos de tres, las tres últimas.
 */
export function fuentesCaidas(reales, ahora) {
  const cerradas = reales.filter((r) => r.estado !== 'empezado');
  const del24h = cerradas.filter((r) => ahora - new Date(r.ejecutado_at).getTime() < 24 * 3600 * 1000).length;
  const ventana = cerradas.slice(0, Math.max(MIN_FALLOS_SEGUIDOS, del24h));
  if (ventana.length < MIN_FALLOS_SEGUIDOS) return {};
  const [ultima, ...resto] = ventana.map((r) => leerFallos(r.detalle));
  return Object.fromEntries(Object.entries(ultima).filter(([fuente]) => resto.every((f) => f[fuente])));
}

/**
 * El estado de todas las rutas del censo.
 *
 * `admin` es un cliente de Supabase de servicio: `sync_log` no necesita
 * política de lectura para el navegador, igual que el resto del backoffice.
 *
 * Devuelve { rutas, resumen, generado } o { error }.
 */
export async function estadoDeSyncs(admin, ahora = Date.now()) {
  const bases = [...new Set((vercel.crons || []).map((c) => c.path.split('?')[0]))];
  const respuestas = await Promise.all(
    bases.map((ruta) =>
      admin
        .from('sync_log')
        .select('id, ruta, estado, n_leidos, n_escritos, duracion_ms, ejecutado_at, detalle')
        .eq('ruta', ruta)
        .order('ejecutado_at', { ascending: false })
        .limit(FILAS_POR_RUTA)
    )
  );
  const fallida = respuestas.find((r) => r.error);
  if (fallida) return { error: fallida.error.message };

  const registros = respuestas.flatMap((r) => r.data || []);

  // Un cron con parámetros («…/composicion-autonomica?p=cataluna») se
  // registra con la ruta sin ellos y los parámetros al principio del
  // detalle («?p=cataluna {…}»). Comparando solo la ruta, esos crones
  // salían siempre como «nunca» y el que no lleva parámetros (Madrid) se
  // daba por bueno con las filas de los demás.
  const conParametros = new Set((vercel.crons || []).filter((c) => c.path.includes('?')).map((c) => c.path.split('?')[0]));
  const deEsteCron = (r, base, query) => {
    if (r.ruta !== base) return false;
    const d = String(r.detalle || '');
    if (query) return d === `?${query}` || d.startsWith(`?${query} `);
    return !(conParametros.has(base) && d.startsWith('?'));
  };

  const rutas = (vercel.crons || []).map((c) => {
    const cron = leerCron(c.schedule);
    const [base, query] = c.path.split('?');
    const suyas = registros.filter((r) => deEsteCron(r, base, query));

    // La última REAL, que no es lo mismo que la última. Una prueba en
    // seco lanzada a mano esta tarde no significa que el cron corriera.
    const reales = suyas.filter((r) => r.estado !== 'prueba' && r.estado !== 'omitido');
    const ultima = reales[0] || null;
    const ultimaCualquiera = suyas[0] || null;

    const desde = ultima ? ahora - new Date(ultima.ejecutado_at).getTime() : null;

    // Las invocaciones de una misma tanda: sirve para ver de un vistazo
    // si una cadena hizo un eslabón o quince.
    const ultimas24h = reales.filter((r) => ahora - new Date(r.ejecutado_at).getTime() < 24 * 3600 * 1000);

    const colgada = reales.some((r) => {
      if (r.estado !== 'empezado') return false;
      const hace = ahora - new Date(r.ejecutado_at).getTime();
      return hace > MARGEN_EN_CURSO_MS && (r === ultima || hace < VENTANA_COLGADAS_MS);
    });

    const caidas = fuentesCaidas(reales, ahora);

    // El veredicto. Por orden: lo que nunca corrió, lo que se murió a
    // medias, lo que lleva demasiado sin correr, lo que terminó
    // dejando trabajo pendiente y lo que pierde siempre alguna fuente.
    let veredicto = 'al_dia';
    if (!ultima) veredicto = 'nunca';
    else if (colgada) veredicto = 'colgada';
    else if (desde > cron.margen) veredicto = 'atrasada';
    else if (ultima.estado === 'error') veredicto = 'error';
    else if (ultima.estado === 'cortado') veredicto = 'cortado';
    else if (Object.keys(caidas).length) veredicto = 'parcial';

    return {
      ruta: c.path,
      programada: c.schedule,
      hora_utc: cron.hora,
      minuto_utc: cron.minuto,
      cadencia: cron.cadencia,
      etiqueta: cron.etiqueta,
      veredicto,
      ultima_ejecucion: ultima?.ejecutado_at || null,
      ultimo_estado: ultima?.estado || null,
      duracion_ms: ultima?.duracion_ms ?? null,
      n_leidos: ultima?.n_leidos ?? null,
      n_escritos: ultima?.n_escritos ?? null,
      detalle: ultima?.detalle || null,
      fuentes_caidas: caidas,
      invocaciones_24h: ultimas24h.length,
      // Se muestra aparte para que quede claro que hubo una prueba
      // manual pero que no cuenta como ejecución.
      hubo_prueba: !!(ultimaCualquiera && ultimaCualquiera.estado === 'prueba'),
    };
  });

  // Por hora programada: así la tabla se lee como se lee la noche.
  rutas.sort((a, b) => a.hora_utc - b.hora_utc || a.minuto_utc - b.minuto_utc);

  const alDia = rutas.filter((r) => r.veredicto === 'al_dia').length;

  return {
    rutas,
    resumen: {
      total: rutas.length,
      al_dia: alDia,
      con_problema: rutas.length - alDia,
      // Si no hay ni una fila, lo más probable es que el registro no
      // esté desplegado todavía. Merece decirlo en vez de pintar
      // dieciocho "nunca" que asustan sin motivo.
      sin_registro: registros.length === 0,
    },
    generado: new Date(ahora).toISOString(),
  };
}
