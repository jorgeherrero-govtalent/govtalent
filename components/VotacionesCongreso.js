'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { colorSigla, nombreSigla } from '@/lib/grupos';
import { legislaturaDeClave } from '@/lib/legislatura';

/**
 * Las votaciones del Pleno dentro de la ficha de una ley, un decreto o
 * una PNL (sql/150). Maqueta B del 17-12-2026: cada votación va en su
 * paso del recorrido, no en una pestaña aparte.
 *
 * Una ley puede tener más de cien, casi todas de enmiendas. Se enseñan
 * enteras solo las que deciden (dictamen, conjunto, totalidad, toma en
 * consideración y convalidación); las enmiendas y lo que vuelve del
 * Senado se resumen. Las de trámite no se enseñan.
 */

export const COLOR_VOTO = { S: '#6d5aef', N: '#1a1a18', A: '#c9c7bd' };
export const NOMBRE_VOTO = { S: 'Sí', N: 'No', A: 'Abstención', X: 'No vota' };

const GRIS = '#6b6a64';
const DECISIVAS = ['conjunto', 'convalidacion', 'toma', 'totalidad', 'otra'];
const LIGERAS = 'id, fecha, numero, tipo, si, no, abstenciones, no_votan, prospera, es_final, seccion, asunto, subgrupo, detalle';

/** Carga las votaciones de un expediente. null mientras carga. */
export function useVotaciones(numExpediente) {
  const [estado, setEstado] = useState({ votos: null, cargaCompleta: false });

  useEffect(() => {
    if (!numExpediente) return undefined;
    let cancelado = false;
    const supabase = createClient();
    (async () => {
      const [{ data: todas, error }, { data: porGrupo }, { data: primera }] = await Promise.all([
        supabase.from('es_votes').select(LIGERAS).eq('num_expediente', numExpediente).order('fecha').order('numero'),
        // El recuento por grupo pesa: solo el de las que se abren.
        supabase.from('es_votes').select('id, grupos, sueltos').eq('num_expediente', numExpediente).in('tipo', DECISIVAS),
        supabase.from('es_votes').select('fecha').eq('legislature_code', 'XV').order('fecha').limit(1).maybeSingle(),
      ]);
      if (cancelado) return;
      if (error) {
        setEstado({ votos: [], cargaCompleta: false });
        return;
      }
      const g = new Map((porGrupo || []).map((v) => [v.id, v]));
      setEstado({
        votos: (todas || []).map((v) => ({ ...v, ...(g.get(v.id) || {}) })),
        // La XV se carga de lo último a lo primero: hasta que no están sus
        // primeras votaciones no se puede afirmar que una ley no se votó.
        cargaCompleta: legislaturaDeClave(numExpediente) !== 'XV' || (primera?.fecha || '9999') < '2023-10-01',
      });
    })();
    return () => {
      cancelado = true;
    };
  }, [numExpediente]);

  return estado;
}

/** Las votaciones de fondo, agrupadas por día: [{ fecha, votos }]. */
export function porDias(votos) {
  const dias = new Map();
  for (const v of votos || []) {
    if (v.tipo === 'tramite') continue;
    if (!dias.has(v.fecha)) dias.set(v.fecha, []);
    dias.get(v.fecha).push(v);
  }
  return [...dias].map(([fecha, lista]) => ({ fecha, votos: lista }));
}

const FASE_DE = {
  toma: /toma en consideraci/i,
  totalidad: /totalidad/i,
  senado: /senado/i,
  conjunto: /aprobaci/i,
  enmienda: /aprobaci/i,
};

/**
 * Reparte los días con votación entre las etapas del recorrido. El
 * Congreso cierra la etapa el día que se vota, así que primero se busca
 * la que acaba ese día. Lo que no encaja en ninguna va como etapa propia.
 */
export function repartirEnEtapas(etapas, dias) {
  const filas = etapas.map((e) => ({ etapa: e, dias: [] }));
  const sueltos = [];
  for (const d of dias) {
    const tipos = [...new Set(d.votos.map((v) => v.tipo))];
    const deFase = (f) => tipos.some((t) => FASE_DE[t]?.test(f.etapa.fase || ''));
    const acaba = filas.filter((f) => f.etapa.fecha_fin === d.fecha);
    const abarca = filas.filter((f) => f.etapa.fecha_inicio && f.etapa.fecha_inicio <= d.fecha && (!f.etapa.fecha_fin || f.etapa.fecha_fin >= d.fecha));
    const destino = acaba.find(deFase) || abarca.find(deFase) || acaba.find((f) => /^pleno/i.test(f.etapa.organo || ''));
    if (destino) destino.dias.push(d);
    else sueltos.push(d);
  }
  for (const d of sueltos) {
    const nueva = { etapa: { ord: `v-${d.fecha}`, organo: 'Pleno', fase: 'Votación', fecha_inicio: d.fecha, fecha_fin: null, es_actual: false, dias: 0 }, dias: [d] };
    const i = filas.findIndex((f) => f.etapa.fecha_inicio && f.etapa.fecha_inicio > d.fecha);
    if (i < 0) filas.push(nueva);
    else filas.splice(i, 0, nueva);
  }
  return filas;
}

function resultado(v) {
  if (v.si === v.no) return 'Empate';
  if (v.prospera === null || v.prospera === undefined) return null;
  if (v.tipo === 'convalidacion') return v.prospera ? 'Convalidado' : 'Derogado';
  // Una ley orgánica puede tener más síes que noes y no salir.
  if (!v.prospera && v.si > v.no) return 'Sin mayoría absoluta';
  const raiz = v.prospera ? 'Aprobad' : 'Rechazad';
  return `${raiz}${/^Votación del dictamen|^Resto del dictamen/.test(queSeVoto(v)) ? 'o' : 'a'}`;
}

/** «Votación del dictamen del Proyecto de Ley…» → «Votación del dictamen». */
function queSeVoto(v) {
  const propio = v.subgrupo || '';
  if (v.tipo === 'conjunto') {
    const t = [v.detalle, propio, v.asunto].filter(Boolean).join(' ');
    if (/resto del dictamen/i.test(v.detalle || '')) return 'Resto del dictamen';
    if (/lo relativo/i.test(v.detalle || '')) return v.detalle;
    if (/de conjunto/i.test(t)) return 'Votación de conjunto';
    if (/dictamen/i.test(t)) return 'Votación del dictamen';
    return 'Votación final';
  }
  if (v.tipo === 'toma') return 'Toma en consideración';
  if (v.tipo === 'convalidacion') return 'Convalidación del decreto';
  if (v.tipo === 'totalidad') return (v.detalle || propio || v.asunto || 'Enmienda a la totalidad').replace(/Grupo Parlamentario /g, 'Grupo ').replace(/ en el Congreso/g, '').replace(/\.$/, '');
  return (v.detalle || propio || 'Votación').replace(/\.$/, '');
}

const BOTON = {
  background: '#fff',
  color: '#1a1a18',
  border: '1px solid #d9d7cf',
  padding: '5px 11px',
  borderRadius: 8,
  fontSize: 12,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  flexShrink: 0,
};

export function BarraVoto({ s, n, a, alto = 8 }) {
  const partes = [['S', s], ['N', n], ['A', a]].filter(([, x]) => x > 0);
  return (
    <div aria-hidden="true" style={{ display: 'flex', gap: 2, height: alto, borderRadius: 4, overflow: 'hidden', background: '#f0efe9' }}>
      {partes.map(([k, x]) => (
        <div key={k} style={{ flex: `${x} 1 0`, background: COLOR_VOTO[k] }}></div>
      ))}
    </div>
  );
}

export function LeyendaVoto() {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 11.5, color: GRIS }}>
      {['S', 'N', 'A'].map((k) => (
        <span key={k} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 9, height: 9, borderRadius: 2, background: COLOR_VOTO[k] }}></span>
          {NOMBRE_VOTO[k]}
        </span>
      ))}
    </div>
  );
}

// "Micó Micó, Àgueda" -> "Àgueda Micó Micó"
function alDerecho(nombre) {
  const [ap, nom] = String(nombre || '').split(',').map((x) => x.trim());
  return nom ? `${nom} ${ap}` : nombre;
}

/** Cómo votó un grupo, en una palabra o con el reparto si no fue unánime. */
function posicion(g) {
  const partes = [['S', g.s], ['N', g.n], ['A', g.a]].filter(([, x]) => x > 0);
  if (partes.length === 0) return 'No vota';
  if (partes.length === 1) return NOMBRE_VOTO[partes[0][0]];
  return partes.map(([k, x]) => `${x} ${k === 'A' ? 'abst.' : NOMBRE_VOTO[k].toLowerCase()}`).join(', ');
}

function PorGrupo({ grupos, sueltos }) {
  const filas = Object.entries(grupos || {}).sort((a, b) => {
    const t = (g) => g.s + g.n + g.a + g.x;
    return t(b[1]) - t(a[1]) || a[0].localeCompare(b[0]);
  });
  // Quién se aparta de su grupo: distinto o sin votar. Los de un grupo
  // dividido van con su voto, que si no es imposible saber quién fue.
  const porVoto = (sueltos || []).reduce((o, x) => {
    (o[x.v] ??= []).push(x);
    return o;
  }, {});
  return (
    <div style={{ marginTop: 14, paddingTop: 14, borderTop: '.5px solid #f0f0eb' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 290px), 1fr))', gap: '10px 28px' }}>
        {filas.map(([sigla, g]) => (
          <div key={sigla} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12 }}>
            <span style={{ width: 122, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 9, height: 9, borderRadius: 2, background: colorSigla(sigla), flexShrink: 0 }}></span>
              {nombreSigla(sigla)}
            </span>
            <div style={{ flex: 1, minWidth: 40 }}>
              <BarraVoto s={g.s} n={g.n} a={g.a} />
            </div>
            <span style={{ minWidth: 74, textAlign: 'right', color: '#555' }}>{posicion(g)}</span>
          </div>
        ))}
      </div>
      {(sueltos || []).length > 0 && (
        <div style={{ fontSize: 12, color: '#555', lineHeight: 1.6, marginTop: 14 }}>
          <div style={{ fontWeight: 600, color: '#1a1a18' }}>Votos distintos al de su grupo, grupos divididos y ausencias</div>
          {['S', 'N', 'A', 'X'].filter((k) => porVoto[k]).map((k) => (
            <div key={k}>
              {NOMBRE_VOTO[k]}: {porVoto[k].map((x) => `${alDerecho(x.n)} (${nombreSigla(x.g).replace(/ \(.*/, '')})`).join(', ')}.
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Decisiva({ v, abierta, pie }) {
  const [ver, setVer] = useState(!!abierta);
  const r = resultado(v);
  return (
    <div style={{ border: '.5px solid #e0dfd8', borderRadius: 10, padding: 14, marginTop: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ fontSize: 12.5, lineHeight: 1.45, minWidth: 0 }}>
          {r && <b style={{ fontWeight: 600, marginRight: 6 }}>{r}</b>}
          <span style={{ color: '#555' }}>{queSeVoto(v)}</span>
        </div>
        {v.grupos && (
          <button type="button" onClick={() => setVer(!ver)} aria-expanded={ver} style={BOTON}>
            {ver ? 'Ocultar' : 'Ver por grupo'}
          </button>
        )}
      </div>
      <div style={{ margin: '11px 0 7px' }}>
        <BarraVoto s={v.si} n={v.no} a={v.abstenciones || 0} alto={10} />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px', fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
        <span>Sí {v.si}</span>
        <span>No {v.no}</span>
        {v.abstenciones !== null && <span>Abstención {v.abstenciones}</span>}
        {v.no_votan !== null && <span style={{ color: GRIS }}>No votan {v.no_votan}</span>}
      </div>
      {!v.grupos && (
        <div style={{ fontSize: 11.5, color: GRIS, marginTop: 8 }}>El Congreso solo publica el total de esta votación.</div>
      )}
      {pie && <div style={{ fontSize: 12, color: '#555', marginTop: 10, lineHeight: 1.5 }}>{pie}</div>}
      {ver && v.grupos && <PorGrupo grupos={v.grupos} sueltos={v.sueltos} />}
    </div>
  );
}

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

function fraseEnmiendas(votos) {
  if (votos.length === 0) return null;
  const si = votos.filter((v) => v.prospera).length;
  return `${votos.length === 1 ? 'Hubo 1 votación' : `Hubo ${votos.length} votaciones`} de enmiendas: ${si === 0 ? 'ninguna salió adelante' : plural(si, 'salió adelante', 'salieron adelante')}.`;
}

function Senado({ votos }) {
  const [ver, setVer] = useState(false);
  const conRegla = votos.filter((v) => v.prospera !== null);
  const si = conRegla.filter((v) => v.prospera).length;
  const ajustadas = [...votos].sort((a, b) => Math.abs(a.si - a.no) - Math.abs(b.si - b.no) || a.numero - b.numero).slice(0, 5);
  const corto = (v) => (v.detalle || v.subgrupo || v.asunto || 'Votación').replace(/\.$/, '');
  const pocas = votos.length <= 3;
  const lista = pocas ? votos : ajustadas;
  return (
    <div style={{ border: '.5px solid #e0dfd8', borderRadius: 10, padding: 14, marginTop: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ fontSize: 12.5, fontWeight: 600 }}>
          {conRegla.length > 0 ? `${si} de ${plural(conRegla.length, 'votación aprobada', 'votaciones aprobadas')}` : plural(votos.length, 'votación', 'votaciones')}
        </div>
        {!pocas && (
          <button type="button" onClick={() => setVer(!ver)} aria-expanded={ver} style={BOTON}>
            {ver ? 'Ocultar' : 'Ver las más ajustadas'}
          </button>
        )}
      </div>
      {(ver || pocas) && (
        <div style={{ marginTop: 12, borderTop: '.5px solid #f0f0eb' }}>
          {lista.map((v) => (
            <div key={v.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 14, padding: '9px 0', borderBottom: '.5px solid #f0f0eb', fontSize: 12, lineHeight: 1.45 }}>
              <span style={{ minWidth: 0 }}>{corto(v).length > 160 ? `${corto(v).slice(0, 160).trim()}…` : corto(v)}</span>
              <span style={{ flexShrink: 0, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                {v.si} a {v.no}
                <span style={{ display: 'block', fontSize: 11, color: GRIS }}>{v.si === v.no ? 'Empate' : v.prospera === null ? '' : v.prospera ? 'Aprobada' : 'Rechazada'}</span>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Todo lo votado un día sobre un expediente. */
export function VotacionesDelDia({ votos }) {
  const decisivas = votos.filter((v) => DECISIVAS.includes(v.tipo));
  const enmiendas = votos.filter((v) => v.tipo === 'enmienda');
  const senado = votos.filter((v) => v.tipo === 'senado');
  const frase = fraseEnmiendas(enmiendas);
  return (
    <>
      {senado.length > 0 && <Senado votos={senado} />}
      {decisivas.map((v, i) => (
        <Decisiva key={v.id} v={v} abierta={v.es_final} pie={i === 0 ? frase : null} />
      ))}
      {decisivas.length === 0 && frase && <div style={{ fontSize: 12, color: '#555', marginTop: 8 }}>{frase}</div>}
    </>
  );
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export function fechaVoto(iso) {
  const [a, m, d] = String(iso || '').slice(0, 10).split('-').map(Number);
  return a ? `${d} ${MESES[m - 1]} ${a}` : '';
}

/** Tarjeta suelta, para las fichas sin recorrido (decretos y PNL). */
export function TarjetaVotaciones({ numExpediente, estilo }) {
  const { votos } = useVotaciones(numExpediente);
  const dias = useMemo(() => porDias(votos), [votos]);
  if (dias.length === 0) return null;
  return (
    <div style={estilo}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ fontSize: 10.5, fontWeight: 700, color: '#999', textTransform: 'uppercase', letterSpacing: '.3px' }}>
          Votación en el Pleno
        </div>
        <LeyendaVoto />
      </div>
      {dias.map((d) => (
        <div key={d.fecha} style={{ marginTop: 12 }}>
          <div style={{ fontSize: 12, color: GRIS }}>{fechaVoto(d.fecha)}</div>
          <VotacionesDelDia votos={d.votos} />
        </div>
      ))}
    </div>
  );
}
