'use client';

import CampoBusqueda from '@/components/CampoBusqueda';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import MultiSelectFilter from '@/components/MultiSelectFilter';
import UpgradeModal from '@/components/UpgradeModal';
import usePlanPro from '@/lib/usePlanPro';
import TablaPersonas from '@/components/TablaPersonas';
import useDirectorio from '@/lib/useDirectorio';
import { PestanasParlamento, CabeceraParlamento, Photo, GroupTag, Vacio } from '@/components/ParlamentoAutonomico';
import { PARLAMENTOS_UI, base, seg, miembro, useComposicion, limpiarComision, etiquetaCargo, normalizar, esComision } from '@/lib/ccaa/composicionUI';
import { regionSenado } from '@/lib/ccaa/senadoRegion';

/**
 * Diputados de un parlamento autonómico. Copia del directorio de
 * diputados del Congreso: misma rejilla, mismos filtros (Grupo libre,
 * Comisión con plan) y misma paginación. Sin filtro de circunscripción:
 * la Asamblea de Madrid tiene una sola.
 *
 * El Senado usa esta misma pantalla (lib/ccaa/parlamentosUI.js): en vez
 * de Comisiones, que el Senado no publica, la columna y el filtro son la
 * procedencia (electo por su circunscripción o designado por su
 * parlamento autonómico).
 */


function Committees({ list }) {
  if (!list || list.length === 0) return <span style={{ fontSize: 11.5, color: '#ccc' }}>—</span>;
  const shown = list.slice(0, 2);
  const rest = list.length - shown.length;
  return (
    <div style={{ fontSize: 11.5, lineHeight: 1.5 }}>
      {shown.map((c, i) => (
        <div key={i} style={{ color: c.label ? '#555' : '#999' }}>
          {c.nombre}
          {c.label ? <span style={{ color: '#aaa' }}>, {c.label}</span> : ''}
        </div>
      ))}
      {rest > 0 && <div style={{ color: '#aaa' }}>+{rest} más</div>}
    </div>
  );
}

/** «Electo por Bizkaia» o «Designada por el Parlamento de Andalucía» (Senado). */
function Procedencia({ d }) {
  const x = d.datos || {};
  if (!x.procedencia) return <span style={{ fontSize: 11.5, color: '#ccc' }}>—</span>;
  const designado = x.procedencia === 'Designado';
  const texto = designado
    ? `${d.sexo === 'M' ? 'Designada' : 'Designado'}${x.designado_por ? ` por ${x.designado_por_texto || x.designado_por}` : ''}`
    : `${d.sexo === 'M' ? 'Electa' : 'Electo'}${d.circunscripcion ? ` por ${d.circunscripcion}` : ''}`;
  return <span style={{ fontSize: 11.5, color: '#555', lineHeight: 1.5 }}>{texto}</span>;
}

export default function DiputadosAutonomicosPage() {
  const { p } = useParams();
  const cfg = PARLAMENTOS_UI[p];
  const m = miembro(p);
  const camara = !!cfg?.camara;
  const esPro = usePlanPro();
  const conDirectorio = useDirectorio();
  const [upsell, setUpsell] = useState(false);
  const { datos, error } = useComposicion(p);
  // Senado: la comunidad de todos, sean electos por una provincia o designados.
  const lugar = useMemo(() => (camara ? (d) => regionSenado(d.circunscripcion) : (d) => d.circunscripcion), [camara]);

  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState(new Set());
  const [constituencyFilter, setConstituencyFilter] = useState(new Set());
  const [comisionFilter, setComisionFilter] = useState(new Set());
  const [procedenciaFilter, setProcedenciaFilter] = useState(new Set());

  // Comisiones de cada diputado, sin los órganos de gobierno (tienen
  // pestaña propia) y con el cargo de más peso primero.
  const comisionesPorDiputado = useMemo(() => {
    if (!datos) return {};
    const out = {};
    for (const [id, l] of Object.entries(datos.porDiputado)) {
      const vistos = new Map();
      for (const c of l) {
        const com = datos.comisionPorId[c.comision_id];
        if (!esComision(com)) continue;
        const nombre = limpiarComision(com.nombre);
        if (!vistos.has(nombre)) vistos.set(nombre, { nombre, label: etiquetaCargo(c.cargo_norm) });
      }
      out[id] = [...vistos.values()];
    }
    return out;
  }, [datos]);

  // Circunscripción solo donde hay más de una (Cataluña: cuatro; Madrid: una).
  const constituencyOptions = useMemo(() => {
    const u = [...new Set((datos?.diputados || []).map(lugar).filter(Boolean))];
    return u.length > 1 ? u.sort((a, b) => a.localeCompare(b)).map((c) => ({ value: c, label: c })) : [];
  }, [datos, lugar]);

  const groupOptions = useMemo(() => (datos?.grupos || []).map((g) => ({ value: g.id, label: g.sigla || g.nombre })), [datos]);

  const comisionOptions = useMemo(() => {
    const cuenta = new Map();
    for (const l of Object.values(comisionesPorDiputado)) for (const c of l) cuenta.set(c.nombre, (cuenta.get(c.nombre) || 0) + 1);
    return [...cuenta.entries()].sort((a, b) => b[1] - a[1]).map(([n, k]) => ({ value: n, label: `${n} (${k})` }));
  }, [comisionesPorDiputado]);

  const filtered = useMemo(() => {
    if (!datos) return [];
    let list = datos.diputados;
    if (search) {
      const q = normalizar(search);
      list = list.filter((d) => {
        const g = datos.grupoPorId[d.grupo_id];
        return normalizar(d.nombre).includes(q) || normalizar(g?.nombre).includes(q) || normalizar(g?.sigla).includes(q);
      });
    }
    if (groupFilter.size > 0) list = list.filter((d) => groupFilter.has(d.grupo_id));
    if (constituencyFilter.size > 0) list = list.filter((d) => constituencyFilter.has(lugar(d)));
    if (comisionFilter.size > 0) list = list.filter((d) => (comisionesPorDiputado[d.id] || []).some((c) => comisionFilter.has(c.nombre)));
    if (procedenciaFilter.size > 0) list = list.filter((d) => procedenciaFilter.has(d.datos?.procedencia));
    return list;
  }, [datos, search, groupFilter, constituencyFilter, comisionFilter, procedenciaFilter, comisionesPorDiputado, lugar]);

  const activeCount = groupFilter.size + constituencyFilter.size + comisionFilter.size + procedenciaFilter.size;

  function clearFilters() {
    setSearch('');
    setGroupFilter(new Set());
    setConstituencyFilter(new Set());
    setComisionFilter(new Set());
    setProcedenciaFilter(new Set());
  }

  const filas = useMemo(
    () =>
      filtered.map((d) => ({
        id: `ccaa-legislativo:${d.id}`,
        nombre: d.nombre,
        foto: d.foto_url,
        href: `${base(p)}/${seg(p)}/${d.slug}`,
        sub: lugar(d) || cfg?.ccaa,
        cargo: <GroupTag grupo={datos.grupoPorId[d.grupo_id]} />,
        casa: camara ? <Procedencia d={d} /> : <Committees list={comisionesPorDiputado[d.id]} />,
      })),
    [filtered, datos, comisionesPorDiputado, camara, cfg, p, lugar]
  );

  if (!cfg) return <div className="sec"><Vacio texto="No tenemos este parlamento." /></div>;

  return (
    <div className="sec" style={{ maxWidth: 1080 }}>
      <CabeceraParlamento p={p} titulo={m.plural} datos={datos} />
      <PestanasParlamento p={p} />

      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        <CampoBusqueda estilo={{ flex: '1 1 180px' }} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por nombre..." aria-label={`Buscar ${m.min} por nombre`} />
        {groupOptions.length > 0 && <MultiSelectFilter label="Grupo" values={groupOptions} selected={groupFilter} onApply={setGroupFilter} />}
        {constituencyOptions.length > 0 && (
          <MultiSelectFilter label={cfg.filtroLugar || 'Circunscripción'} values={constituencyOptions} selected={constituencyFilter} onApply={setConstituencyFilter} />
        )}
        {camara ? (
          <MultiSelectFilter
            label="Procedencia"
            values={[
              { value: 'Electo', label: 'Electos' },
              { value: 'Designado', label: 'Designados por su comunidad' },
            ]}
            selected={procedenciaFilter}
            onApply={setProcedenciaFilter}
          />
        ) : (
          <MultiSelectFilter
            label="Comisión"
            values={comisionOptions}
            selected={comisionFilter}
            onApply={setComisionFilter}
            bloqueado={esPro === false}
            onBloqueado={() => setUpsell(true)}
          />
        )}
      </div>

      {activeCount > 0 && (
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
          {[...groupFilter].map((v) => (
            <span key={`g${v}`} style={{ fontSize: 11, background: '#f0efe9', color: '#666', padding: '3px 10px', borderRadius: 14 }}>
              {datos?.grupoPorId[v]?.sigla || v}
            </span>
          ))}
          {[...constituencyFilter].map((v) => (
            <span key={`c${v}`} style={{ fontSize: 11, background: '#f0efe9', color: '#666', padding: '3px 10px', borderRadius: 14 }}>
              {v}
            </span>
          ))}
          {[...procedenciaFilter].map((v) => (
            <span key={`p${v}`} style={{ fontSize: 11, background: '#f0efe9', color: '#666', padding: '3px 10px', borderRadius: 14 }}>
              {v === 'Electo' ? 'Electos' : 'Designados'}
            </span>
          ))}
          {[...comisionFilter].map((v) => (
            <span key={`k${v}`} style={{ fontSize: 11, background: '#f0efe9', color: '#666', padding: '3px 10px', borderRadius: 14 }}>
              {v}
            </span>
          ))}
          <span onClick={clearFilters} style={{ fontSize: 11, color: '#999', textDecoration: 'underline', cursor: 'pointer' }}>
            Limpiar filtros
          </span>
        </div>
      )}

      {error ? (
        <Vacio icono="ti-alert-circle" texto="No se ha podido cargar la composición. Inténtalo de nuevo en un momento." />
      ) : !datos ? (
        <div className="spinner"></div>
      ) : datos.diputados.length === 0 ? (
        <Vacio icono="ti-user-off" texto={`Aún no hemos cargado los ${m.minPlural} ${cfg.deNombre}.`} />
      ) : filtered.length === 0 ? (
        <Vacio icono="ti-user-off" texto={`No hay ${m.minPlural} con estos filtros.`}>
          <div style={{ marginTop: 10 }}>
            <button className="btn-o" onClick={clearFilters}>
              Limpiar filtros
            </button>
          </div>
        </Vacio>
      ) : (
        <TablaPersonas filas={filas} titulos={{ persona: m.N, cargo: 'Grupo', casa: camara ? 'Procedencia' : 'Comisiones' }} acceso={conDirectorio} reinicio={[search, groupFilter, constituencyFilter, comisionFilter, procedenciaFilter]} />
      )}

      {upsell && (
        <UpgradeModal
          title="Filtrar por comisión"
          message="Quédate con los diputados de las comisiones que deciden sobre lo tuyo. Disponible con suscripción."
          onClose={() => setUpsell(false)}
        />
      )}
    </div>
  );
}
