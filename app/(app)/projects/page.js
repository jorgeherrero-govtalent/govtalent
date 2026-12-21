'use client';

import CampoBusqueda from '@/components/CampoBusqueda';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { toast } from '@/lib/toast';
import UpgradeModal from '@/components/UpgradeModal';
import MapaActores from '@/components/MapaActores';
import AsuntosProyecto from '@/components/AsuntosProyecto';
import CambiarProyecto from '@/components/CambiarProyecto';
import ActorAvatar from '@/components/ActorAvatar';
import ProyectoDemo from '@/components/ProyectoDemo';
import ClienteSelector from '@/components/proyectos/ClienteSelector';
import NuevoProyectoModal from '@/components/proyectos/NuevoProyectoModal';
import ExportarDossier from '@/components/proyectos/ExportarDossier';
import NovedadesProyecto, { fechaCorta } from '@/components/proyectos/NovedadesProyecto';
import { LosQueMasPesan, TablaActores, useActoresProyecto } from '@/components/proyectos/ActoresProyecto';
import { PROYECTOS_VISIBLES, limiteProyectos, puedeCrearProyecto, tieneProyectos, upsellProyectos, veProyectos } from '@/lib/proyectos';

/**
 * Proyectos.
 *
 * Dos pantallas en una ruta:
 *   /projects           → el índice, una tabla con buscador
 *   /projects?p=<id>    → la ficha del proyecto
 *
 * Rediseño del 21-12-2026: Proyectos deja de ser un espacio de trabajo
 * con editor (briefing, registro, documentos) y pasa a juntar lo que solo
 * GovTalent tiene (el asunto, quién decide, sus contactos del directorio
 * y las novedades) para exportarlo como dossier a Word o PowerPoint. Las
 * consultoras trabajan con sus propias herramientas (Google, Microsoft).
 * Los datos de briefing, registro y documentos se conservan en la base
 * de datos; solo dejan de enseñarse aquí.
 *
 * Va en la misma ruta y no en /projects/[id] para que cambiar de
 * proyecto no recargue la página, manteniendo la URL compartible.
 *
 * Free ve el proyecto de ejemplo y el modal de Pro; cualquier clic en la
 * zona de contenido lo abre.
 *
 * Estilos: clases pj- en app/globals.css. Morado #6d5aef (btn-ai).
 */


const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function haceCuanto(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const min = Math.floor((Date.now() - d.getTime()) / 60000);
  if (min < 60) return 'hace un momento';
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const dias = Math.floor(h / 24);
  if (dias === 1) return 'ayer';
  if (dias < 30) return `hace ${dias} días`;
  return `${d.getDate()} ${MESES[d.getMonth()]}`;
}

// Un proyecto arranca desde un ASUNTO, no desde una persona: quien
// decide es un actor del mapa, no el objeto del trabajo. Por eso el
// arranque solo ofrece los cinco tipos regulatorios y deja fuera
// diputados, comisarios, comisiones y grupos.
const TIPOS_ARRANQUE = {
  ley: ['Congreso, proyecto de ley', 'ti-file-text'],
  actividad: ['Congreso, actividad parlamentaria', 'ti-file-text'],
  expediente: ['Comisión Europea, expediente', 'ti-file-text'],
  procedimiento: ['Parlamento Europeo, procedimiento', 'ti-gavel'],
  // Una consulta con plazo de alegaciones abierto es el caso más claro de
  // asunto sobre el que se abre un proyecto: hay una fecha y hay algo que
  // presentar. Faltaba aquí, así que no se podían arrancar proyectos desde
  // ellas aunque el seguimiento sí existiera.
  consulta: ['Ministerios, consulta pública', 'ti-message-2'],
  boe: ['BOE', 'ti-news'],
};

const DEMO_LISTA = [
  { id: 'demo-1', name: 'Ley de gobernanza de la IA', objetivo: 'Congreso, fase de enmiendas' },
  { id: 'demo-2', name: 'Movilidad sostenible', objetivo: 'Trasposición, sin plazo abierto' },
];

export default function ProjectsPage() {
  // Oculto de momento (lib/proyectos.js): /projects lleva al inicio.
  if (!PROYECTOS_VISIBLES) return <AlInicio />;
  return (
    <Suspense
      fallback={
        <div className="sec">
          <div className="spinner"></div>
        </div>
      }
    >
      <Proyectos />
    </Suspense>
  );
}

function AlInicio() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/');
  }, [router]);
  return null;
}

function Proyectos() {
  const supabase = createClient();
  const router = useRouter();
  const params = useSearchParams();
  const abiertoId = params.get('p');

  const [cargando, setCargando] = useState(true);
  const [user, setUser] = useState(null);
  const [orgId, setOrgId] = useState(null);
  const [proyectos, setProyectos] = useState([]);
  const [datos, setDatos] = useState({});
  const [modalUpsell, setModalUpsell] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [nuevo, setNuevo] = useState(false);
  const [menu, setMenu] = useState(null);
  const [renombrando, setRenombrando] = useState(null);
  const [confirmarBorrado, setConfirmarBorrado] = useState(null);
  const [clientes, setClientes] = useState([]);
  const [exportando, setExportando] = useState(false);
  const [atajo, setAtajo] = useState(null);

  // «Nuevo proyecto» de la barra de la home llega con ?nuevo=1.
  useEffect(() => {
    if (params.get('nuevo') === '1') setNuevo(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Los proyectos reales se enseñan a quien tiene el plan y también a
  // quien ya tiene alguno (creado desde su asistente, MCP).
  const esPro = veProyectos(user, proyectos.length);

  const cargar = useCallback(async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth?.user) {
      setCargando(false);
      return;
    }

    // Basic y Professional (sql/156) no ponen users.plan = 'pro': el
    // nivel sale de nivel_avisos, que los cuenta.
    const [{ data: perfil }, { data: nivel }, { data: miembro }] = await Promise.all([
      supabase.from('users').select('id, plan').eq('id', auth.user.id).single(),
      supabase.rpc('nivel_avisos'),
      supabase.from('organization_members').select('organization_id').eq('user_id', auth.user.id).order('created_at').limit(1),
    ]);
    const yo = perfil ? { ...perfil, plan: nivel === 'pro' ? 'pro' : perfil.plan } : null;
    setUser(yo);
    setOrgId(miembro?.[0]?.organization_id || null);

    if (yo?.plan !== 'pro') {
      setCargando(false);
      setModalUpsell(true);
      return;
    }

    const { data, error } = await supabase
      .from('projects')
      .select('id, name, description, objetivo, orden, updated_at, client_id')
      .eq('user_id', auth.user.id)
      .eq('archived', false)
      .order('updated_at', { ascending: false });

    if (error) {
      toast('No se han podido cargar tus proyectos');
      setCargando(false);
      return;
    }

    const ids = (data || []).map((p) => p.id);
    const acc = {};
    for (const id of ids) acc[id] = { actores: 0, decisivos: 0, asunto: null, asuntos: 0, novedades: 0, caras: [], hito: null, todas: [] };

    // Consultas agregadas, no una por proyecto.
    if (ids.length) {
      const hoy = new Date().toISOString().slice(0, 10);
      const [{ data: items }, { data: actores }, { data: eventos }, { data: acciones }] = await Promise.all([
        supabase.from('project_items').select('project_id, etiqueta, created_at').in('project_id', ids).order('created_at'),
        supabase
          .from('project_actors')
          .select('project_id, nombre, kind, ref_id, imagen, es_propio, influencia')
          .in('project_id', ids)
          .order('created_at'),
        supabase.from('project_events').select('project_id, estado').in('project_id', ids),
        supabase
          .from('project_actions')
          .select('project_id, titulo, fecha, estado')
          .in('project_id', ids)
          .gte('fecha', hoy)
          .order('fecha'),
      ]);
      for (const it of items || []) {
        const d = acc[it.project_id];
        d.asuntos += 1;
        if (!d.asunto) d.asunto = it.etiqueta;
      }
      for (const a of actores || []) {
        const d = acc[a.project_id];
        d.actores += 1;
        if ((Number(a.influencia) || 50) >= 66) d.decisivos += 1;
        d.todas.push(a);
      }
      for (const id of ids) {
        const d = acc[id];
        d.caras = [...d.todas].sort((a, b) => (b.imagen ? 1 : 0) - (a.imagen ? 1 : 0)).slice(0, 3);
        delete d.todas;
      }
      for (const e of eventos || []) if (e.estado === 'nuevo') acc[e.project_id].novedades += 1;
      for (const a of acciones || []) {
        const d = acc[a.project_id];
        if (!d.hito && a.estado !== 'hecha' && a.estado !== 'completada') d.hito = { titulo: a.titulo, fecha: a.fecha };
      }
    }

    setDatos(acc);
    setProyectos(data || []);

    // Los clientes de la organización y los propios (sql/157). Solo los
    // activos: los archivados siguen en proyectos antiguos.
    const { data: cls } = await supabase.from('clients').select('id, nombre').eq('activo', true).order('nombre');
    setClientes(cls || []);

    setCargando(false);
  }, [supabase]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useEffect(() => {
    if (!menu) return;
    const cerrar = () => setMenu(null);
    window.addEventListener('click', cerrar);
    return () => window.removeEventListener('click', cerrar);
  }, [menu]);

  const lista = esPro ? proyectos : DEMO_LISTA;
  const abierto = lista.find((p) => p.id === abiertoId) || (!esPro ? DEMO_LISTA[0] : null);

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return proyectos;
    return proyectos.filter((p) => {
      const cli = clientes.find((c) => c.id === p.client_id)?.nombre || '';
      const asunto = datos[p.id]?.asunto || '';
      return `${p.name} ${p.objetivo || ''} ${cli} ${asunto}`.toLowerCase().includes(q);
    });
  }, [proyectos, busqueda, clientes, datos]);

  function abrir(id) {
    router.replace(`/projects?p=${id}`, { scroll: false });
  }

  function abrirNuevo() {
    if (!tieneProyectos(user)) {
      setModalUpsell(true);
      return;
    }
    if (!puedeCrearProyecto(user, proyectos.length)) {
      toast(`Has llegado al máximo de ${limiteProyectos()} proyectos`);
      return;
    }
    setNuevo(true);
  }

  // Desde el modal: nombre, asunto (de lo que sigues) y cliente.
  async function crear({ nombre, asunto, clientId }) {
    const { data, error } = await supabase
      .from('projects')
      .insert({ user_id: user.id, created_by: user.id, name: nombre, client_id: clientId || null })
      .select('id, name, description, objetivo, orden, updated_at, client_id')
      .single();
    if (error) {
      toast('No se ha podido crear el proyecto');
      return false;
    }
    let asuntos = 0;
    if (asunto) {
      const { error: e2 } = await supabase
        .from('project_items')
        .insert({ project_id: data.id, kind: asunto.kind, ref_id: asunto.ref_id, etiqueta: asunto.label });
      if (e2) toast('El proyecto se ha creado, pero el asunto no se ha añadido');
      else asuntos = 1;
    }
    setProyectos((prev) => [data, ...prev]);
    setDatos((prev) => ({
      ...prev,
      [data.id]: { actores: 0, decisivos: 0, asunto: asuntos ? asunto.label : null, asuntos, novedades: 0, caras: [], hito: null },
    }));
    abrir(data.id);
    return true;
  }

  async function renombrar(id, texto) {
    const t = texto.trim();
    setRenombrando(null);
    if (!t) return;
    setProyectos((prev) => prev.map((p) => (p.id === id ? { ...p, name: t } : p)));
    const { error } = await supabase.from('projects').update({ name: t }).eq('id', id);
    if (error) toast('No se ha podido renombrar');
  }

  async function archivar(id) {
    setProyectos((prev) => prev.filter((p) => p.id !== id));
    if (abiertoId === id) router.replace('/projects', { scroll: false });
    const { error } = await supabase.from('projects').update({ archived: true }).eq('id', id);
    if (error) toast('No se ha podido archivar');
  }

  async function eliminar(id) {
    setConfirmarBorrado(null);
    setProyectos((prev) => prev.filter((p) => p.id !== id));
    if (abiertoId === id) router.replace('/projects', { scroll: false });
    const { error } = await supabase.from('projects').delete().eq('id', id);
    if (error) toast('No se ha podido eliminar');
  }

  async function guardarCliente(id) {
    const valor = id || null;
    setProyectos((prev) => prev.map((p) => (p.id === abierto.id ? { ...p, client_id: valor } : p)));
    const { error } = await supabase.from('projects').update({ client_id: valor }).eq('id', abierto.id);
    if (error) toast('No se ha podido guardar el cliente');
  }

  async function guardarObjetivo(texto) {
    if (!abierto || !esPro) return;
    const v = texto.trim();
    if (v === (abierto.objetivo || '')) return;
    setProyectos((prev) => prev.map((p) => (p.id === abierto.id ? { ...p, objetivo: v || null } : p)));
    const { error } = await supabase.from('projects').update({ objetivo: v || null }).eq('id', abierto.id);
    if (error) toast('No se ha podido guardar el objetivo');
  }

  const anadirCliente = (c) => setClientes((prev) => [...prev, c].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));

  if (cargando) {
    return (
      <div className="sec">
        <div className="spinner"></div>
      </div>
    );
  }

  const modalNuevo = nuevo && user && (
    <NuevoProyectoModal
      tipos={TIPOS_ARRANQUE}
      clientes={clientes}
      userId={user.id}
      organizationId={orgId}
      onClienteCreado={anadirCliente}
      onCrear={crear}
      onClose={() => setNuevo(false)}
    />
  );

  // =====================================================================
  // ÍNDICE (maqueta «Listado», 21-12-2026)
  // =====================================================================
  if (esPro && !abierto) {
    return (
      <div className="sec pj-sec">
        <div className="pj-cab">
          <div>
            <h1>Proyectos</h1>
            <p>Cada proyecto junta un asunto, quién decide y sus contactos. Expórtalo como dossier cuando lo necesites.</p>
          </div>
          <button className="btn-ai" onClick={abrirNuevo}>
            <i className="ti ti-plus"></i> Nuevo proyecto
          </button>
        </div>

        {proyectos.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <CampoBusqueda
              estilo={{ width: '100%' }}
              atajo={false}
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por proyecto, cliente o asunto"
            />
          </div>
        )}

        {proyectos.length === 0 && (
          <div className="pj-card pj-vacio-grande">
            <h2>Empieza tu primer proyecto</h2>
            <p>
              Elige un asunto que sigues y para quién trabajas. Añade a quien decide desde el directorio y exporta el
              dossier a Word o PowerPoint cuando lo necesites.
            </p>
            <button className="btn-ai" onClick={abrirNuevo}>
              <i className="ti ti-plus"></i> Nuevo proyecto
            </button>
          </div>
        )}

        {visibles.length === 0 && proyectos.length > 0 && (
          <p className="pj-vacio" style={{ textAlign: 'center', padding: '20px 0' }}>
            Ningún proyecto coincide con «{busqueda}».
          </p>
        )}

        {visibles.length > 0 && (
          <div className="pj-card pj-lista">
            <table className="pj-tabla pj-tabla-lista">
              <thead>
                <tr>
                  <th scope="col">Proyecto</th>
                  <th scope="col">Asunto</th>
                  <th scope="col">Próximo hito</th>
                  <th scope="col">Actores</th>
                  <th scope="col">Quién decide</th>
                  <th scope="col" style={{ textAlign: 'right' }}>
                    Actualizado
                  </th>
                  <th scope="col">
                    <span className="sr-only">Opciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((p) => {
                  const d = datos[p.id] || { actores: 0, decisivos: 0, asunto: null, asuntos: 0, caras: [], hito: null };
                  const cli = clientes.find((c) => c.id === p.client_id)?.nombre;
                  return (
                    <tr key={p.id} className="pj-fila" onClick={() => renombrando !== p.id && abrir(p.id)}>
                      <td>
                        {renombrando === p.id ? (
                          <input
                            autoFocus
                            className="pj-input"
                            defaultValue={p.name}
                            maxLength={140}
                            onClick={(e) => e.stopPropagation()}
                            onBlur={(e) => renombrar(p.id, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') renombrar(p.id, e.target.value);
                              if (e.key === 'Escape') setRenombrando(null);
                            }}
                          />
                        ) : (
                          <button
                            type="button"
                            className="pj-nombre"
                            onClick={(e) => {
                              e.stopPropagation();
                              abrir(p.id);
                            }}
                          >
                            {p.name}
                          </button>
                        )}
                        {cli && <span className="pj-sub">{cli}</span>}
                      </td>
                      <td className="pj-gris">
                        {d.asunto || <span style={{ color: '#a8a49c' }}>Sin asunto</span>}
                        {d.asuntos > 1 && <span className="pj-mas"> y {d.asuntos - 1} más</span>}
                      </td>
                      <td>
                        {d.hito ? (
                          <span className="pj-hito">
                            <i className="ti ti-calendar" aria-hidden="true"></i>
                            <b>{fechaCorta(`${d.hito.fecha}T12:00:00`)}</b>
                            <span>{d.hito.titulo}</span>
                          </span>
                        ) : (
                          <span style={{ color: '#a8a49c' }}>Sin fecha</span>
                        )}
                      </td>
                      <td>
                        <span className="pj-caras">
                          {d.caras.map((a, i) => (
                            <span key={i} className="pj-cara">
                              <ActorAvatar actor={a} size={26} />
                            </span>
                          ))}
                          <span className="pj-gris" style={{ marginLeft: d.caras.length ? 8 : 0 }}>
                            {d.actores} {d.actores === 1 ? 'actor' : 'actores'}
                          </span>
                        </span>
                      </td>
                      <td>
                        <span className="pj-decisivos">
                          {d.decisivos} {d.decisivos === 1 ? 'decisivo' : 'decisivos'}
                        </span>
                      </td>
                      <td className="pj-gris" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {haceCuanto(p.updated_at)}
                      </td>
                      <td style={{ position: 'relative', width: 40 }}>
                        <button
                          type="button"
                          className="pj-menu-btn"
                          aria-label={`Opciones de ${p.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenu(menu === p.id ? null : p.id);
                          }}
                        >
                          <i className="ti ti-dots"></i>
                        </button>
                        {menu === p.id && (
                          <div className="pj-menu" onClick={(e) => e.stopPropagation()}>
                            <button type="button" onClick={() => { setMenu(null); setRenombrando(p.id); }}>
                              Renombrar
                            </button>
                            <button type="button" onClick={() => { setMenu(null); archivar(p.id); }}>
                              Archivar
                            </button>
                            <button type="button" className="sep" onClick={() => { setMenu(null); setConfirmarBorrado(p); }}>
                              Eliminar
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {confirmarBorrado && (
          <div className="modal-ov on" onClick={(e) => e.target === e.currentTarget && setConfirmarBorrado(null)}>
            <div className="modal-box" style={{ maxWidth: 420 }}>
              <div className="modal-head">
                <h2>Eliminar el proyecto</h2>
                <div className="modal-x" onClick={() => setConfirmarBorrado(null)}>
                  <i className="ti ti-x"></i>
                </div>
              </div>
              <p style={{ fontSize: 13, color: '#555', lineHeight: 1.65 }}>
                Se borran «{confirmarBorrado.name}» y su mapa de actores. Los asuntos que sigues no se ven afectados. No se
                puede deshacer.
              </p>
              <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                <button className="btn-o" onClick={() => setConfirmarBorrado(null)}>
                  Cancelar
                </button>
                <button className="btn-ai" onClick={() => eliminar(confirmarBorrado.id)}>
                  Eliminar
                </button>
              </div>
            </div>
          </div>
        )}

        {modalNuevo}
        {modalUpsell && <UpgradeModal {...upsellProyectos()} onClose={() => setModalUpsell(false)} />}
      </div>
    );
  }

  // =====================================================================
  // FICHA DEL PROYECTO (maqueta «Ficha», 21-12-2026)
  // =====================================================================
  if (!esPro) {
    return (
      <div className="sec" style={{ maxWidth: 1180 }}>
        <div className="pj-cab">
          <div>
            <h1 style={{ fontSize: 19 }}>Tu espacio para preparar asuntos públicos</h1>
            <p>Un proyecto de ejemplo, con datos de muestra</p>
          </div>
          <button className="btn-ai" onClick={() => setModalUpsell(true)}>
            <i className="ti ti-plus"></i> Crear proyecto
          </button>
        </div>
        <div onClick={() => setModalUpsell(true)}>
          <ProyectoDemo />
        </div>
        {modalUpsell && <UpgradeModal {...upsellProyectos()} onClose={() => setModalUpsell(false)} />}
      </div>
    );
  }

  return (
    <FichaProyecto
      key={abierto.id}
      proyecto={abierto}
      proyectos={proyectos}
      datos={datos}
      user={user}
      orgId={orgId}
      clientes={clientes}
      onClienteCreado={anadirCliente}
      onCliente={guardarCliente}
      onObjetivo={guardarObjetivo}
      onAbrir={abrir}
      onNuevo={abrirNuevo}
      onVerTodos={() => router.replace('/projects', { scroll: false })}
      exportando={exportando}
      setExportando={setExportando}
      atajo={atajo}
      setAtajo={setAtajo}
      modalNuevo={modalNuevo}
    />
  );
}

// El alto justo para el texto, como el cuadro de escribir de un chat.
function ajustarAlto(el) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
}

function FichaProyecto({
  proyecto,
  proyectos,
  datos,
  user,
  orgId,
  clientes,
  onClienteCreado,
  onCliente,
  onObjetivo,
  onAbrir,
  onNuevo,
  onVerTodos,
  exportando,
  setExportando,
  atajo,
  setAtajo,
  modalNuevo,
}) {
  const { actores, setActores, contactos } = useActoresProyecto(proyecto.id);
  const [novedades, setNovedades] = useState([]);
  const [verTodos, setVerTodos] = useState(false);
  const d = datos[proyecto.id] || {};
  const cliente = clientes.find((c) => c.id === proyecto.client_id)?.nombre || null;

  async function exportar(formato, incluir) {
    const { exportarWord, exportarPowerPoint } = await import('@/lib/dossier');
    const supabase = createClient();
    const { data: items } = await supabase.from('project_items').select('etiqueta').eq('project_id', proyecto.id).order('created_at');
    const ordenados = [...(actores || [])].sort((a, b) => (Number(b.influencia) || 50) - (Number(a.influencia) || 50));
    const datosDossier = {
      titulo: proyecto.name,
      cliente,
      objetivo: proyecto.objetivo || '',
      asuntos: (items || []).map((i) => i.etiqueta).filter(Boolean),
      hito: d.hito ? `${d.hito.titulo}, ${fechaCorta(`${d.hito.fecha}T12:00:00`)}` : null,
      actores: ordenados.map((a) => ({
        nombre: a.nombre,
        descripcion: a.descripcion,
        posicion: a.posicion,
        influencia: a.influencia,
        nota: a.proxima_accion,
        contacto: contactos[a.id] || null,
      })),
      novedades: novedades.map((n) => ({ fecha: fechaCorta(n.occurred_at), titulo: n.title })),
      incluir,
    };
    if (formato === 'pptx') await exportarPowerPoint(datosDossier);
    else await exportarWord(datosDossier);
  }

  return (
    <div className="sec pj-sec" style={{ maxWidth: 1180 }}>
      <div className="pj-ficha-cab">
        <div style={{ minWidth: 0, flex: 1 }}>
          <CambiarProyecto
            proyectos={proyectos}
            actual={proyecto}
            novedades={Object.fromEntries(Object.entries(datos).map(([k, v]) => [k, v.novedades]))}
            onElegir={onAbrir}
            onNuevo={onNuevo}
            onVerTodos={onVerTodos}
          />
          <div className="pj-ficha-meta">
            <ClienteSelector
              variante="chip"
              clientes={clientes}
              valor={proyecto.client_id}
              onCambiar={onCliente}
              onCreado={onClienteCreado}
              userId={user.id}
              organizationId={orgId}
            />
            {/* Crece hacia abajo al escribir, como el cuadro de un chat: se
                lee entero sin barra de scroll ni texto cortado. */}
            <textarea
              ref={ajustarAlto}
              rows={1}
              className="pj-objetivo"
              defaultValue={proyecto.objetivo || ''}
              placeholder="Objetivo: qué quieres conseguir con este asunto"
              aria-label="Objetivo del proyecto"
              maxLength={1500}
              onInput={(e) => ajustarAlto(e.currentTarget)}
              onBlur={(e) => onObjetivo(e.target.value)}
            />
          </div>
        </div>
        <button className="btn-ai" onClick={() => setExportando(true)}>
          <i className="ti ti-download"></i> Exportar dossier
        </button>
      </div>

      <section className="pj-card">
        <div className="pj-card-cab">
          <h2>Tramitación</h2>
          {d.hito && (
            <span className="pj-hito">
              <i className="ti ti-calendar" aria-hidden="true"></i>
              Próximo hito: <b>{d.hito.titulo}, {fechaCorta(`${d.hito.fecha}T12:00:00`)}</b>
            </span>
          )}
        </div>
        <AsuntosProyecto
          projectId={proyecto.id}
          userId={user.id}
          abrirBuscador={atajo === 'asunto'}
          onCerrarBuscador={() => setAtajo(null)}
        />
      </section>

      <div className="pj-fila-2">
        <section className="pj-card pj-mapa">
          <div className="pj-card-cab">
            <h2>Quién decide</h2>
            <span className="pj-leyenda">
              <span><i style={{ background: '#6d5aef' }}></i>A favor</span>
              <span><i style={{ background: '#a8a49c' }}></i>Neutral</span>
              <span><i style={{ background: '#d97706' }}></i>En contra</span>
            </span>
          </div>
          <MapaActores projectId={proyecto.id} />
        </section>
        <LosQueMasPesan actores={actores} contactos={contactos} onVerTodos={() => setVerTodos(true)} />
      </div>

      <div className="pj-fila-2">
        <section className="pj-card pj-actores" id="actores">
          <div className="pj-card-cab">
            <h2>Actores</h2>
            <span className="pj-gris">Añádelos desde el mapa</span>
          </div>
          <TablaActores actores={actores} setActores={setActores} contactos={contactos} limite={verTodos ? null : 8} />
          {!verTodos && (actores || []).length > 8 && (
            <button type="button" className="pj-link" style={{ marginTop: 10 }} onClick={() => setVerTodos(true)}>
              Ver los {actores.length}
            </button>
          )}
        </section>
        <NovedadesProyecto projectId={proyecto.id} onCargadas={setNovedades} />
      </div>

      {exportando && (
        <ExportarDossier titulo={proyecto.name} cliente={cliente} onExportar={exportar} onClose={() => setExportando(false)} />
      )}
      {modalNuevo}
    </div>
  );
}
