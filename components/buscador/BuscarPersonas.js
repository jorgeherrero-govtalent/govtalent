'use client';

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import LogoOrg from '@/components/LogoOrg';
import { useFotos } from '@/components/FotoPersona';
import { ModalGuardarLista } from '@/components/ContactosUI';
import { etiquetas, anadir, borrar, opcionesNivel, opcionesSector, sePuedeBuscar } from '@/lib/buscador/pantalla';
import ConCopia from '@/components/ConCopia';
import EnCurso from '@/components/EnCurso';
import { CorreoConMarca } from '@/components/CorreoMarcas';

/**
 * «Buscar personas» (18-12-2026, maqueta D aprobada por Jorge): a la
 * izquierda la frase y los filtros que saca de ella la IA; a la derecha las
 * personas, de una en una o por organización; abajo, qué hacer con las
 * elegidas. Al pulsar un nombre se abre su ficha, con foto y trayectoria.
 *
 * Los filtros tocados no buscan solos: cada búsqueda cuesta, así que hay
 * que pulsar «Aplicar los filtros». Lo mismo para traer más personas.
 */

const POR_PAGINA = 10;
const ORGS_POR_PAGINA = 8;
const MAX_CORREOS = 20;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const cuantas = (n, una, varias) => `${Number(n).toLocaleString('es-ES')} ${n === 1 ? una : varias}`;
const claveDe = (p) => (p.id ? `d:${p.id}` : `f:${p.idFuera}`);
const CAMPOS = [
  { campo: 'cargo', nombre: 'Cargo', icono: 'ti-briefcase' },
  { campo: 'especialidad', nombre: 'Tema', icono: 'ti-tag' },
  { campo: 'comision', nombre: 'Comisión', icono: 'ti-gavel' },
  { campo: 'nivel', nombre: 'Nivel', icono: 'ti-shield', menu: opcionesNivel },
  { campo: 'sector', nombre: 'Sector', icono: 'ti-building-factory-2', menu: opcionesSector },
  { campo: 'zona', nombre: 'Zona', icono: 'ti-map-pin' },
  { campo: 'organizacion', nombre: 'Organización', icono: 'ti-building' },
];

async function pedir(cuerpo) {
  const r = await fetch('/api/buscador', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.error || 'No se ha podido completar. Vuelve a intentarlo.');
  return j;
}

// Lo ya pagado se queda en la memoria de la pestaña: cerrar la ventana no
// pierde la búsqueda, ni un correo en camino, ni obliga a pagar otra vez una ficha.
let ultima = null;
const correos = new Map(); // clave → { estado, email, motivo }
const fichas = new Map(); // idFuera → persona con foto y puestos
let avisar = null;
const poner = (mapa, k, v) => {
  mapa.set(k, v);
  avisar?.();
};

async function buscarCorreo(p) {
  const k = claveDe(p);
  const antes = correos.get(k);
  if (p.email || ['buscando', 'verificado', 'probable', 'no_encontrado'].includes(antes?.estado)) return;
  // Cada intento tiene el suyo: si se detiene, el bucle de abajo lo nota y para.
  const turno = {};
  const mio = () => correos.get(k)?.turno === turno;
  poner(correos, k, { estado: 'buscando', turno });
  const persona = { nombre: p.nombre, organizacion: p.organizacion, linkedin: p.linkedin, web: p.web, ubicacion: p.ubicacion };
  try {
    // Una búsqueda detenida ya estaba pedida al proveedor: se recoge esa, no se paga otra.
    let r = antes?.pedido ? await pedir({ accion: 'recoger', id: antes.pedido, persona }) : await pedir({ accion: 'correo', persona });
    const pedido = r.id || antes?.pedido;
    if (mio() && pedido) poner(correos, k, { estado: 'buscando', turno, pedido });
    for (let i = 0; mio() && r.estado === 'pendiente' && i < 12; i++) {
      await espera(i ? 30000 : 20000);
      if (mio()) r = await pedir({ accion: 'recoger', id: pedido, persona });
    }
    if (mio()) poner(correos, k, r.estado === 'pendiente' ? { estado: 'error', pedido } : { estado: r.estado, email: r.email || null, motivo: r.motivo || '' });
    else if (correos.get(k)?.estado === 'detenido') poner(correos, k, r.estado === 'pendiente' ? { estado: 'detenido', pedido } : { estado: r.estado, email: r.email || null, motivo: r.motivo || '' });
  } catch {
    if (mio()) poner(correos, k, { estado: 'error', pedido: antes?.pedido });
  }
}

const detenerCorreo = (p) => {
  const k = claveDe(p);
  const c = correos.get(k);
  if (c?.estado === 'buscando') poner(correos, k, { estado: 'detenido', pedido: c.pedido });
};

const PASOS_CORREO = ['Mirando en GovTalent', 'Buscando su correo', 'Verificándolo'];

const iniciales = (n) => {
  const w = String(n || '').split(/\s+/).filter((x) => /^\p{Lu}/u.test(x));
  return ((w[0]?.[0] || '') + (w[1]?.[0] || '')).toUpperCase();
};

function Cara({ nombre, url, lado }) {
  const [rota, setRota] = useState(false);
  useEffect(() => setRota(false), [url]);
  const base = { width: lado, height: lado, borderRadius: '50%', flexShrink: 0 };
  if (url && !rota) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setRota(true)} style={{ ...base, objectFit: 'cover', background: '#f0efe9' }} />;
  }
  return (
    <span aria-hidden="true" style={{ ...base, background: '#efeee8', color: '#4b4843', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.round(lado * 0.33), fontWeight: 600 }}>
      {iniciales(nombre)}
    </span>
  );
}

const Logo = ({ p, tam = 22 }) => <LogoOrg key={p.web || p.organizacion} nombre={p.organizacion || ''} logo={p.web ? `/api/buscador/logo?web=${encodeURIComponent(p.web.replace(/^https?:\/\//, '').split(/[/?#]/)[0])}` : null} tam={tam} />;

// Las zonas llegan en inglés: «Madrid, Community of Madrid, Spain» → «Madrid».
const EN_INGLES = [[/\bSpain\b/g, 'España'], [/Greater (.+?) Metropolitan Area/g, '$1 y alrededores'], [/Community of Madrid/g, 'Comunidad de Madrid'], [/Valencian Community/g, 'Comunidad Valenciana'], [/Catalonia/g, 'Cataluña'], [/Andalusia/g, 'Andalucía'], [/Basque Country/g, 'País Vasco'], [/Castile and Le[oó]n/g, 'Castilla y León'], [/Castilla-La Mancha|Castile-La Mancha/g, 'Castilla-La Mancha'], [/Balearic Islands/g, 'Islas Baleares'], [/Canary Islands/g, 'Canarias'], [/\bSeville\b/g, 'Sevilla'], [/\bAragon\b/g, 'Aragón'], [/\bNavarre\b/g, 'Navarra'], [/\bBiscay\b/g, 'Bizkaia'], [/Region of Murcia/g, 'Región de Murcia'], [/\bBrussels\b/g, 'Bruselas'], [/\bBelgium\b/g, 'Bélgica']];
const traducir = (t) => EN_INGLES.reduce((x, [en, es]) => x.replace(en, es), String(t || ''));
const lugar = (u) => {
  const partes = [...new Set(traducir(u).split(',').map((x) => x.trim()).filter(Boolean))];
  const sinPais = partes.length > 1 ? partes.filter((x) => x !== 'España') : partes;
  return sinPais.filter((x, i) => i === 0 || !x.includes(sinPais[0])).join(', ');
};
const esLinkedin = (u) => /^https:\/\/([a-z]+\.)?linkedin\.com\//.test(u || '');

function Correo({ p, conBoton = false }) {
  const c = correos.get(claveDe(p));
  const email = p.email || c?.email;
  if (email) {
    const correo = <ConCopia email={email}><a href={`mailto:${email}`} title={email}>{email}</a></ConCopia>;
    return (
      <span className="gt-bp-correo">
        {p.email && !p.verificado ? correo : <CorreoConMarca verificado={p.verificado || c?.estado === 'verificado'}>{correo}</CorreoConMarca>}
      </span>
    );
  }
  if (c?.estado === 'buscando') return <EnCurso pasos={PASOS_CORREO} icono="ti-mail-search" onDetener={() => detenerCorreo(p)} />;
  if (c?.estado === 'no_encontrado') return <span className="gt-bp-gris">Correo no encontrado</span>;
  if (conBoton || ['error', 'detenido'].includes(c?.estado)) {
    return (
      <button type="button" className="gt-bp-btn" onClick={() => buscarCorreo(p)}>
        <i className="ti ti-mail" aria-hidden="true" /> {c?.estado === 'error' ? 'Reintentar el correo' : 'Buscar correo'}
      </button>
    );
  }
  return <span className="gt-bp-gris">Correo sin buscar</span>;
}

function Interruptor({ puesto, onCambio, children }) {
  return (
    <button type="button" role="switch" aria-checked={puesto} className="gt-bp-int" onClick={() => onCambio(!puesto)}>
      <span className={`gt-bp-tg${puesto ? ' on' : ''}`} aria-hidden="true" />
      {children}
    </button>
  );
}

/* ---------- Un filtro ---------- */

function Filtro({ def, estado, chips, frase, onCambio, quieto, alAbrir = false }) {
  const { campo, nombre, icono, menu } = def;
  const [abierto, setAbierto] = useState(alAbrir);
  const [texto, setTexto] = useState('');
  const [todas, setTodas] = useState(false);
  const [ideas, setIdeas] = useState(null); // null | 'cargando' | [valores]
  const puestas = chips.map((c) => c.texto);
  const opciones = menu ? menu(estado).filter((o) => !puestas.includes(o)) : null;
  const visibles = todas ? chips : chips.slice(0, 6);

  const meter = (v) => {
    const nuevo = anadir(estado, campo, v);
    if (nuevo !== estado) onCambio(nuevo, `añadir ${nombre.toLowerCase()} «${v}»`);
    setTexto('');
  };
  const sugerir = async () => {
    setIdeas('cargando');
    try {
      const { valores } = await pedir({ accion: 'sugerir', campo, frase, actuales: puestas });
      setIdeas(valores);
    } catch {
      setIdeas([]);
    }
  };

  return (
    <div className="gt-bp-fl">
      <div className="gt-bp-ft">
        <i className={`ti ${icono}`} aria-hidden="true" />
        <span style={{ flex: 1 }}>{nombre}</span>
        {chips.length > 0 && (
          <button type="button" className="gt-bp-txt" disabled={quieto} onClick={() => onCambio(borrar(estado, campo), `quitar ${nombre.toLowerCase()}: ${puestas.join(', ')}`)}>
            Borrar
          </button>
        )}
        {campo !== 'nivel' && (campo !== 'sector' || estado.conPlan) && (
          <button type="button" className="gt-bp-ib" disabled={quieto || ideas === 'cargando'} onClick={sugerir} aria-label={`Sugerir valores de ${nombre} con IA`} title="Sugerir con IA">
            <i className="ti ti-sparkles" style={{ color: '#6d5aef' }} aria-hidden="true" />
          </button>
        )}
        <button type="button" className="gt-bp-ib" disabled={quieto} onClick={() => setAbierto(!abierto)} aria-expanded={abierto} aria-label={`Añadir ${nombre}`} title="Añadir">
          <i className={`ti ${abierto ? 'ti-minus' : 'ti-plus'}`} aria-hidden="true" />
        </button>
      </div>
      {chips.length > 0 && (
        <div className="gt-bp-chs">
          {visibles.map((c, i) => (
            <button key={`${c.texto}${i}`} type="button" className="gt-bp-ch" disabled={quieto} aria-label={`Quitar ${c.texto}`} onClick={() => onCambio(c.quitar(estado), `quitar ${nombre.toLowerCase()} «${c.texto}»`)}>
              <span>{c.texto}</span> <i className="ti ti-x" aria-hidden="true" />
            </button>
          ))}
          {chips.length > 6 && (
            <button type="button" className="gt-bp-txt" onClick={() => setTodas(!todas)}>
              {todas ? 'Ver menos' : `Ver ${chips.length - 6} más`}
            </button>
          )}
        </div>
      )}
      {ideas === 'cargando' && <span className="gt-bp-gris" role="status">Pensando sugerencias…</span>}
      {Array.isArray(ideas) && (
        <div className="gt-bp-chs">
          {ideas.filter((v) => !puestas.includes(v)).map((v) => (
            <button key={v} type="button" className="gt-bp-ch idea" disabled={quieto} onClick={() => meter(v)}>
              <i className="ti ti-plus" aria-hidden="true" /> <span>{v}</span>
            </button>
          ))}
          {!ideas.length && <span className="gt-bp-gris">No hay sugerencias.</span>}
        </div>
      )}
      {abierto &&
        (opciones ? (
          <select className="gt-bp-in" value="" aria-label={`Añadir ${nombre}`} disabled={quieto} onChange={(e) => meter(e.target.value)}>
            <option value="">{opciones.length ? 'Elige uno' : 'No hay más'}</option>
            {opciones.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              meter(texto);
            }}
            style={{ display: 'flex', gap: 8 }}
          >
            <input className="gt-bp-in" autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={80} aria-label={`Añadir ${nombre}`} placeholder={{ cargo: 'Director de comunicación', especialidad: 'Parlamentario', comision: 'Sanidad', zona: 'Madrid', organizacion: 'Nombre de la organización' }[campo]} />
            <button type="submit" className="gt-bp-btn" disabled={quieto || texto.trim().length < 2}>Añadir</button>
          </form>
        ))}
    </div>
  );
}

/* ---------- La ficha ---------- */

const anio = (f) => String(f || '').match(/\d{4}/)?.[0] || '';

function Ficha({ p, foto, onClose }) {
  const [error, setError] = useState('');
  const [intento, setIntento] = useState(0);
  const f = p.idFuera ? fichas.get(p.idFuera) : null;
  const pidiendo = useRef(null);
  useEffect(() => {
    if (!p.idFuera || fichas.has(p.idFuera) || pidiendo.current === `${p.idFuera}-${intento}`) return;
    pidiendo.current = `${p.idFuera}-${intento}`;
    setError('');
    pedir({ accion: 'ficha', id: p.idFuera })
      .then((r) => poner(fichas, p.idFuera, r.persona))
      .catch((e) => setError(e.message));
  }, [p.idFuera, intento]);

  const puestos = (f?.puestos || []).filter((x) => x.cargo || x.organizacion);
  const estudios = (f?.formacion || []).filter((x) => x.centro || x.titulo);
  return (
    <aside className="gt-bp-ficha" aria-label={`Ficha de ${p.nombre}`}>
      <button type="button" className="gt-bp-ib gt-bp-ficha-x" onClick={onClose} aria-label="Cerrar la ficha">
        <i className="ti ti-x" aria-hidden="true" />
      </button>
      <Cara nombre={p.nombre} url={foto} lado={84} />
      <div>
        <h2>{p.nombre}</h2>
        <p>{p.cargo}</p>
        {p.cargoEnGovTalent && <p className="gt-bp-gris">En el directorio figura como {p.cargoEnGovTalent}</p>}
        <div className="gt-bp-org">
          <Logo p={p} /> {p.organizacion}
        </div>
        {p.unidad && <p className="gt-bp-gris">{p.unidad}</p>}
        {p.ubicacion && <p className="gt-bp-gris">{lugar(p.ubicacion)}</p>}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {esLinkedin(p.linkedin) && (
          <a className="gt-bp-btn" href={p.linkedin} target="_blank" rel="noopener noreferrer">
            <i className="ti ti-brand-linkedin" aria-hidden="true" /> LinkedIn
          </a>
        )}
        <Correo p={p} conBoton />
      </div>
      {p.telefono && <p>{p.telefono}</p>}
      {p.idFuera && !f && !error && <p className="gt-bp-gris" role="status">Cargando foto y trayectoria…</p>}
      {error && (
        <p className="gt-bp-gris">
          {error}{' '}
          <button type="button" className="gt-bp-txt" onClick={() => setIntento(intento + 1)}>Reintentar</button>
        </p>
      )}
      {puestos.length > 0 && (
        <section>
          <h3>Trayectoria</h3>
          <ol>
            {puestos.slice(0, 12).map((x, i) => (
              <li key={i}>
                <b>{x.cargo || x.organizacion}</b>
                {x.cargo && x.organizacion && <span>{x.organizacion}</span>}
                <small>{[anio(x.desde), x.actual ? 'hoy' : anio(x.hasta)].filter(Boolean).join(' a ')}</small>
              </li>
            ))}
          </ol>
        </section>
      )}
      {estudios.length > 0 && (
        <section>
          <h3>Formación</h3>
          <ol>
            {estudios.slice(0, 6).map((x, i) => (
              <li key={i}>
                <b>{x.titulo || x.centro}</b>
                {x.titulo && x.centro && <span>{x.centro}</span>}
              </li>
            ))}
          </ol>
        </section>
      )}
    </aside>
  );
}

/* ---------- Mientras busca ---------- */

const PASOS = ['Entendiendo a quién buscas', 'Buscando en el directorio', 'Buscando perfiles profesionales', 'Cruzando fuentes y quitando repetidos', 'Ordenando a las personas'];

function Trabajando() {
  const [paso, setPaso] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setPaso((n) => Math.min(n + 1, PASOS.length - 1)), 3200);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="gt-bp-trab">
      <div className="gt-bp-cab-trab">
        <span className="gt-bp-orbita" aria-hidden="true">
          <i className="ti ti-sparkles" />
        </span>
        <span role="status">
          <b key={paso}>{PASOS[paso]}</b>
          <small>Suele tardar menos de un minuto</small>
        </span>
      </div>
      <div aria-hidden="true" className="gt-bp-huecos">
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <div key={n} className="gt-bp-cd" style={{ '--n': n }}>
            <span className="gt-bp-h" style={{ width: 52, height: 52, borderRadius: '50%' }} />
            <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 9 }}>
              <span className="gt-bp-h" style={{ width: `${34 + ((n * 7) % 16)}%`, height: 13 }} />
              <span className="gt-bp-h" style={{ width: `${48 + ((n * 11) % 22)}%`, height: 11 }} />
            </span>
            <span className="gt-bp-h" style={{ width: 150, maxWidth: '24%', height: 11 }} />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- La ventana ---------- */

export default function BuscarPersonas({ inicial = '', onClose }) {
  const router = useRouter();
  const fotos = useFotos();
  const [, repintar] = useReducer((n) => n + 1, 0);
  const tandas = useRef(new Set()); // correos de golpe en marcha
  const previa = inicial.trim().length >= 3 ? null : ultima;
  const [texto, setTexto] = useState(previa?.frase || inicial);
  // Lo último que se ha buscado: { frase, resumen, personas, avisos, hayMas, paginaFuera, conPlan, plan, filtros, dentro }
  const [res, setRes] = useState(previa);
  // Los filtros en pantalla, que pueden ir por delante de lo buscado.
  const [estado, setEstado] = useState(previa ? { conPlan: previa.conPlan, plan: previa.plan, filtros: previa.filtros } : { conPlan: true, plan: null, filtros: null });
  const [cambios, setCambios] = useState([]);
  const [extra, setExtra] = useState([]); // filtros vacíos que se han pedido con «Añadir filtro»
  const [cargando, setCargando] = useState(''); // '' | 'buscar' | 'mas'
  const [error, setError] = useState('');
  const [manual, setManual] = useState(false); // apagado, como en Enginy: van todas
  const [marcadas, setMarcadas] = useState(() => new Set());
  const [primeras, setPrimeras] = useState(null); // con manual apagado: cuántas
  const [vista, setVista] = useState('personas');
  const [soloCorreo, setSoloCorreo] = useState(false);
  const [pagina, setPagina] = useState(0);
  const [abierta, setAbierta] = useState(null);
  const [plegados, setPlegados] = useState(true); // los filtros, solo en móvil
  const [guardar, setGuardar] = useState(null); // { modo, ids, cuantos }
  const listaRef = useRef(null);
  const turno = useRef(0);

  useEffect(() => {
    avisar = repintar;
    return () => {
      if (avisar === repintar) avisar = null;
    };
  }, []);
  useEffect(() => {
    if (res) ultima = res;
  }, [res]);
  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = antes;
    };
  }, []);
  useEffect(() => {
    const tecla = (e) => {
      if (e.key !== 'Escape') return;
      if (guardar) setGuardar(null);
      else if (abierta) setAbierta(null);
      else onClose();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [onClose, abierta, guardar]);
  useEffect(() => {
    listaRef.current?.scrollTo({ top: 0 });
  }, [pagina, vista, res?.frase]);

  // conFiltros: con los filtros tocados a mano, sin volver a leer la frase.
  const buscar = useCallback(
    async (frase, conFiltros = null) => {
      const n = ++turno.current;
      setCargando('buscar');
      setError('');
      setAbierta(null);
      try {
        const r = await pedir({ accion: 'buscar', frase, ...(conFiltros || {}) });
        if (n !== turno.current) return;
        const conPlan = conFiltros ? conFiltros.conPlan : r.plan.fuera || !!r.plan.persona;
        const filtros = r.filtros || conFiltros?.filtros || null;
        const plan = conPlan ? { ...r.plan, fuera: true } : r.plan;
        setRes({ frase, resumen: conFiltros ? '' : r.resumen, personas: r.personas, avisos: r.avisos, hayMas: r.hayMas, paginaFuera: 1, conPlan, plan, filtros, dentro: r.totales.dentro, hay: r.totales.dentro + r.totales.fuera });
        setEstado({ conPlan, plan, filtros });
        setCambios([]);
        setExtra([]);
        setMarcadas(new Set());
        setPrimeras(null);
        setPagina(0);
      } catch (e) {
        if (n === turno.current) setError(e.message);
      } finally {
        if (n === turno.current) setCargando('');
      }
    },
    [],
  );

  const arrancado = useRef(false);
  useEffect(() => {
    if (arrancado.current || inicial.trim().length < 3) return;
    arrancado.current = true;
    // Fuera de la dirección: recargar la página no debe pagar otra búsqueda.
    window.history.replaceState(null, '', window.location.pathname);
    buscar(inicial.trim());
  }, [inicial, buscar]);

  const traerMas = async () => {
    const n = ++turno.current;
    setCargando('mas');
    setError('');
    try {
      const sig = res.paginaFuera + 1;
      const r = await pedir({ accion: 'buscar', frase: res.frase, pagina: sig, conPlan: true, plan: res.plan, filtros: res.filtros });
      if (n !== turno.current) return;
      const nuevas = r.personas.filter((p) => !res.personas.some((q) => (p.id && p.id === q.id) || (p.idFuera && p.idFuera === q.idFuera)));
      setRes({ ...res, personas: [...res.personas, ...nuevas], paginaFuera: sig, hayMas: r.hayMas, avisos: r.avisos });
      if (!nuevas.length && !r.avisos.length) setError('Esta vez no ha salido nadie nuevo.');
    } catch (e) {
      if (n === turno.current) setError(e.message);
    } finally {
      if (n === turno.current) setCargando('');
    }
  };

  const tocar = (nuevo, cambio) => {
    setEstado(nuevo);
    setCambios((c) => [...c, cambio].slice(-12));
  };

  const chips = useMemo(() => etiquetas(estado), [estado]);
  const emailDe = (p) => p.email || correos.get(claveDe(p))?.email || null;
  const todas = res?.personas || [];
  const visibles = soloCorreo ? todas.filter(emailDe) : todas;
  const fotoDe = (p) => {
    const f = p.idFuera ? fichas.get(p.idFuera)?.foto : null;
    return (p.id && fotos[p.id]) || (/^https:\/\//.test(f || '') && !/static\.licdn\.com|ghost/.test(f) ? f : null);
  };

  const grupos = useMemo(() => {
    if (vista !== 'organizacion') return [];
    const m = new Map();
    for (const p of visibles) {
      const k = String(p.organizacion || 'Sin organización').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
      if (!m.has(k)) m.set(k, { k, nombre: p.organizacion || 'Sin organización', personas: [] });
      m.get(k).personas.push(p);
    }
    return [...m.values()].sort((a, b) => b.personas.length - a.personas.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista, res, soloCorreo, correos.size]);

  const unidades = vista === 'organizacion' ? grupos.length : visibles.length;
  const tam = vista === 'organizacion' ? ORGS_POR_PAGINA : POR_PAGINA;
  const paginas = Math.max(1, Math.ceil(unidades / tam));
  const pag = Math.min(pagina, paginas - 1);
  const trozo = (vista === 'organizacion' ? grupos : visibles).slice(pag * tam, (pag + 1) * tam);
  const enPagina = vista === 'organizacion' ? trozo.flatMap((g) => g.personas) : trozo;

  const tope = primeras == null ? visibles.length : Math.min(primeras, visibles.length);
  const elegidas = manual ? visibles.filter((p) => marcadas.has(claveDe(p))) : visibles.slice(0, tope);
  const sinCorreo = elegidas.filter((p) => !emailDe(p) && p.organizacion && !['buscando', 'no_encontrado'].includes(correos.get(claveDe(p))?.estado));
  const guardables = elegidas.filter((p) => p.id);
  const noGuardables = elegidas.length - guardables.length;
  const buscando = elegidas.filter((p) => correos.get(claveDe(p))?.estado === 'buscando').length;
  const deGolpe = Math.min(sinCorreo.length, MAX_CORREOS);

  const marcar = (ps, si) =>
    setMarcadas((m) => {
      const s = new Set(m);
      ps.forEach((p) => (si ? s.add(claveDe(p)) : s.delete(claveDe(p))));
      return s;
    });
  const paginaEntera = enPagina.length > 0 && enPagina.every((p) => marcadas.has(claveDe(p)));

  const enviar = (e) => {
    e?.preventDefault();
    if (texto.trim().length >= 3 && cargando !== 'buscar') buscar(texto.trim());
  };
  const correosVarios = async () => {
    const tanda = { parada: false };
    tandas.current.add(tanda);
    const cola = sinCorreo.slice(0, MAX_CORREOS);
    await Promise.all([0, 1, 2, 3].map(async () => {
      while (cola.length && !tanda.parada) await buscarCorreo(cola.shift());
    }));
    tandas.current.delete(tanda);
  };
  const detenerCorreos = () => {
    tandas.current.forEach((t) => (t.parada = true));
    todas.forEach(detenerCorreo);
  };

  const tarjeta = (p) => {
    const k = claveDe(p);
    return (
      <li key={k} className={`gt-bp-cd${abierta && claveDe(abierta) === k ? ' on' : ''}`}>
        {manual && <input type="checkbox" checked={marcadas.has(k)} onChange={(e) => marcar([p], e.target.checked)} aria-label={`Seleccionar a ${p.nombre}`} />}
        <Cara nombre={p.nombre} url={fotoDe(p)} lado={52} />
        <span className="gt-bp-quien">
          <span className="gt-bp-nom">
            <button type="button" onClick={() => setAbierta(p)}>{p.nombre}</button>
            {esLinkedin(p.linkedin) && (
              <a href={p.linkedin} target="_blank" rel="noopener noreferrer" aria-label={`LinkedIn de ${p.nombre}`} title="LinkedIn">
                <i className="ti ti-brand-linkedin" aria-hidden="true" />
              </a>
            )}
            {p.id && <span className="gt-bp-of">En el directorio</span>}
          </span>
          {p.cargo && <span className="gt-bp-cargo">{p.cargo}</span>}
          <span className="gt-bp-org">
            {vista === 'personas' && <Logo p={p} />}
            <span>{[vista === 'personas' && p.organizacion, lugar(p.ubicacion)].filter(Boolean).join(', ')}</span>
          </span>
        </span>
        <span className="gt-bp-ce">
          <Correo p={p} />
        </span>
      </li>
    );
  };

  const hayFiltros = Object.values(chips).some((l) => l.length);
  const persona = estado.conPlan ? estado.plan?.persona : null;

  return (
    <div className="modal-ov on" style={{ padding: 16 }} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <style dangerouslySetInnerHTML={{ __html: ESTILOS }} />
      <div className="gt-bp" role="dialog" aria-modal="true" aria-label="Buscar personas">
        <header>
          <h1>Buscar personas</h1>
          <button type="button" className="gt-bp-ib" style={{ background: '#efeee8' }} onClick={onClose} aria-label="Cerrar">
            <i className="ti ti-x" aria-hidden="true" />
          </button>
        </header>
        <div className="gt-bp-cols">
          <div className="gt-bp-izq">
            <form onSubmit={enviar} style={{ padding: '18px 16px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label htmlFor="gt-bp-frase" style={{ fontSize: 14, fontWeight: 600 }}>Describe a quién buscas</label>
              <span className="gt-bp-caja">
                <textarea
                  id="gt-bp-frase"
                  rows={3}
                  autoFocus={!inicial}
                  maxLength={500}
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) enviar(e);
                  }}
                  placeholder="Directores de asuntos públicos de energéticas en Madrid"
                />
                <button type="submit" aria-label="Buscar" className={cargando ? 'activo' : undefined} disabled={texto.trim().length < 3 || !!cargando}>
                  {cargando ? <span className="gt-bp-giro claro" aria-hidden="true" /> : <i className="ti ti-arrow-up" aria-hidden="true" />}
                </button>
              </span>
            </form>
            {res && (
              <div className={plegados ? 'gt-bp-pleg' : undefined}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 16px 10px' }}>
                  <h2 className="gt-bp-h2">Filtros</h2>
                  <button type="button" className="gt-bp-txt gt-bp-plegar" aria-expanded={!plegados} onClick={() => setPlegados(!plegados)}>
                    {plegados ? 'Ver filtros' : 'Ocultar filtros'}
                  </button>
                  {hayFiltros && (
                    <button type="button" className="gt-bp-txt" disabled={!!cargando} onClick={() => tocar(CAMPOS.reduce((e, c) => borrar(e, c.campo), estado), 'quitar todos los filtros')}>
                      Quitar todos
                    </button>
                  )}
                </div>
                {persona ? (
                  <div className="gt-bp-fl gt-bp-gris">
                    Buscas a {[persona.nombre, persona.organizacion].filter(Boolean).join(', ')}. Para afinar, cambia la frase.
                  </div>
                ) : (
                  <>
                    {/* Solo los que se usan. Los demás, en «Añadir filtro». */}
                    {CAMPOS.filter((def) => chips[def.campo].length || extra.includes(def.campo)).map((def) => (
                      <Filtro key={`${res.frase}${def.campo}`} def={def} estado={estado} chips={chips[def.campo]} frase={res.frase} onCambio={tocar} quieto={!!cargando} alAbrir={extra.includes(def.campo)} />
                    ))}
                    <div className="gt-bp-fl">
                      <select className="gt-bp-mas" value="" aria-label="Añadir filtro" disabled={!!cargando} onChange={(e) => setExtra([...extra, e.target.value])}>
                        <option value="">Añadir filtro</option>
                        {CAMPOS.filter((def) => !chips[def.campo].length && !extra.includes(def.campo) && (def.campo !== 'comision' || !estado.conPlan)).map((def) => (
                          <option key={def.campo} value={def.campo}>{def.nombre}</option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
                <div className="gt-bp-fl">
                  <Interruptor puesto={soloCorreo} onCambio={(v) => { setSoloCorreo(v); setPagina(0); }}>
                    <i className="ti ti-mail" aria-hidden="true" /> <span style={{ flex: 1, textAlign: 'left' }}>Solo con correo</span>
                  </Interruptor>
                </div>
                {cambios.length > 0 && (
                  <div className="gt-bp-aplicar">
                    <button type="button" className="gt-bp-btn ok" disabled={!!cargando || !sePuedeBuscar(estado)} onClick={() => buscar(res.frase, { ...estado, cambios })}>
                      Aplicar los filtros
                    </button>
                    {!sePuedeBuscar(estado) && <span className="gt-bp-gris">{estado.conPlan ? 'Añade un cargo, o un nivel con su sector u organización.' : 'Añade algún filtro.'}</span>}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="gt-bp-der">
            {cargando === 'buscar' ? (
              <Trabajando />
            ) : !res ? (
              <div className="gt-bp-vacio">
                <i className="ti ti-users" aria-hidden="true" />
                <b>{error || 'Aquí saldrán las personas'}</b>
                <span>{error ? 'Pulsa la flecha para volver a probar.' : 'Escribe a quién buscas: cargo, sector, zona u organización.'}</span>
              </div>
            ) : (
              <>
                <div className="gt-bp-barra">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <b style={{ fontSize: 15, fontWeight: 600 }}>{cuantas(visibles.length, 'persona', 'personas')}</b>
                    {res.hayMas && !soloCorreo && <span className="gt-bp-gris">de unas {Math.max(res.hay, todas.length).toLocaleString('es-ES')}</span>}
                    <button type="button" className="gt-bp-ib" aria-label="Página anterior" disabled={pag === 0} onClick={() => setPagina(pag - 1)}>
                      <i className="ti ti-chevron-left" aria-hidden="true" />
                    </button>
                    <span className="gt-bp-gris">Página {pag + 1} de {paginas}</span>
                    <button type="button" className="gt-bp-ib" aria-label="Página siguiente" disabled={pag >= paginas - 1} onClick={() => setPagina(pag + 1)}>
                      <i className="ti ti-chevron-right" aria-hidden="true" />
                    </button>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                    <Interruptor puesto={manual} onCambio={setManual}>Seleccionar manualmente</Interruptor>
                    <span className="gt-bp-seg" role="group" aria-label="Ver">
                      {[['personas', 'Personas'], ['organizacion', 'Por organización']].map(([v, t]) => (
                        <button key={v} type="button" aria-pressed={vista === v} onClick={() => { setVista(v); setPagina(0); }}>{t}</button>
                      ))}
                    </span>
                  </div>
                </div>
                {(error || res.avisos.length > 0) && (
                  <div className="gt-bp-aviso" role="status">{[error, ...res.avisos].filter(Boolean).join(' ')}</div>
                )}
                <div className="gt-bp-lista" ref={listaRef}>
                  {manual && enPagina.length > 0 && (
                    <label className="gt-bp-todas">
                      <input type="checkbox" checked={paginaEntera} onChange={(e) => marcar(enPagina, e.target.checked)} /> Elegir las de esta página
                    </label>
                  )}
                  {!manual && visibles.length > 0 && (
                    <label className="gt-bp-todas">
                      Elegir las primeras
                      <input className="gt-bp-in" style={{ width: 76 }} type="number" min={1} max={visibles.length} value={primeras == null ? visibles.length : primeras || ''} onChange={(e) => setPrimeras(Math.max(0, Math.floor(Number(e.target.value) || 0)))} />
                      de {visibles.length}
                    </label>
                  )}
                  {visibles.length === 0 && (
                    <div className="gt-bp-vacio">
                      <b>{soloCorreo && todas.length ? 'Nadie tiene correo todavía' : 'No ha salido nadie'}</b>
                      <span>{soloCorreo && todas.length ? 'Apaga «Solo con correo» para ver a las demás.' : 'Prueba a quitar algún filtro o a escribirlo de otra forma.'}</span>
                    </div>
                  )}
                  {vista === 'personas' ? (
                    <ul>{trozo.map(tarjeta)}</ul>
                  ) : (
                    trozo.map((g) => (
                      <section key={g.k}>
                        <h3 className="gt-bp-grupo">
                          <Logo p={g.personas.find((p) => p.web) || g.personas[0]} tam={30} />
                          <span>{g.nombre}</span>
                          <small>{cuantas(g.personas.length, 'persona', 'personas')}</small>
                        </h3>
                        <ul>{g.personas.map(tarjeta)}</ul>
                      </section>
                    ))
                  )}
                  {res.hayMas && pag === paginas - 1 && (
                    <button type="button" className="gt-bp-btn" style={{ alignSelf: 'center' }} disabled={!!cargando} onClick={traerMas}>
                      {cargando === 'mas' ? <><span className="gt-bp-giro" aria-hidden="true" /> Buscando más</> : 'Traer más personas'}
                    </button>
                  )}
                </div>
                {abierta && <Ficha key={claveDe(abierta)} p={abierta} foto={fotoDe(abierta)} onClose={() => setAbierta(null)} />}
              </>
            )}
          </div>
        </div>
        {res && cargando !== 'buscar' && (
          <footer>
            {res.dentro > 0 && res.filtros ? (
              <button type="button" className="gt-bp-btn" disabled={cambios.length > 0} title={cambios.length ? 'Aplica antes los filtros' : undefined} onClick={() => setGuardar({ modo: 'busqueda', ids: [], cuantos: res.dentro })}>
                Guardar esta búsqueda
              </button>
            ) : (
              <span />
            )}
            <div className="gt-bp-acc">
              <span className="gt-bp-gris" role="status">
                {[
                  elegidas.length ? cuantas(elegidas.length, 'elegida', 'elegidas') : 'Nadie elegido',
                  buscando ? `Buscando ${cuantas(buscando, 'correo', 'correos')}` : '',
                  noGuardables ? `${noGuardables} aún no se ${noGuardables === 1 ? 'puede' : 'pueden'} guardar: no ${noGuardables === 1 ? 'está' : 'están'} en el directorio` : '',
                ].filter(Boolean).join('. ')}
              </span>
              {buscando > 0 && (
                <button type="button" className="gt-bp-btn" onClick={detenerCorreos}>
                  <span className="gt-cuadro" aria-hidden="true" /> Detener
                </button>
              )}
              <button type="button" className="gt-bp-btn" disabled={!deGolpe} onClick={correosVarios}>
                {buscando ? <span className="gt-bp-giro" aria-hidden="true" /> : <i className="ti ti-mail" aria-hidden="true" />} {deGolpe ? `Buscar ${cuantas(deGolpe, 'correo', 'correos')}` : 'Buscar correos'}
              </button>
              <button type="button" className="gt-bp-btn ok" disabled={!guardables.length} onClick={() => setGuardar({ modo: 'seleccion', ids: guardables.map((p) => p.id), cuantos: guardables.length })}>
                <i className="ti ti-list-details" aria-hidden="true" /> {guardables.length ? `Guardar ${guardables.length} en una lista` : 'Guardar en una lista'}
              </button>
            </div>
          </footer>
        )}
      </div>
      {guardar && (
        <ModalGuardarLista
          modo={guardar.modo}
          cuantos={guardar.cuantos}
          filtros={res.filtros}
          consulta={res.frase}
          ids={guardar.ids}
          onClose={() => setGuardar(null)}
          onHecho={(id) => router.push(`/contactos/listas/${id}`)}
        />
      )}
    </div>
  );
}

const ESTILOS = `
.gt-bp { background: #fff; border-radius: 16px; width: 100%; max-width: 1400px; height: min(920px, 94vh); display: flex; flex-direction: column; overflow: hidden; color: #1a1a18; font-size: 14px; box-shadow: 0 20px 60px rgba(0,0,0,.25); }
.gt-bp *, .gt-bp *::before { box-sizing: border-box; }
.gt-bp > header { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 14px 12px 20px; border-bottom: 1px solid #e5e4de; }
.gt-bp h1 { margin: 0; font-size: 17px; font-weight: 600; }
.gt-bp-h2 { margin: 0; font-size: 14px; font-weight: 600; }
.gt-bp-cols { flex: 1; min-height: 0; display: flex; }
.gt-bp-izq { flex: 0 0 380px; border-right: 1px solid #e5e4de; overflow-y: auto; scrollbar-width: thin; }
.gt-bp-der { flex: 1; min-width: 0; display: flex; flex-direction: column; background: #faf9f5; position: relative; }
.gt-bp-caja { display: flex; align-items: flex-end; gap: 8px; border: 1px solid #dcdbd4; border-radius: 12px; padding: 10px 8px 8px 12px; }
.gt-bp-caja:focus-within { border-color: #8b8780; }
.gt-bp-caja textarea { flex: 1; min-width: 0; border: 0; outline: 0; resize: none; background: none; font: inherit; line-height: 1.5; color: inherit; padding: 0; }
.gt-bp-caja textarea::placeholder { color: #77736b; }
.gt-bp-caja button { width: 40px; height: 40px; border: 0; border-radius: 50%; background: #1a1a18; color: #fff; display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; font-size: 17px; }
.gt-bp-caja button:disabled:not(.activo) { background: #e4e2da; color: #77736b; cursor: default; }
.gt-bp-fl { border-top: 1px solid #e8e7e0; padding: 10px 16px; display: flex; flex-direction: column; gap: 8px; }
.gt-bp-ft { display: flex; align-items: center; gap: 8px; font-weight: 500; }
.gt-bp-ft > i, .gt-bp-int > i { font-size: 17px; color: #6b6862; }
.gt-bp-ib { width: 34px; height: 34px; border: 0; border-radius: 8px; background: none; color: #4b4843; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; font-size: 17px; }
.gt-bp-ib:hover:not(:disabled) { background: #efeee8; }
.gt-bp-ib:disabled, .gt-bp-txt:disabled, .gt-bp-ch:disabled { opacity: .45; cursor: default; }
.gt-bp-txt { border: 0; background: none; font: inherit; font-size: 13px; color: #5f5c55; cursor: pointer; min-height: 32px; padding: 0 4px; text-decoration: underline; text-underline-offset: 2px; }
.gt-bp-chs { display: flex; gap: 7px; flex-wrap: wrap; align-items: center; }
.gt-bp-ch { display: inline-flex; align-items: center; gap: 6px; min-height: 30px; max-width: 100%; padding: 4px 10px; border: 1px solid transparent; border-radius: 8px; background: #efeee8; color: #1a1a18; font: inherit; font-size: 13px; cursor: pointer; text-align: left; }
.gt-bp-ch span { min-width: 0; overflow-wrap: anywhere; }
.gt-bp-ch i { font-size: 12px; color: #6b6862; }
.gt-bp-ch.idea { background: #fff; border: 1px dashed #bdbab0; }
.gt-bp-in { width: 100%; min-width: 0; height: 36px; border: 1px solid #dcdbd4; border-radius: 9px; background: #fff; padding: 0 10px; font: inherit; font-size: 13.5px; color: inherit; }
.gt-bp-int { display: flex; align-items: center; gap: 9px; border: 0; background: none; padding: 4px 0; font: inherit; font-size: 13.5px; color: inherit; cursor: pointer; }
.gt-bp-fl .gt-bp-int { flex-direction: row; width: 100%; font-size: 14px; font-weight: 500; }
.gt-bp-fl .gt-bp-int .gt-bp-tg { order: 3; }
.gt-bp-tg { position: relative; width: 40px; height: 24px; border-radius: 12px; background: #8b8780; flex-shrink: 0; transition: background .15s; }
.gt-bp-tg::after { content: ""; position: absolute; left: 3px; top: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff; transition: transform .15s; }
.gt-bp-tg.on { background: #1a1a18; }
.gt-bp-tg.on::after { transform: translateX(16px); }
.gt-bp-aplicar { position: sticky; bottom: 0; background: #fff; border-top: 1px solid #e5e4de; padding: 12px 16px; display: flex; flex-direction: column; gap: 8px; }
.gt-bp-btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 36px; padding: 0 13px; border: 1px solid #dcdbd4; border-radius: 9px; background: #fff; color: #1a1a18; font: inherit; font-size: 13.5px; font-weight: 500; cursor: pointer; white-space: nowrap; text-decoration: none; }
.gt-bp-btn:hover:not(:disabled) { border-color: #8b8780; }
.gt-bp-btn.ok { background: #1a1a18; border-color: #1a1a18; color: #fff; }
.gt-bp-btn:disabled { background: #efeee8; border-color: #efeee8; color: #77736b; cursor: default; }
.gt-bp-gris { color: #5f5c55; font-size: 13px; line-height: 1.45; }
.gt-bp-barra { display: flex; align-items: center; justify-content: space-between; gap: 10px 16px; flex-wrap: wrap; padding: 12px 20px; }
.gt-bp-seg { display: inline-flex; border: 1px solid #dcdbd4; border-radius: 9px; overflow: hidden; background: #fff; }
.gt-bp-seg button { border: 0; background: none; font: inherit; font-size: 13px; color: #4b4843; padding: 0 12px; min-height: 34px; cursor: pointer; }
.gt-bp-seg button[aria-pressed="true"] { background: #1a1a18; color: #fff; font-weight: 600; }
.gt-bp-aviso { margin: 0 20px 10px; padding: 9px 12px; border: 1px solid #e0dfd8; border-radius: 9px; background: #fff; font-size: 13px; color: #3d3a35; line-height: 1.45; }
.gt-bp-lista { flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: thin; padding: 0 20px 20px; display: flex; flex-direction: column; gap: 10px; }
.gt-bp-lista ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.gt-bp-todas { display: flex; align-items: center; gap: 9px; font-size: 13px; color: #4b4843; padding: 2px 17px; }
.gt-bp input[type="checkbox"] { width: 17px; height: 17px; margin: 0; accent-color: #1a1a18; flex-shrink: 0; cursor: pointer; }
.gt-bp-cd { display: flex; align-items: center; gap: 14px; padding: 13px 16px; border: 1px solid #e0dfd8; border-radius: 12px; background: #fff; }
.gt-bp-cd.on { border-color: #1a1a18; }
.gt-bp-quien { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.gt-bp-nom { display: flex; align-items: center; gap: 3px 8px; flex-wrap: wrap; }
.gt-bp-nom button { border: 0; background: none; padding: 0; font: inherit; font-size: 15px; font-weight: 600; color: inherit; cursor: pointer; text-align: left; }
.gt-bp-nom button:hover { text-decoration: underline; text-underline-offset: 3px; }
.gt-bp-nom a { color: #4b4843; font-size: 18px; display: inline-flex; padding: 3px; }
.gt-bp-of { font-size: 12px; color: #4b4843; border: 1px solid #dcdbd4; border-radius: 6px; padding: 1px 7px; }
.gt-bp-cargo { font-size: 13.5px; color: #4b4843; line-height: 1.4; }
.gt-bp-org { display: flex; align-items: center; gap: 7px; font-size: 13px; color: #5f5c55; }
.gt-bp-ce { flex: 0 1 auto; max-width: 300px; min-width: 0; text-align: right; }
.gt-bp-correo { display: flex; flex-direction: column; gap: 2px; min-width: 0; font-size: 13px; }
.gt-bp-correo a { color: inherit; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gt-bp-giro { width: 16px; height: 16px; border-radius: 50%; border: 2px solid #ddd6fd; border-top-color: #6d5aef; animation: gt-bp-gira .7s linear infinite; flex-shrink: 0; display: inline-block; }
.gt-bp-giro.claro { width: 20px; height: 20px; border-color: rgba(255,255,255,.3); border-top-color: #fff; }
.gt-bp-brillo { background: linear-gradient(90deg, #5f5c55 30%, #b9aefb 50%, #5f5c55 70%) 0 0 / 250% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: gt-bp-pasa 1.6s linear infinite; }
.gt-bp-trab { flex: 1; min-height: 0; overflow: hidden; padding: 22px 20px; display: flex; flex-direction: column; gap: 20px; }
.gt-bp-cab-trab { display: flex; align-items: center; gap: 16px; }
.gt-bp-cab-trab b { display: block; font-size: 16px; font-weight: 600; animation: gt-bp-entra .35s ease-out; }
.gt-bp-cab-trab small { font-size: 13px; color: #5f5c55; }
.gt-bp-orbita { position: relative; width: 52px; height: 52px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; color: #6d5aef; font-size: 22px; }
.gt-bp-orbita::before { content: ""; position: absolute; inset: 0; border-radius: 50%; background: conic-gradient(from 0deg, rgba(109,90,239,0) 10%, #6d5aef 95%); -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 4px), #000 calc(100% - 3px)); mask: radial-gradient(farthest-side, transparent calc(100% - 4px), #000 calc(100% - 3px)); animation: gt-bp-gira 1s linear infinite; }
.gt-bp-orbita i { animation: gt-bp-late 1.6s ease-in-out infinite; }
.gt-bp-huecos { display: flex; flex-direction: column; gap: 10px; -webkit-mask: linear-gradient(#000 55%, transparent); mask: linear-gradient(#000 55%, transparent); }
.gt-bp-h { display: block; flex-shrink: 0; border-radius: 6px; background: linear-gradient(90deg, #efeee8 35%, #e3defc 50%, #efeee8 65%) 0 0 / 250% 100%; animation: gt-bp-pasa 1.6s linear infinite; animation-delay: calc(var(--n, 0) * .1s); }
.gt-bp-mas { appearance: none; height: 34px; padding: 0 30px 0 32px; align-self: flex-start; border: 1px solid #dcdbd4; border-radius: 9px; font: inherit; font-size: 13.5px; font-weight: 500; color: #1a1a18; cursor: pointer; background: #fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%231a1a18' stroke-width='1.6' stroke-linecap='round'%3E%3Cpath d='M8 3v10M3 8h10'/%3E%3C/svg%3E") 10px center no-repeat; }
@keyframes gt-bp-gira { to { transform: rotate(360deg); } }
@keyframes gt-bp-pasa { from { background-position: 125% 0; } to { background-position: -25% 0; } }
@keyframes gt-bp-late { 50% { transform: scale(.8); opacity: .6; } }
@keyframes gt-bp-entra { from { opacity: 0; transform: translateY(5px); } }
.gt-bp-correo small { color: #5f5c55; font-size: 12px; }
.gt-bp-grupo { display: flex; align-items: center; gap: 10px; margin: 10px 0 9px; font-size: 15px; font-weight: 600; }
.gt-bp-grupo small { font-size: 13px; font-weight: 400; color: #5f5c55; white-space: nowrap; }
.gt-bp-vacio { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 48px 24px; text-align: center; color: #5f5c55; font-size: 13.5px; }
.gt-bp-vacio b { color: #1a1a18; font-size: 15px; font-weight: 600; }
.gt-bp-vacio i { font-size: 28px; }
.gt-bp-vacio .spinner { margin: 0 auto 10px; }
.gt-bp-ficha { position: absolute; top: 0; right: 0; bottom: 0; width: min(400px, 100%); background: #fff; border-left: 1px solid #e0dfd8; box-shadow: -10px 0 30px rgba(26,26,24,.08); padding: 22px; overflow-y: auto; scrollbar-width: thin; display: flex; flex-direction: column; align-items: flex-start; gap: 14px; z-index: 2; }
.gt-bp-ficha-x { position: absolute; top: 12px; right: 12px; }
.gt-bp-ficha h2 { margin: 0 0 4px; font-size: 18px; font-weight: 600; }
.gt-bp-ficha p { margin: 0 0 4px; font-size: 13.5px; line-height: 1.45; }
.gt-bp-ficha .gt-bp-org { display: flex; margin: 8px 0; color: #1a1a18; }
.gt-bp-ficha section { width: 100%; border-top: 1px solid #e8e7e0; padding-top: 14px; }
.gt-bp-ficha h3 { margin: 0 0 8px; font-size: 13.5px; font-weight: 600; }
.gt-bp-ficha ol { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.gt-bp-ficha li { display: flex; flex-direction: column; gap: 2px; font-size: 13.5px; line-height: 1.4; }
.gt-bp-ficha li b { font-weight: 500; }
.gt-bp-ficha li span, .gt-bp-ficha li small { color: #5f5c55; font-size: 13px; }
.gt-bp-ficha .gt-bp-correo { max-width: 100%; }
.gt-bp > footer { display: flex; align-items: center; justify-content: space-between; gap: 10px 12px; flex-wrap: wrap; border-top: 1px solid #e5e4de; padding: 11px 20px; }
.gt-bp-acc { display: flex; align-items: center; justify-content: flex-end; gap: 10px; flex-wrap: wrap; }
.gt-bp button:focus-visible, .gt-bp a:focus-visible, .gt-bp input:focus-visible, .gt-bp select:focus-visible { outline: 2px solid #6d5aef; outline-offset: 2px; }
.gt-bp-plegar { display: none; }
@media (max-width: 1080px) { .gt-bp-izq { flex-basis: 320px; } }
@media (max-width: 860px) {
  .gt-bp { height: 96vh; }
  .gt-bp-cols { flex-direction: column; overflow-y: auto; }
  .gt-bp-izq { flex: none; border-right: 0; border-bottom: 1px solid #e5e4de; overflow: visible; }
  .gt-bp-der { flex: none; }
  .gt-bp-plegar { display: inline; }
  .gt-bp-pleg .gt-bp-fl, .gt-bp-pleg .gt-bp-txt:not(.gt-bp-plegar) { display: none; }
  .gt-bp-lista { overflow: visible; flex: none; }
  .gt-bp-cd { flex-wrap: wrap; }
  .gt-bp-ce { flex: 1 1 100%; max-width: 100%; text-align: left; padding-left: 31px; }
  .gt-bp-ficha { position: fixed; inset: 0; width: 100%; z-index: 1001; }
  .gt-bp > footer { padding: 10px 14px; }
  .gt-bp-acc { justify-content: flex-start; }
}
@media (prefers-reduced-motion: reduce) { .gt-bp-h, .gt-bp-brillo, .gt-bp-orbita i, .gt-bp-cab-trab b { animation: none; } .gt-bp-giro, .gt-bp-orbita::before { animation-duration: 2.5s; } .gt-bp-brillo { color: #5f5c55; background: none; } .gt-bp-tg, .gt-bp-tg::after { transition: none; } }
`;
