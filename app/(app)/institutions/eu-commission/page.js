'use client';

import CampoBusqueda from '@/components/CampoBusqueda';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import MultiSelectFilter from '@/components/MultiSelectFilter';
import UpgradeModal from '@/components/UpgradeModal';
import usePlanPro from '@/lib/usePlanPro';
import useDirectorio from '@/lib/useDirectorio';
import TablaPersonas from '@/components/TablaPersonas';

const NIVELES = {
  comisario: 'Comisario/a',
  gabinete: 'Gabinete',
  dg: 'Dirección general',
  director: 'Director/a',
  jefe_unidad: 'Jefe/a de unidad',
  asesor: 'Asesor/a',
  otro: 'Otros',
};

// Orden jerárquico, no alfabético: el filtro debe leerse de arriba abajo.
const ORDEN_NIVELES = ['comisario', 'gabinete', 'dg', 'director', 'jefe_unidad', 'asesor', 'otro'];

const RANGOS = {
  presidenta: 'Presidenta',
  presidente: 'Presidente',
  vicepresidenta_ejecutiva: 'Vicepresidenta ejecutiva',
  vicepresidente_ejecutivo: 'Vicepresidente ejecutivo',
  alta_representante: 'Alta representante',
  alto_representante: 'Alto representante',
  comisario: 'Comisario',
  comisaria: 'Comisaria',
};

function normalize(t) {
  return (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function initials(name) {
  return (name || '')
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function FlagEU() {
  return (
    <span
      role="img"
      aria-label="Bandera de la Unión Europea"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 20,
        height: 14,
        borderRadius: 3,
        background: '#003399',
        flexShrink: 0,
        border: '.5px solid rgba(0,0,0,.12)',
      }}
    >
      <span style={{ display: 'block', width: 8, height: 8, borderRadius: '50%', border: '1.5px solid #FFCC00' }} />
    </span>
  );
}

function Photo({ url, name, size = 56, radius = 10 }) {
  const [failed, setFailed] = useState(false);
  const base = { width: size, height: size, borderRadius: radius, flexShrink: 0, objectFit: 'cover', background: '#ece9e2' };

  if (!url || failed) {
    return (
      <div
        style={{
          ...base,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#8d8b83',
          fontSize: Math.round(size * 0.3),
          fontWeight: 700,
        }}
        aria-hidden="true"
      >
        {initials(name)}
      </div>
    );
  }
  return <img src={url} alt="" width={size} height={size} style={base} onError={() => setFailed(true)} />;
}

/* ------------------------------------------------------------------ */
/* Pestaña — Comisarios                                                */
/* ------------------------------------------------------------------ */
function ComisariosTab({ comisarios }) {
  const [soloES, setSoloES] = useState(false);
  const [paisFilter, setPaisFilter] = useState(new Set());

  const paisOptions = useMemo(() => {
    const vistos = new Map();
    for (const c of comisarios) {
      if (c.country_code && !vistos.has(c.country_code)) vistos.set(c.country_code, c.country_name);
    }
    return [...vistos.entries()]
      .map(([code, name]) => ({ value: code, label: name || code }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [comisarios]);

  const lista = useMemo(() => {
    let l = comisarios;
    if (soloES) l = l.filter((c) => c.country_code === 'ES');
    if (paisFilter.size > 0) l = l.filter((c) => paisFilter.has(c.country_code));
    return l;
  }, [comisarios, soloES, paisFilter]);

  const presidencia = lista.filter((c) => c.rank === 'presidenta' || c.rank === 'presidente');
  const vices = lista.filter((c) => c.rank.startsWith('vicepresident') || c.rank.startsWith('alt'));
  const resto = lista.filter(
    (c) => !c.rank.startsWith('presidente') && !c.rank.startsWith('presidenta') && !c.rank.startsWith('vicepresident') && !c.rank.startsWith('alt')
  );

  const Bloque = ({ titulo, lista }) =>
    lista.length === 0 ? null : (
      <div style={{ marginBottom: 22 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: '#888', textTransform: 'uppercase', letterSpacing: '.3px' }}>
            {titulo}
          </span>
          <div style={{ flex: 1, height: '.5px', background: '#e0dfd8' }}></div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 10 }}>
          {lista.map((c) => (
            <Link
              key={c.id}
              href={`/institutions/eu-commission/comisarios/${c.slug}`}
              className="card"
              style={{ padding: 14, textDecoration: 'none', color: 'inherit', display: 'block' }}
            >
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <Photo url={c.photo_url} name={c.full_name} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.3 }}>{c.full_name}</div>
                  <div style={{ fontSize: 10.5, color: '#999', marginTop: 2 }}>
                    {RANGOS[c.rank] || c.rank}
                    {c.country_name ? `, ${c.country_name}` : ''}
                  </div>
                  <div style={{ fontSize: 11.5, color: '#666', marginTop: 6, lineHeight: 1.45 }}>{c.portfolio_es}</div>
                </div>
              </div>
              {/* El perfil oficial queda como acción secundaria: la
                  tarjeta lleva a la ficha, que es lo esperable. */}
              <div style={{ fontSize: 11.5, color: '#6d5aef', marginTop: 11 }}>Ver su ficha →</div>
            </Link>
          ))}
        </div>
      </div>
    );

  return (
    <>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <span
          onClick={() => {
            setSoloES((v) => !v);
            setPaisFilter(new Set());
          }}
          className={`gt-filtro${soloES ? ' on' : ''}`}
        >
          Solo España {soloES && <i className="ti ti-x" style={{ fontSize: 11 }}></i>}
        </span>
        <MultiSelectFilter label="País" values={paisOptions} selected={paisFilter} onApply={setPaisFilter} />
        {lista.length !== comisarios.length && (
          <span style={{ fontSize: 11.5, color: '#888', alignSelf: 'center' }}>
            {lista.length} de {comisarios.length}
          </span>
        )}
      </div>

      {lista.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <i className="ti ti-user-off"></i>
            No hay comisarios con estos filtros.
          </div>
        </div>
      ) : (
        <>
          <Bloque titulo="Presidencia" lista={presidencia} />
          <Bloque titulo="Vicepresidencias ejecutivas y Alta Representante" lista={vices} />
          <Bloque titulo="Comisarios" lista={resto} />
        </>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Pestaña — Direcciones generales                                     */
/* ------------------------------------------------------------------ */
function UnidadesTab({ bodies, onSelect }) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    let l = bodies;
    if (search) {
      const q = normalize(search);
      l = l.filter((b) => normalize(b.name).includes(q) || normalize(b.code).includes(q));
    }
    return [...l].sort((a, b) => b.total_personas - a.total_personas);
  }, [bodies, search]);

  return (
    <>
      <CampoBusqueda estilo={{ marginBottom: 14, maxWidth: 340 }} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar dirección general..." aria-label="Buscar dirección general" />

      {filtered.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <i className="ti ti-search-off"></i>
            No hay direcciones generales con esa búsqueda.
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
          {filtered.map((b) => (
            <Link
              key={b.code}
              href={`/institutions/eu-commission/${b.code}`}
              className="card"
              style={{ padding: 14, textDecoration: 'none', color: 'inherit', display: 'block' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 9 }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 9,
                    background: '#EEEDFE',
                    color: '#3C3489',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: b.code.length > 4 ? 9 : 10,
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {b.code}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600, lineHeight: 1.3 }}>{b.name}</div>
                  <div style={{ fontSize: 10.5, color: '#999', marginTop: 1 }}>{b.total_personas} personas</div>
                </div>
              </div>
              <div style={{ fontSize: 11, color: '#666', lineHeight: 1.5, borderTop: '.5px solid #f0f0eb', paddingTop: 9 }}>
                {b.director_general && (
                  <div>
                    <i className="ti ti-user-star" style={{ fontSize: 12, verticalAlign: -1, color: '#aaa' }}></i>{' '}
                    {b.director_general}
                  </div>
                )}
                <div style={{ marginTop: 3 }}>
                  <i className="ti ti-layout-grid" style={{ fontSize: 12, verticalAlign: -1, color: '#aaa' }}></i>{' '}
                  {b.unidades} unidades, {b.jefes_unidad} jefaturas
                </div>
                {/* Se conserva el filtrado que hacía la tarjeta antes,
                    ahora como acción secundaria: pulsar la tarjeta abre
                    la ficha, que es lo esperable. */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onSelect(b.code);
                  }}
                  style={{
                    fontSize: 11,
                    color: '#6d5aef',
                    background: 'none',
                    border: 'none',
                    padding: '7px 0 0',
                    cursor: 'pointer',
                  }}
                >
                  Ver sus personas →
                </button>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Pestaña — Personas                                                  */
/* ------------------------------------------------------------------ */
function PersonasTab({ people, bodies, bodyFilter, setBodyFilter }) {
  const esPro = usePlanPro();
  // Cargo, unidad y correo de las personas son del Directorio (sql/73).
  const conDirectorio = useDirectorio();
  const [upsell, setUpsell] = useState(null);

  function abrirUpsellFila() {
    setUpsell({
      title: 'Cargo, unidad y correo',
      message:
        'Quién hace qué dentro de cada dirección general y cómo escribirle, sin buscar a nadie uno a uno. Disponible con el Directorio.',
    });
  }
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState(new Set());

  const bodyOptions = useMemo(
    () =>
      [...bodies]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((b) => ({ value: b.code, label: `${b.code}, ${b.name}` })),
    [bodies]
  );

  const levelOptions = useMemo(() => {
    const presentes = new Set(people.map((p) => p.level));
    return ORDEN_NIVELES.filter((l) => presentes.has(l)).map((l) => ({ value: l, label: NIVELES[l] }));
  }, [people]);

  const filtered = useMemo(() => {
    let l = people;
    if (search) {
      const q = normalize(search);
      l = l.filter(
        (p) =>
          normalize(p.full_name).includes(q) ||
          normalize(p.role).includes(q) ||
          normalize(p.unit).includes(q)
      );
    }
    if (bodyFilter.size > 0) l = l.filter((p) => bodyFilter.has(p.body_code));
    if (levelFilter.size > 0) l = l.filter((p) => levelFilter.has(p.level));
    return l;
  }, [people, search, bodyFilter, levelFilter]);

  const activeCount = bodyFilter.size + levelFilter.size;
  const filas = useMemo(
    () =>
      filtered.map((p) => ({
        id: `ue-ejecutivo:${p.id}`,
        nombre: p.full_name,
        cargo: p.role,
        cargoSub: p.unit || p.directorate,
        casa: p.body_code ? p.body_name : p.cabinet,
        casaSub: p.body_code,
      })),
    [filtered]
  );

  return (
    <>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        <CampoBusqueda estilo={{ flex: '1 1 180px' }} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por nombre, cargo o unidad..." aria-label="Buscar persona" />
        <MultiSelectFilter
          label="Dirección general"
          values={bodyOptions}
          selected={bodyFilter}
          onApply={setBodyFilter}
          bloqueado={esPro === false}
          onBloqueado={() =>
            setUpsell({
              title: 'Filtrar por dirección general',
              message: 'Quédate con las personas de las direcciones que te tocan. Disponible con suscripción.',
            })
          }
        />
        <MultiSelectFilter
          label="Nivel"
          values={levelOptions}
          selected={levelFilter}
          onApply={setLevelFilter}
          bloqueado={esPro === false}
          onBloqueado={() =>
            setUpsell({
              title: 'Filtrar por nivel',
              message: 'Separa a la dirección de los jefes de unidad y del resto del equipo. Disponible con suscripción.',
            })
          }
        />
      </div>

      {activeCount > 0 && (
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
          {[...bodyFilter].map((v) => (
            <span key={`b${v}`} style={{ fontSize: 11, background: '#f0efe9', color: '#666', padding: '3px 10px', borderRadius: 14 }}>
              {v}
            </span>
          ))}
          {[...levelFilter].map((v) => (
            <span key={`l${v}`} style={{ fontSize: 11, background: '#f0efe9', color: '#666', padding: '3px 10px', borderRadius: 14 }}>
              {NIVELES[v] || v}
            </span>
          ))}
          <span
            onClick={() => {
              setSearch('');
              setBodyFilter(new Set());
              setLevelFilter(new Set());
            }}
            style={{ fontSize: 11, color: '#999', textDecoration: 'underline', cursor: 'pointer' }}
          >
            Limpiar filtros
          </span>
        </div>
      )}

      <TablaPersonas
        filas={filas}
        titulos={{ casa: 'Dirección general' }}
        acceso={conDirectorio}
        onUpsell={abrirUpsellFila}
        velado
        reinicio={[search, bodyFilter, levelFilter]}
      />
      {upsell && (
        <UpgradeModal title={upsell.title} message={upsell.message} onClose={() => setUpsell(null)} />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Página                                                              */
/* ------------------------------------------------------------------ */
export default function EuCommissionPage() {
  const supabase = createClient();
  const [tab, setTab] = useState('comisarios');
  const [comisarios, setComisarios] = useState(null);
  const [bodies, setBodies] = useState([]);
  const [people, setPeople] = useState([]);
  const [bodyFilter, setBodyFilter] = useState(new Set());

  useEffect(() => {
    Promise.all([
      supabase.from('ec_commissioners').select('*').eq('active', true).order('order_index'),
      supabase.from('ec_bodies_directory').select('*'),
      // Sin el correo: lo da el servidor solo con el Directorio (TablaPersonas).
      supabase.from('ec_people_directory').select('id, full_name, role, unit, directorate, cabinet, level, body_code, body_name').order('full_name'),
    ]).then(([c, b, p]) => {
      setComisarios(c.data || []);
      setBodies(b.data || []);
      setPeople(p.data || []);
    });
  }, []);

  // Al pinchar una dirección general se salta a Personas con el filtro ya
  // puesto: es lo que el usuario espera, y evita una pantalla intermedia.
  function seleccionarUnidad(code) {
    setBodyFilter(new Set([code]));
    setTab('personas');
  }

  const tabs = [
    { id: 'comisarios', label: `Comisarios${comisarios ? ` (${comisarios.length})` : ''}` },
    { id: 'unidades', label: `Direcciones generales${bodies.length ? ` (${bodies.length})` : ''}` },
    { id: 'personas', label: `Personas${people.length ? ` (${people.length})` : ''}` },
  ];

  return (
    <div className="sec" style={{ maxWidth: 1080 }}>
      <div style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 3 }}>
          <FlagEU />
          <h1 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>Comisión Europea</h1>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 16, borderBottom: '.5px solid #e0dfd8', marginBottom: 14, overflowX: 'auto' }}>
        {tabs.map((t) => (
          <span
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              fontSize: 13,
              fontWeight: tab === t.id ? 600 : 400,
              color: tab === t.id ? '#1a1a18' : '#999',
              borderBottom: tab === t.id ? '2px solid #1a1a18' : '2px solid transparent',
              paddingBottom: 8,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {t.label}
          </span>
        ))}
      </div>

      {comisarios === null ? (
        <div className="spinner"></div>
      ) : tab === 'comisarios' ? (
        <ComisariosTab comisarios={comisarios} />
      ) : tab === 'unidades' ? (
        <UnidadesTab bodies={bodies} onSelect={seleccionarUnidad} />
      ) : (
        <PersonasTab people={people} bodies={bodies} bodyFilter={bodyFilter} setBodyFilter={setBodyFilter} />
      )}

    </div>
  );
}
