'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ROL_ETIQUETA } from '@/lib/careers/config';
import { api } from '../_lib/cliente';
import Modal from './Modal';

/**
 * Perfil del candidato. Con editable, es «Mi perfil» (propuesta A); sin
 * él, la ficha que ven el administrador y la empresa, con la columna
 * derecha que les pasa la página (fase, matching, contacto, comentarios).
 */

const NIVELES = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'Nativo'];

function anio(d) {
  return d ? String(d).slice(0, 4) : '';
}
function periodo(a, b) {
  if (!a && !b) return '';
  return `${anio(a)} — ${b ? anio(b) : 'hoy'}`;
}

export function porcentajePerfil(p) {
  const u = p.usuario || {};
  const pasos = [
    u.first_name && u.last_name,
    u.professional_title,
    p.candidato?.bio,
    p.candidato?.cv_url,
    p.experiencia.length > 0,
    p.formacion.length > 0 || p.miembro?.programa,
    p.idiomas.length > 0,
    u.phone || p.candidato?.linkedin_url || u.linkedin_url,
  ];
  return Math.round((pasos.filter(Boolean).length / pasos.length) * 100);
}

export function CabeceraPerfil({ perfil, acciones, volver, editable = false }) {
  const u = perfil.usuario;
  const nombre = [u.first_name, u.last_name].filter(Boolean).join(' ');
  const programa = perfil.miembro?.programa
    ? `${perfil.miembro.programa}, AP institute | Universidad Nebrija${perfil.miembro.promocion ? `, ${perfil.miembro.promocion}` : ''}`
    : null;
  return (
    <div style={{ padding: '8px 0 32px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 24 }}>
      {volver}
      <Foto usuario={u} editable={editable} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flexGrow: 1, minWidth: 0 }}>
        <h1 style={{ color: '#fff', fontSize: 32 }}>{nombre || u.email}</h1>
        {(u.professional_title || u.location) && (
          <span className="apc-light" style={{ fontSize: 15, color: 'var(--pale)' }}>
            {[u.professional_title, u.location].filter(Boolean).join('. ')}
          </span>
        )}
        {programa && <span style={{ fontSize: 13, color: 'var(--soft)' }}>{programa}</span>}
      </div>
      {acciones}
    </div>
  );
}

function Seccion({ titulo, onAnadir, children }) {
  return (
    <section style={{ display: 'flex', flexDirection: 'column' }}>
      <div className="apc-cab-seccion">
        <span className="apc-lab">{titulo}</span>
        {onAnadir && (
          <button type="button" className="apc-enlace" style={{ fontSize: 13 }} onClick={onAnadir}>Añadir</button>
        )}
      </div>
      {children}
    </section>
  );
}

function Item({ periodoTxt, titulo, detalle, onEditar }) {
  return (
    <div className="apc-fila">
      <span className="apc-light" style={{ flex: '0 0 140px', fontSize: 13 }}>{periodoTxt}</span>
      <div style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span className="apc-ink" style={{ fontSize: 15, fontWeight: 500 }}>{titulo}</span>
        {detalle && <span className="apc-light" style={{ fontSize: 13, whiteSpace: 'pre-line' }}>{detalle}</span>}
      </div>
      {onEditar && (
        <button type="button" className="apc-enlace" style={{ fontSize: 13, alignSelf: 'flex-start' }} onClick={onEditar}>Editar</button>
      )}
    </div>
  );
}

export default function PerfilFicha({ perfil, editable = false, aside }) {
  const router = useRouter();
  const [editando, setEditando] = useState(null); // { tabla, item }
  const [bio, setBio] = useState(null);
  const p = perfil;

  const vacio = (txt) => <p className="apc-light apc-vacio" style={{ padding: '16px 0', fontSize: 13 }}>{txt}</p>;

  return (
    <main className="apc-wrap" style={{ padding: '36px 32px 56px', display: 'flex', flexWrap: 'wrap', gap: 48 }}>
      <div style={{ flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 36 }}>
        <Seccion titulo="Sobre mí" onAnadir={editable ? () => setBio(p.candidato?.bio || '') : null}>
          {p.candidato?.bio ? (
            <p className="apc-light" style={{ fontSize: 15, lineHeight: 1.7, paddingTop: 14, whiteSpace: 'pre-line' }}>{p.candidato.bio}</p>
          ) : (
            vacio(editable ? 'Cuenta en unas líneas quién eres y qué buscas.' : 'Sin resumen.')
          )}
        </Seccion>

        <Seccion titulo="Experiencia" onAnadir={editable ? () => setEditando({ tabla: 'experiences', item: {} }) : null}>
          {p.experiencia.length === 0 && vacio('Sin experiencia añadida.')}
          {p.experiencia.map((e) => (
            <Item
              key={e.id}
              periodoTxt={periodo(e.start_date, e.end_date)}
              titulo={e.title}
              detalle={[e.organization_name, e.location].filter(Boolean).join(', ') + (e.description ? `\n${e.description}` : '')}
              onEditar={editable ? () => setEditando({ tabla: 'experiences', item: e }) : null}
            />
          ))}
        </Seccion>

        <Seccion titulo="Formación" onAnadir={editable ? () => setEditando({ tabla: 'education', item: {} }) : null}>
          {p.miembro?.programa && (
            <Item
              periodoTxt={p.miembro.promocion || ''}
              titulo={p.miembro.programa}
              detalle={`AP institute | Universidad Nebrija. ${ROL_ETIQUETA[p.miembro.rol] || ''} verificado por AP institute`}
            />
          )}
          {p.formacion.length === 0 && !p.miembro?.programa && vacio('Sin formación añadida.')}
          {p.formacion.map((e) => (
            <Item
              key={e.id}
              periodoTxt={periodo(e.start_date, e.end_date)}
              titulo={e.degree}
              detalle={e.institution}
              onEditar={editable ? () => setEditando({ tabla: 'education', item: e }) : null}
            />
          ))}
        </Seccion>

        <Seccion titulo="Idiomas" onAnadir={editable ? () => setEditando({ tabla: 'languages', item: {} }) : null}>
          {p.idiomas.length === 0 && vacio('Sin idiomas añadidos.')}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', columnGap: 32 }}>
            {p.idiomas.map((l) => (
              <div key={l.id} className="apc-kv">
                <span>{l.language_name}</span>
                <span>
                  {l.proficiency || ''}
                  {editable && (
                    <button type="button" className="apc-enlace" style={{ fontSize: 13, marginLeft: 12 }} onClick={() => setEditando({ tabla: 'languages', item: l })}>
                      Editar
                    </button>
                  )}
                </span>
              </div>
            ))}
          </div>
        </Seccion>
      </div>

      <aside style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 28 }}>{aside}</aside>

      {editando && (
        <EditarItem
          tabla={editando.tabla}
          item={editando.item}
          onCerrar={() => setEditando(null)}
          onHecho={() => {
            setEditando(null);
            router.refresh();
          }}
        />
      )}
      {bio !== null && (
        <Modal etiqueta="Mi perfil" titulo="Sobre mí" onCerrar={() => setBio(null)}>
          <GuardarTexto
            valor={bio}
            onCancelar={() => setBio(null)}
            onGuardar={async (texto) => {
              await api('/perfil', { method: 'PATCH', body: { bio: texto } });
              setBio(null);
              router.refresh();
            }}
          />
        </Modal>
      )}
    </main>
  );
}

function GuardarTexto({ valor, onGuardar, onCancelar }) {
  const [t, setT] = useState(valor);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  return (
    <>
      <label className="apc-campo">
        Resumen profesional
        <textarea rows={7} value={t} onChange={(e) => setT(e.target.value)} maxLength={2000} />
      </label>
      {error && <div className="apc-error">{error}</div>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <button type="button" className="apc-btn-sec" onClick={onCancelar}>Cancelar</button>
        <button
          type="button"
          className="apc-btn"
          disabled={enviando}
          onClick={async () => {
            setEnviando(true);
            try {
              await onGuardar(t);
            } catch (e) {
              setError(e.message);
              setEnviando(false);
            }
          }}
        >
          Guardar
        </button>
      </div>
    </>
  );
}

const FORMULARIOS = {
  experiences: {
    titulo: 'Experiencia',
    campos: [
      ['title', 'Puesto', 'text', true],
      ['organization_name', 'Organización', 'text', true],
      ['location', 'Ubicación', 'text'],
      ['start_date', 'Desde', 'month', true],
      ['end_date', 'Hasta (vacío si sigues)', 'month'],
      ['description', 'Descripción', 'textarea'],
    ],
  },
  education: {
    titulo: 'Formación',
    campos: [
      ['degree', 'Titulación', 'text', true],
      ['institution', 'Centro', 'text', true],
      ['start_date', 'Desde', 'month'],
      ['end_date', 'Hasta', 'month'],
    ],
  },
  languages: {
    titulo: 'Idioma',
    campos: [
      ['language_name', 'Idioma', 'text', true],
      ['proficiency', 'Nivel', 'nivel'],
    ],
  },
};

function EditarItem({ tabla, item, onCerrar, onHecho }) {
  const def = FORMULARIOS[tabla];
  const inicial = Object.fromEntries(
    def.campos.map(([k, , tipo]) => [k, tipo === 'month' && item[k] ? String(item[k]).slice(0, 7) : item[k] || ''])
  );
  const [f, setF] = useState(inicial);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function guardar(e) {
    e.preventDefault();
    setEnviando(true);
    setError('');
    try {
      await api('/perfil/items', { method: item.id ? 'PATCH' : 'POST', body: { tabla, id: item.id, item: f } });
      onHecho();
    } catch (err) {
      setError(err.message);
      setEnviando(false);
    }
  }
  async function borrar() {
    setEnviando(true);
    try {
      await api('/perfil/items', { method: 'DELETE', body: { tabla, id: item.id } });
      onHecho();
    } catch (err) {
      setError(err.message);
      setEnviando(false);
    }
  }

  return (
    <Modal etiqueta="Mi perfil" titulo={`${item.id ? 'Editar' : 'Añadir'} ${def.titulo.toLowerCase()}`} onCerrar={onCerrar}>
      <form onSubmit={guardar} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {def.campos.map(([k, etiqueta, tipo, requerido]) => (
          <label key={k} className="apc-campo">
            {etiqueta}
            {tipo === 'textarea' ? (
              <textarea rows={4} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
            ) : tipo === 'nivel' ? (
              <select value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}>
                <option value="">Sin indicar</option>
                {NIVELES.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            ) : (
              <input type={tipo} required={requerido} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
            )}
          </label>
        ))}
        {error && <div className="apc-error">{error}</div>}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          {item.id && (
            <button type="button" className="apc-btn-sec" onClick={borrar} disabled={enviando} style={{ marginRight: 'auto' }}>
              Eliminar
            </button>
          )}
          <button type="button" className="apc-btn-sec" onClick={onCerrar}>Cancelar</button>
          <button type="submit" className="apc-btn" disabled={enviando}>Guardar</button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * Foto de perfil. Para el propio candidato, un botón «Cambiar foto»: la
 * imagen se recorta en cuadrado y se reduce a 400 px en el navegador antes
 * de subirla al bucket público «avatars» (carpeta del usuario).
 */
function Foto({ usuario: u, editable }) {
  const router = useRouter();
  const [estado, setEstado] = useState('');
  const [local, setLocal] = useState(null);
  const src = local || u.avatar_url;

  async function subir(e) {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    if (!/^image\/(jpeg|png|webp)$/.test(archivo.type)) return setEstado('Usa una imagen JPG, PNG o WEBP.');
    if (archivo.size > 10 * 1024 * 1024) return setEstado('La imagen no puede pasar de 10 MB.');
    setEstado('Subiendo...');
    try {
      const blob = await recortar(archivo, 400);
      const supabase = createClient();
      const ruta = `${u.id}/careers-${Date.now()}.jpg`;
      const { error } = await supabase.storage.from('avatars').upload(ruta, blob, { contentType: 'image/jpeg' });
      if (error) throw error;
      const { data } = supabase.storage.from('avatars').getPublicUrl(ruta);
      await api('/perfil', { method: 'PATCH', body: { avatar_url: data.publicUrl } });
      setLocal(data.publicUrl);
      setEstado('');
      router.refresh();
    } catch {
      setEstado('No se ha podido subir la foto. Inténtalo de nuevo.');
    }
  }

  const circulo = { width: 96, height: 96, borderRadius: '50%', border: '3px solid #fff', flexShrink: 0 };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      {src ? (
        <img src={src} alt="" style={{ ...circulo, objectFit: 'cover' }} />
      ) : (
        <span aria-hidden="true" style={{ ...circulo, background: 'var(--pale)', color: 'var(--navy)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, fontWeight: 300 }}>
          {(u.first_name || u.email || '?')[0].toUpperCase()}
        </span>
      )}
      {editable && (
        <label style={{ fontSize: 12, color: '#fff', cursor: 'pointer', borderBottom: '1px solid var(--soft)', lineHeight: 1.4 }}>
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={subir} style={{ display: 'none' }} />
          {src ? 'Cambiar foto' : 'Añadir foto'}
        </label>
      )}
      {estado && <span role="status" style={{ fontSize: 12, color: 'var(--pale)', maxWidth: 140, textAlign: 'center' }}>{estado}</span>}
    </div>
  );
}

/** Recorta la imagen al cuadrado central y la deja en lado x lado píxeles (JPEG). */
async function recortar(archivo, lado) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise((ok, mal) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = mal;
      i.src = url;
    });
    const m = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = lado;
    canvas.height = lado;
    canvas.getContext('2d').drawImage(img, (img.naturalWidth - m) / 2, (img.naturalHeight - m) / 2, m, m, 0, 0, lado, lado);
    return await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.86));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Subida del CV al bucket privado «cvs» de GovTalent (carpeta del usuario). */
export function SubirCv({ userId, onHecho }) {
  const [estado, setEstado] = useState('');
  async function subir(e) {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    if (archivo.type !== 'application/pdf') return setEstado('El CV tiene que ser un PDF.');
    if (archivo.size > 5 * 1024 * 1024) return setEstado('El PDF no puede pasar de 5 MB.');
    setEstado('Subiendo...');
    const supabase = createClient();
    const ruta = `${userId}/cv-${Date.now()}.pdf`;
    const { error } = await supabase.storage.from('cvs').upload(ruta, archivo, { contentType: 'application/pdf' });
    if (error) return setEstado('No se ha podido subir. Inténtalo de nuevo.');
    try {
      await api('/perfil', { method: 'PATCH', body: { cv_url: ruta, cv_nombre: archivo.name } });
      setEstado('');
      onHecho();
    } catch (err) {
      setEstado(err.message);
    }
  }
  return (
    <>
      <label className="apc-enlace" style={{ fontSize: 13 }}>
        <input type="file" accept="application/pdf" onChange={subir} style={{ display: 'none' }} />
        Subir PDF
      </label>
      {estado && <span className="apc-ayuda" role="status">{estado}</span>}
    </>
  );
}
