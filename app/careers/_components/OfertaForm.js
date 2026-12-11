'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MODALIDADES } from '@/lib/careers/config';
import { api, useBase } from '../_lib/cliente';

/**
 * Formulario de oferta (crear y editar). modo 'empresa': el de la empresa en
 * su portal, sin elegir empresa ni tipo (crea solo empleo alumni; el tipo
 * de una oferta existente no cambia).
 */
export default function OfertaForm({ empresas: iniciales = [], oferta, modo = 'admin' }) {
  const deEmpresa = modo === 'empresa';
  const Envoltura = deEmpresa ? 'div' : 'main';
  const base = useBase();
  const router = useRouter();
  const [empresas, setEmpresas] = useState(iniciales);
  const [nuevaEmpresa, setNuevaEmpresa] = useState(iniciales.length === 0 ? '' : null);
  const [f, setF] = useState({
    empresa_id: oferta?.empresa_id || iniciales[0]?.id || '',
    tipo: oferta?.tipo || 'empleo',
    titulo: oferta?.titulo || '',
    area: oferta?.area || '',
    ubicacion: oferta?.ubicacion || '',
    modalidad: oferta?.modalidad || '',
    jornada: oferta?.jornada || '',
    cierra_el: oferta?.cierra_el || '',
    descripcion: oferta?.descripcion || '',
    requisitos: (oferta?.requisitos || []).join('\n'),
    inscripcion: oferta?.inscripcion || 'plataforma',
    url_externa: oferta?.url_externa || '',
  });
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const c = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function crearEmpresa() {
    if (!nuevaEmpresa?.trim()) return;
    try {
      const { empresa } = await api('/admin/empresas', { method: 'POST', body: { nombre: nuevaEmpresa } });
      setEmpresas([...empresas, empresa].sort((a, b) => a.nombre.localeCompare(b.nombre)));
      setF({ ...f, empresa_id: empresa.id });
      setNuevaEmpresa(null);
    } catch (e) {
      setError(e.message);
    }
  }

  async function guardar(estado) {
    setError('');
    setEnviando(true);
    try {
      if (deEmpresa) {
        if (oferta) await api(`/empresa/ofertas/${oferta.id}`, { method: 'PATCH', body: { ...f, ...(estado ? { estado } : {}) } });
        else await api('/empresa/ofertas', { method: 'POST', body: { ...f, estado } });
        router.push(`${base}/empresa/ofertas`);
      } else if (oferta) {
        await api(`/admin/ofertas/${oferta.id}`, { method: 'PATCH', body: { ...f, ...(estado ? { estado } : {}) } });
        router.push(`${base}/admin/ofertas/${oferta.id}`);
      } else {
        const { id } = await api('/admin/ofertas', { method: 'POST', body: { ...f, estado } });
        router.push(`${base}/admin/ofertas/${id}`);
      }
      router.refresh();
    } catch (e) {
      setError(e.message);
      setEnviando(false);
    }
  }

  return (
    <Envoltura
      className={deEmpresa ? 'apc-caja' : 'apc-wrap'}
      style={deEmpresa ? { padding: '28px 32px', maxWidth: 880, display: 'flex', flexDirection: 'column', gap: 28 } : { padding: '32px 32px 56px', maxWidth: 880, display: 'flex', flexDirection: 'column', gap: 28 }}
    >
      {deEmpresa ? (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span className="apc-lab" style={{ borderBottom: '1px solid var(--ink)', paddingBottom: 10 }}>Para quién es</span>
          <span style={{ fontSize: 14, color: 'var(--ink)', fontWeight: 500, paddingTop: 6 }}>{f.tipo === 'practicas' ? 'Prácticas' : 'Empleo alumni'}</span>
          <span className="apc-light" style={{ fontSize: 13 }}>
            {f.tipo === 'practicas' ? 'La ven solo los alumnos. Las prácticas las publica AP institute.' : 'La ven solo los alumni de AP institute. Se publica al momento.'}
          </span>
        </section>
      ) : (
      <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <span className="apc-lab" style={{ borderBottom: '1px solid var(--ink)', paddingBottom: 10 }}>Para quién es</span>
        <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
          {[
            ['empleo', 'Empleo alumni', 'La ven solo los alumni'],
            ['practicas', 'Prácticas', 'La ven solo los alumnos'],
          ].map(([v, t, d]) => (
            <label key={v} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14, color: 'var(--ink)' }}>
              <input type="radio" name="tipo" checked={f.tipo === v} onChange={() => setF({ ...f, tipo: v })} style={{ marginTop: 4, accentColor: '#2A4EEF' }} />
              <span>
                <span style={{ fontWeight: 500 }}>{t}</span>
                <br />
                <span className="apc-light" style={{ fontSize: 13 }}>{d}</span>
              </span>
            </label>
          ))}
        </div>
      </section>
      )}

      <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <span className="apc-lab" style={{ borderBottom: '1px solid var(--ink)', paddingBottom: 10 }}>La oferta</span>
        {!deEmpresa && (
        <div className="apc-campo">
          Empresa
          {nuevaEmpresa === null ? (
            <div style={{ display: 'flex', gap: 8 }}>
              <select value={f.empresa_id} onChange={c('empresa_id')} style={{ flex: 1 }}>
                {empresas.map((e) => (
                  <option key={e.id} value={e.id}>{e.nombre}</option>
                ))}
              </select>
              <button type="button" className="apc-btn-sec" onClick={() => setNuevaEmpresa('')}>Nueva empresa</button>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8 }}>
              <input value={nuevaEmpresa} onChange={(e) => setNuevaEmpresa(e.target.value)} placeholder="Nombre de la empresa" style={{ flex: 1 }} aria-label="Nombre de la nueva empresa" />
              <button type="button" className="apc-btn-osc" onClick={crearEmpresa}>Añadir</button>
              {empresas.length > 0 && <button type="button" className="apc-btn-sec" onClick={() => setNuevaEmpresa(null)}>Cancelar</button>}
            </div>
          )}
        </div>
        )}
        <label className="apc-campo">Puesto<input value={f.titulo} onChange={c('titulo')} required placeholder="Consultor/a junior de asuntos públicos" /></label>
        <div className="apc-rejilla2">
          <label className="apc-campo">Área<input value={f.area} onChange={c('area')} placeholder="Public Affairs, Regulación, Comunicación..." /></label>
          <label className="apc-campo">Ubicación<input value={f.ubicacion} onChange={c('ubicacion')} placeholder="Madrid" /></label>
          <label className="apc-campo">
            Modalidad
            <select value={f.modalidad} onChange={c('modalidad')}>
              <option value="">Sin indicar</option>
              {Object.entries(MODALIDADES).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </label>
          <label className="apc-campo">Jornada<input value={f.jornada} onChange={c('jornada')} placeholder="Jornada completa" /></label>
          <label className="apc-campo">Cierra el<input type="date" value={f.cierra_el} onChange={c('cierra_el')} /></label>
        </div>
        <label className="apc-campo">Descripción<textarea rows={8} value={f.descripcion} onChange={c('descripcion')} placeholder="Funciones del puesto, equipo y contexto de la organización" /></label>
        <label className="apc-campo">
          Requisitos
          <textarea rows={5} value={f.requisitos} onChange={c('requisitos')} placeholder="Uno por línea" />
          <span className="apc-ayuda">Uno por línea. El matching con IA los usa para valorar a cada candidato.</span>
        </label>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <span className="apc-lab" style={{ borderBottom: '1px solid var(--ink)', paddingBottom: 10 }}>Inscripción</span>
        {[
          ['plataforma', 'En AP Careers', deEmpresa ? 'El candidato se inscribe aquí y lo ves en tu portal, con el matching con IA.' : 'El candidato se inscribe aquí y lo gestionas en el ATS, con matching y acceso de la empresa.'],
          ['externa', 'En la web de la empresa', 'El botón lleva a la web o al correo de la empresa. Solo se cuentan los clics.'],
        ].map(([v, t, d]) => (
          <label key={v} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14, color: 'var(--ink)' }}>
            <input type="radio" name="inscripcion" checked={f.inscripcion === v} onChange={() => setF({ ...f, inscripcion: v })} style={{ marginTop: 4, accentColor: '#2A4EEF' }} />
            <span>
              <span style={{ fontWeight: 500 }}>{t}</span>
              <br />
              <span className="apc-light" style={{ fontSize: 13 }}>{d}</span>
            </span>
          </label>
        ))}
        {f.inscripcion === 'externa' && (
          <label className="apc-campo">Enlace de la empresa<input value={f.url_externa} onChange={c('url_externa')} placeholder="https://... o mailto:..." /></label>
        )}
      </section>

      {error && <div className="apc-error" role="alert">{error}</div>}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap', borderTop: '1px solid var(--rule)', paddingTop: 20 }}>
        <button type="button" className="apc-btn-sec" onClick={() => router.back()}>Cancelar</button>
        {oferta ? (
          <button type="button" className="apc-btn" disabled={enviando} onClick={() => guardar(null)}>Guardar cambios</button>
        ) : (
          <>
            <button type="button" className="apc-btn-sec" disabled={enviando} onClick={() => guardar('borrador')}>Guardar borrador</button>
            <button type="button" className={deEmpresa ? 'apc-btn-grad' : 'apc-btn'} disabled={enviando} onClick={() => guardar('publicada')}>Publicar</button>
          </>
        )}
      </div>
    </Envoltura>
  );
}
