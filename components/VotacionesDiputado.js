'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { colorSigla, esMixto, nombreSigla } from '@/lib/grupos';
import Paginacion, { usePaginacion } from '@/components/Paginacion';
import { NOMBRE_VOTO, fechaVoto } from '@/components/VotacionesCongreso';

/**
 * Cómo vota un diputado: con qué grupos coincide y su historial, con el
 * voto de su grupo al lado. Maquetas A y C del 17-12-2026 (sql/150).
 *
 * UNA VOTACIÓN POR LEY O DECRETO, no todas: una sola ley puede tener más
 * de cien de enmiendas y taparían lo demás. Las de trámite no cuentan;
 * sin eso, «No vota» salía inflado.
 */

const CARD = { background: '#fff', border: '.5px solid #e0dfd8', borderRadius: 12, padding: 18 };
const LABEL = { fontSize: 10.5, fontWeight: 700, color: '#999', textTransform: 'uppercase', letterSpacing: '.3px', marginBottom: 12 };
const GRIS = '#6b6a64';
const TH = { textAlign: 'left', padding: '0 8px 9px', fontSize: 11, fontWeight: 500, color: GRIS, borderBottom: '.5px solid #e0dfd8', whiteSpace: 'nowrap' };
const TD = { padding: '10px 8px', fontSize: 12.5, borderBottom: '.5px solid #f0f0eb', verticalAlign: 'middle' };

const TIPO = { conjunto: 'Votación final', convalidacion: 'Convalidación', toma: 'Toma en consideración', totalidad: 'Enmienda a la totalidad', enmienda: 'Enmiendas', senado: 'Enmiendas del Senado' };

// «Votación de conjunto del texto del Proyecto de Ley…» → «Proyecto de Ley…»
function titulo(asunto) {
  const t = String(asunto || '').replace(/^Votaci[oó]n (?:final )?(?:de conjunto|del (?:nuevo )?dictamen|de la enmienda a la totalidad[^,]*? (?=al |a la ))(?:\s+del texto)?\s*(?:del|de la|al|a la)?\s+/i, '').replace(/\.$/, '');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export default function VotacionesDiputado({ deputyId }) {
  const [filas, setFilas] = useState(null);
  const [coincide, setCoincide] = useState([]);
  const [filtro, setFiltro] = useState('todas');

  useEffect(() => {
    if (!deputyId) return undefined;
    let cancelado = false;
    const supabase = createClient();
    (async () => {
      const [{ data: v, error }, { data: c }] = await Promise.all([
        supabase
          .from('deputy_votes')
          .select('vote_id, fecha, numero, tipo, asunto, si, no, grupo, voto, distinto, voto_grupo, slug, ficha')
          .eq('deputy_id', deputyId)
          .order('fecha', { ascending: false })
          .order('numero', { ascending: false })
          .limit(1000),
        supabase.from('deputy_vote_matches').select('grupo, comparadas, coinciden').eq('deputy_id', deputyId),
      ]);
      if (cancelado) return;
      setFilas(error ? [] : v || []);
      setCoincide((c || []).filter((x) => x.comparadas > 0).sort((a, b) => b.coinciden / b.comparadas - a.coinciden / a.comparadas));
    })();
    return () => {
      cancelado = true;
    };
  }, [deputyId]);

  const distintas = useMemo(() => (filas || []).filter((f) => f.distinto), [filas]);
  const ausencias = useMemo(() => (filas || []).filter((f) => f.voto === 'X'), [filas]);
  const visibles = filtro === 'distinto' ? distintas : filtro === 'novota' ? ausencias : filas || [];
  const pag = usePaginacion(visibles.length, [filtro, deputyId]);

  if (filas === null) return <div className="spinner"></div>;
  if (filas.length === 0) {
    return (
      <div className="card">
        <div className="empty-state">
          <i className="ti ti-checkbox"></i>
          Aún no constan votaciones de leyes o decretos de este diputado en el Pleno.
        </div>
      </div>
    );
  }

  const mixto = esMixto(filas[0].grupo);
  const filtros = [
    ['todas', 'Todas', filas.length],
    // En el Mixto no hay posición de grupo con la que comparar.
    ...(mixto && distintas.length === 0 ? [] : [['distinto', 'Distinto a su grupo', distintas.length]]),
    ['novota', 'No vota', ausencias.length],
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {coincide.length > 0 && (
        <div style={CARD}>
          <div style={LABEL}>Con qué grupos coincide</div>
          {coincide.map((c) => {
            const pct = Math.round((c.coinciden / c.comparadas) * 100);
            return (
              <div key={c.grupo} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '6px 0', fontSize: 12.5 }}>
                <span style={{ width: 132, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 9, height: 9, borderRadius: 2, background: colorSigla(c.grupo), flexShrink: 0 }}></span>
                  {nombreSigla(c.grupo)}
                </span>
                <div aria-hidden="true" style={{ flex: 1, height: 8, borderRadius: 4, background: '#f0efe9', overflow: 'hidden' }}>
                  <div style={{ width: `${pct}%`, height: 8, background: '#1a1a18' }}></div>
                </div>
                <span style={{ width: 46, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{pct} %</span>
              </div>
            );
          })}
          <div style={{ fontSize: 11.5, color: GRIS, lineHeight: 1.6, marginTop: 8 }}>
            Veces que votó lo mismo que la mayoría de cada grupo en leyes y decretos. El Mixto no aparece porque sus diputados no votan en bloque.
          </div>
        </div>
      )}

      <div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          {filtros.map(([id, t, n]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFiltro(id)}
              aria-pressed={filtro === id}
              style={{
                fontSize: 12.5,
                padding: '7px 13px',
                borderRadius: 8,
                cursor: 'pointer',
                border: `1px solid ${filtro === id ? '#1a1a18' : '#d9d7cf'}`,
                background: filtro === id ? '#1a1a18' : '#fff',
                color: filtro === id ? '#fff' : '#1a1a18',
              }}
            >
              {t} ({n})
            </button>
          ))}
        </div>

        <div style={CARD}>
          {visibles.length === 0 ? (
            <div style={{ fontSize: 12.5, color: GRIS }}>
              {filtro === 'distinto' ? 'Siempre ha votado lo mismo que la mayoría de su grupo.' : 'No consta ninguna ausencia.'}
            </div>
          ) : (
            <>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', minWidth: 600, borderCollapse: 'separate', borderSpacing: 0 }}>
                  <thead>
                    <tr>
                      <th scope="col" style={{ ...TH, width: '13%' }}>Fecha</th>
                      <th scope="col" style={{ ...TH, width: '47%' }}>Ley o decreto</th>
                      <th scope="col" style={{ ...TH, width: '13%' }}>Su voto</th>
                      <th scope="col" style={{ ...TH, width: '13%' }}>Su grupo</th>
                      <th scope="col" style={{ ...TH, width: '14%' }}>Sí y No en total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibles.slice(pag.desde, pag.hasta).map((f) => (
                      <tr key={f.vote_id}>
                        <td style={{ ...TD, color: GRIS, fontSize: 12, whiteSpace: 'nowrap' }}>{fechaVoto(f.fecha)}</td>
                        <td style={{ ...TD, lineHeight: 1.45 }}>
                          {f.slug ? (
                            <Link href={f.ficha === 'ley' ? `/congreso/${f.slug}` : `/congreso/actividad/${f.slug}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                              {titulo(f.asunto)}
                            </Link>
                          ) : (
                            titulo(f.asunto)
                          )}
                          {TIPO[f.tipo] && <span style={{ display: 'block', fontSize: 11, color: GRIS, marginTop: 2 }}>{TIPO[f.tipo]}</span>}
                        </td>
                        <td style={{ ...TD, fontWeight: f.distinto ? 600 : 400 }}>{NOMBRE_VOTO[f.voto]}</td>
                        <td style={TD}>{esMixto(f.grupo) || !f.voto_grupo ? 'Dividido' : NOMBRE_VOTO[f.voto_grupo]}</td>
                        <td style={{ ...TD, fontVariantNumeric: 'tabular-nums' }}>
                          {f.si} a {f.no}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Paginacion pag={pag} />
            </>
          )}
        </div>
        <div style={{ fontSize: 11.5, color: GRIS, lineHeight: 1.6, marginTop: 10 }}>
          Una votación por ley o decreto: la final o, si no la hay, la última de fondo. No se cuentan las de trámite.
        </div>
      </div>
    </div>
  );
}
