'use client';

import CampoBusqueda from '@/components/CampoBusqueda';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import MultiSelectFilter from '@/components/MultiSelectFilter';
import UpgradeModal from '@/components/UpgradeModal';
import usePlanPro from '@/lib/usePlanPro';
import TablaPersonas from '@/components/TablaPersonas';
import useDirectorio from '@/lib/useDirectorio';
import PestanasCongreso from '@/components/PestanasCongreso';
import { DISUELTA, useDiputacionPermanente, EstadoDiputado } from '@/components/EstadoLegislatura';
import { LEGISLATURA } from '@/lib/legislatura';

// Color por grupo. Con 9 grupos la sigla sola no basta para reconocerlos
// de un vistazo; el cuadrito de color sí. Mismo criterio que en el
// Parlamento Europeo.
const GROUP_COLORS = {
  PP: '#378ADD',
  PSOE: '#E24B4A',
  VOX: '#639922',
  SUMAR: '#D4537E',
  ERC: '#BA7517',
  Junts: '#1D9E75',
  'EH Bildu': '#D85A30',
  PNV: '#7F77DD',
  Mixto: '#888780',
};

// El nombre oficial del grupo ("Grupo Parlamentario Popular en el
// Congreso") no cabe en una celda. La sigla se deriva del nombre y no de
// short_name para garantizar que siempre casa con GROUP_COLORS.
const GROUP_MATCHERS = [
  [/socialista/i, 'PSOE'],
  [/popular/i, 'PP'],
  [/vox/i, 'VOX'],
  [/sumar/i, 'SUMAR'],
  [/republicano|esquerra/i, 'ERC'],
  [/junts/i, 'Junts'],
  [/bildu/i, 'EH Bildu'],
  [/vasco|eaj|pnv/i, 'PNV'],
  [/mixto/i, 'Mixto'],
];


function normalize(t) {
  return (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function groupCode(g) {
  if (!g) return null;
  const hit = GROUP_MATCHERS.find(([re]) => re.test(g.name || ''));
  return hit ? hit[1] : g.short_name || (g.name || '').replace(/^Grupo Parlamentario\s*/i, '') || null;
}

// "Abades Martínez, Cristina" -> "Cristina Abades Martínez"
function fullNameDisplay(officialName) {
  const [last, first] = (officialName || '').split(',').map((s) => s.trim());
  return first ? `${first} ${last}` : officialName || '';
}

// El prefijo del nombre oficial de la comisión se repite en las 40 filas
// de la columna y no aporta nada. La versión anterior de esta expresión
// solo contemplaba "de|del|para" y dejaba fragmentos rotos: "Comisión
// sobre Seguridad Vial" salía como "sobre Seguridad Vial" y "Comisión
// para el Estudio de los Problemas de las Adicciones" como "el Estudio
// de los Problemas...". Se contemplan también "sobre" y el artículo que
// puede seguir a la preposición.
function cleanCommittee(name) {
  return (name || '')
    .replace(/^Comisi[oó]n\s+(Mixta\s+)?(?:(?:de|del|para|sobre)\s+(?:el|la|los|las)\s+|(?:de|del|para|sobre)\s+)?/i, '')
    .trim();
}

// El cargo de más peso que alguien puede tener en una comisión. Presidir
// pesa más que una portavocía, y esta más que una vocalía: es el orden en
// que alguien de asuntos públicos busca a un diputado. Los vocales no
// llevan etiqueta —son la mayoría de los 350 y repetir "Vocal" en casi
// todas las filas taparía a los que sí tienen un cargo relevante.
const PESO = [
  [/^presidenc?i|^president/i, 1, 'Presidencia'],
  [/^vicepresiden/i, 2, 'Vicepresidencia'],
  [/^secretari/i, 3, 'Secretaría'],
  [/^portavoc/i, 4, 'Portavocía'],
];

function pesoDe(cargo) {
  const hit = PESO.find(([re]) => re.test((cargo || '').trim()));
  return hit ? { peso: hit[1], label: hit[2] } : { peso: 99, label: null };
}

// Foto con reserva de espacio y respaldo a iniciales: sin width/height
// fijos las filas bailan mientras cargan, y alguna URL acabará dando 404
// antes o después.
function Photo({ url, name, size = 36, radius = 8 }) {
  const [failed, setFailed] = useState(false);
  const initials = normalize(name)
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const base = {
    width: size,
    height: size,
    borderRadius: radius,
    flexShrink: 0,
    objectFit: 'cover',
    background: '#ece9e2',
  };

  if (!url || failed) {
    return (
      <div
        style={{
          ...base,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#8d8b83',
          fontSize: Math.round(size * 0.32),
          fontWeight: 600,
        }}
        aria-hidden="true"
      >
        {initials}
      </div>
    );
  }
  return <img src={url} alt="" width={size} height={size} style={base} onError={() => setFailed(true)} />;
}

function GroupTag({ code }) {
  if (!code) return <span style={{ fontSize: 11.5, color: '#aaa' }}>—</span>;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
      <span
        style={{
          width: 9,
          height: 9,
          borderRadius: 2,
          background: GROUP_COLORS[code] || '#888780',
          flexShrink: 0,
        }}
      />
      <span style={{ fontSize: 11.5, color: '#555' }}>{code}</span>
    </span>
  );
}

// Máximo 2 comisiones por fila: con 4 o 5 la tabla se descuadra. Las que
// llevan cargo van primero y en tono fuerte.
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


function DeputiesDirectoryInner() {
  // Aquí y no en DeputiesDirectoryPage: esa es solo la envoltura del
  // Suspense y no renderiza ni el filtro ni el modal. Declarados allí,
  // `esPro` y `setUpsell` no existían donde se usan y la página
  // reventaba al pintarse.
  const esPro = usePlanPro();
  const conDirectorio = useDirectorio();
  const [upsell, setUpsell] = useState(false);
  const supabase = createClient();
  const searchParams = useSearchParams();

  const [deputies, setDeputies] = useState(null);
  const [groups, setGroups] = useState([]);
  const [comisionesPorDiputado, setComisionesPorDiputado] = useState({});

  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [groupFilter, setGroupFilter] = useState(new Set());
  const [constituencyFilter, setConstituencyFilter] = useState(new Set());
  const [comisionFilter, setComisionFilter] = useState(new Set());
  // Cortes disueltas: «Todos» o solo los que siguen en funciones
  // (Diputación Permanente).
  const [soloEnFunciones, setSoloEnFunciones] = useState(false);
  const enFunciones = useDiputacionPermanente();

  useEffect(() => {
    load();
  }, []);

  async function load() {
    const [{ data: deputiesData }, { data: groupsData }, { data: comisionesData }] = await Promise.all([
      supabase
        .from('deputies')
        .select('id, full_name, first_name, last_name, slug, constituency, photo_url, parliamentary_group_id')
        .eq('active', true)
        .order('last_name', { ascending: true }),
      supabase
        .from('parliamentary_groups')
        .select('id, name, short_name')
        .eq('active', true)
        .order('member_count', { ascending: false }),
      // Las comisiones vienen de es_committee_people, no de
      // parliamentary_bodies: esa tabla se diseñó para esto pero nunca se
      // llegó a cargar.
      traerTodas(),
    ]);

    setDeputies(deputiesData || []);
    setGroups(groupsData || []);

    // Una sola estructura por diputado: la lista de comisiones ya
    // limpia, deduplicada y ordenada por peso del cargo. Antes había dos
    // (rolesByDeputy y comisionesPorDiputado) y la tarjeta pintaba el
    // cargo de una y un elemento arbitrario de la otra, repitiendo la
    // misma comisión dos veces.
    const porDiputado = {};
    for (const c of comisionesData || []) {
      const nombre = cleanCommittee(c.committee_name);
      if (!nombre) continue;
      if (!porDiputado[c.deputy_id]) porDiputado[c.deputy_id] = new Map();
      const mapa = porDiputado[c.deputy_id];
      const { peso, label } = pesoDe(c.cargo_norm);
      const previo = mapa.get(nombre);
      // Alguien puede aparecer dos veces en la misma comisión; se queda
      // el cargo de más peso.
      if (!previo || peso < previo.peso) mapa.set(nombre, { nombre, peso, label });
    }

    const listas = {};
    for (const [id, mapa] of Object.entries(porDiputado)) {
      listas[id] = [...mapa.values()].sort((a, b) => a.peso - b.peso || a.nombre.localeCompare(b.nombre));
    }
    setComisionesPorDiputado(listas);
  }

  // Supabase corta en 1.000 filas por consulta y aquí hay más de dos mil.
  // Se piden por bloques hasta que uno vuelve incompleto.
  async function traerTodas() {
    const TAM = 1000;
    const todas = [];
    for (let desde = 0; ; desde += TAM) {
      const { data, error } = await supabase
        .from('es_committee_people')
        .select('deputy_id, committee_name, cargo_norm')
        .eq('legislature_code', LEGISLATURA.romana)
        .not('deputy_id', 'is', null)
        .range(desde, desde + TAM - 1);
      if (error || !data?.length) break;
      todas.push(...data);
      if (data.length < TAM) break;
    }
    return { data: todas };
  }

  const groupById = useMemo(() => Object.fromEntries(groups.map((g) => [g.id, g])), [groups]);
  const codeById = useMemo(
    () => Object.fromEntries(groups.map((g) => [g.id, groupCode(g)])),
    [groups]
  );

  const groupOptions = useMemo(
    () => groups.map((g) => ({ value: g.id, label: groupCode(g) || g.name })),
    [groups]
  );

  const constituencyOptions = useMemo(() => {
    if (!deputies) return [];
    const unique = [...new Set(deputies.map((d) => d.constituency).filter(Boolean))];
    return unique.sort((a, b) => a.localeCompare(b)).map((c) => ({ value: c, label: c }));
  }, [deputies]);

  // Solo las comisiones que tienen miembros entre los diputados cargados,
  // para no ofrecer opciones sin resultados.
  const comisionOptions = useMemo(() => {
    const cuenta = new Map();
    for (const lista of Object.values(comisionesPorDiputado)) {
      for (const c of lista) cuenta.set(c.nombre, (cuenta.get(c.nombre) || 0) + 1);
    }
    return [...cuenta.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([nombre, n]) => ({ value: nombre, label: `${nombre} (${n})` }));
  }, [comisionesPorDiputado]);

  const filtered = useMemo(() => {
    if (!deputies) return [];
    let list = deputies;
    if (search) {
      const q = normalize(search);
      list = list.filter(
        (d) =>
          normalize(d.full_name).includes(q) ||
          normalize(d.constituency).includes(q) ||
          normalize(groupById[d.parliamentary_group_id]?.name).includes(q) ||
          normalize(codeById[d.parliamentary_group_id]).includes(q)
      );
    }
    if (groupFilter.size > 0) list = list.filter((d) => groupFilter.has(d.parliamentary_group_id));
    if (constituencyFilter.size > 0) list = list.filter((d) => constituencyFilter.has(d.constituency));
    if (comisionFilter.size > 0) {
      list = list.filter((d) => (comisionesPorDiputado[d.id] || []).some((c) => comisionFilter.has(c.nombre)));
    }
    if (soloEnFunciones && enFunciones) list = list.filter((d) => enFunciones.has(d.id));
    return list;
  }, [deputies, search, groupFilter, constituencyFilter, comisionFilter, comisionesPorDiputado, groupById, codeById, soloEnFunciones, enFunciones]);

  const activeCount = groupFilter.size + constituencyFilter.size + comisionFilter.size;

  function clearFilters() {
    setSearch('');
    setGroupFilter(new Set());
    setConstituencyFilter(new Set());
    setComisionFilter(new Set());
  }

  const filas = useMemo(
    () =>
      filtered.map((d) => ({
        id: `es-legislativo:${d.id}`,
        nombre: fullNameDisplay(d.full_name),
        foto: d.photo_url,
        href: `/institutions/deputies/${d.slug}`,
        sub: (
          <span style={{ display: 'inline-flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            {d.constituency || '—'}
            {enFunciones ? <EstadoDiputado enFunciones={enFunciones.has(d.id)} /> : null}
          </span>
        ),
        cargo: <GroupTag code={codeById[d.parliamentary_group_id]} />,
        casa: <Committees list={comisionesPorDiputado[d.id]} />,
      })),
    [filtered, codeById, comisionesPorDiputado, enFunciones]
  );

  return (
    <div className="sec" style={{ maxWidth: 1080 }}>
      <div style={{ marginBottom: 14 }}>
        <h1 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>Diputados</h1>
      </div>

      <PestanasCongreso />

      {DISUELTA && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }} role="group" aria-label="Estado del mandato">
          {[
            [false, `Todos (${deputies ? deputies.length : '—'})`],
            [true, `En funciones (Diputación Permanente) (${enFunciones ? enFunciones.size : '—'})`],
          ].map(([v, texto]) => (
            <button
              key={String(v)}
              type="button"
              aria-pressed={soloEnFunciones === v}
              onClick={() => setSoloEnFunciones(v)}
              className={`gt-filtro${soloEnFunciones === v ? ' on' : ''}`}
            >
              {texto}
            </button>
          ))}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        <CampoBusqueda estilo={{ flex: '1 1 180px' }} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por nombre..." aria-label="Buscar diputado por nombre" />
        <MultiSelectFilter label="Grupo" values={groupOptions} selected={groupFilter} onApply={setGroupFilter} />
        <MultiSelectFilter
          label="Circunscripción"
          values={constituencyOptions}
          selected={constituencyFilter}
          onApply={setConstituencyFilter}
        />
        {/* Solo se capa Comisión. Grupo y Circunscripción se quedan
            libres: con 350 diputados, capar los tres dejaría la lista
            sin ninguna forma de reducirla, y eso no es un incentivo,
            es un muro. */}
        <MultiSelectFilter
          label="Comisión"
          values={comisionOptions}
          selected={comisionFilter}
          onApply={setComisionFilter}
          bloqueado={esPro === false}
          onBloqueado={() => setUpsell(true)}
        />
      </div>

      {activeCount > 0 && (
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
          {[...groupFilter].map((v) => (
            <span key={`g${v}`} style={{ fontSize: 11, background: '#f0efe9', color: '#666', padding: '3px 10px', borderRadius: 14 }}>
              {codeById[v] || groupById[v]?.name || v}
            </span>
          ))}
          {[...constituencyFilter].map((v) => (
            <span key={`c${v}`} style={{ fontSize: 11, background: '#f0efe9', color: '#666', padding: '3px 10px', borderRadius: 14 }}>
              {v}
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

      {deputies === null ? (
        <div className="spinner"></div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <i className="ti ti-user-off"></i>
            No hay diputados con estos filtros.
            <div style={{ marginTop: 10 }}>
              <button className="btn-o" onClick={clearFilters}>
                Limpiar filtros
              </button>
            </div>
          </div>
        </div>
      ) : (
        <TablaPersonas filas={filas} titulos={{ persona: 'Diputado', cargo: 'Grupo', casa: 'Comisiones' }} acceso={conDirectorio} reinicio={[search, groupFilter, constituencyFilter, comisionFilter, soloEnFunciones]} />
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

export default function DeputiesDirectoryPage() {
  return (
    <Suspense fallback={<div className="spinner"></div>}>
      <DeputiesDirectoryInner />
    </Suspense>
  );
}
