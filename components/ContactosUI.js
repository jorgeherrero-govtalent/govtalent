'use client';

import CampoBusqueda from '@/components/CampoBusqueda';

import { useEffect, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { BANDAS } from '@/lib/contactosFiltros';
import { CREDITOS_CORREO, CREDITOS_VERIFICAR, creditosTexto } from '@/lib/costesCreditos';
import ConCopia from '@/components/ConCopia';
import EnCurso from '@/components/EnCurso';
import { CorreoConMarca } from '@/components/CorreoMarcas';
import { pedirDetener } from '@/lib/detener';

/**
 * Piezas comunes de Buscar y enriquecer (Contactos y Listas, sql/75-76):
 * estilos, tarjeta y compra de créditos, celda de contacto con
 * «Enriquecer», el hook que lanza los enriquecimientos, el modal de
 * guardar en lista y la exportación a Excel.
 */

export const MORADO = '#6d5aef';
export const VERDE = '#1d6f5c';
export const BORDE = '#e5e4de';
export const GRIS = '#6b6b70';

export const TIPO_CONTACTO = {
  personal: 'Personal',
  cargo: 'Despacho del cargo',
  unidad: 'Unidad',
  generico: 'Institución',
};

/** Etiqueta de un contacto enriquecido: Verificado / Probable para un correo
 * personal; si no, el tipo (Despacho del cargo, Unidad, Institución). */
export function etiquetaEnriquecido(r) {
  if (r?.calidad === 'verificado') return 'Verificado';
  if (r?.calidad === 'probable') return 'Probable';
  return TIPO_CONTACTO[r?.tipo] || 'Contacto';
}

/**
 * «Verificar, 3 créditos» (gris) de un correo probable, con el resultado
 * (decisión de Jorge, 13-10-2026). Solo se cobra si queda verificado.
 * id: de directorio_pro; o persona: { nombre, institucion, dominio } para
 * alguien que no está en el directorio.
 * onCambio(probable) recibe el correo probable actualizado; onSaldo(saldo),
 * el saldo tras cobrar; onSinCreditos() abre la compra de créditos.
 */
const PASOS_VERIFICAR = ['Preparando la consulta', 'Consultando su servidor', 'Esperando respuesta'];

export function VerificarCorreo({ id, persona, p, onCambio, onSaldo, onSinCreditos }) {
  const [operacion, setOperacion] = useState(null); // la que está en marcha
  const [deteniendo, setDeteniendo] = useState(false);
  const [aviso, setAviso] = useState(null);
  const actual = useRef(null);
  if ((!id && !persona) || !p || p.verificado) return null;
  const texto = { fontSize: 11.5, color: GRIS };
  if (p.noConfirmado) return <span style={texto}>Ninguna forma existe en su servidor, sin coste</span>;
  if (!p.verificable) return <span style={texto}>Su servidor no permite verificar</span>;

  async function verificar() {
    const op = crypto.randomUUID();
    actual.current = op;
    setOperacion(op);
    setAviso(null);
    const vigente = () => actual.current === op;
    try {
      const r = await fetch('/api/contactos/verificar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(persona ? { persona, operacion: op } : { id, operacion: op }),
      });
      const j = await r.json().catch(() => ({}));
      // Si se detuvo cuando ya estaba cobrada, el resultado se enseña igual.
      if (j.saldo && onSaldo) onSaldo(j.saldo);
      if (j.probable && onCambio && (vigente() || j.cobrado)) onCambio(j.probable);
      if (!vigente() || j.resultado === 'detenida') return;
      if (r.status === 402 || j.sinCreditos) {
        if (onSinCreditos) onSinCreditos();
        else setAviso('No te quedan créditos este mes');
      } else if (!r.ok) setAviso(j.error || 'No se pudo verificar, sin coste');
      else if (j.resultado === 'no_se_pudo') setAviso('No se pudo verificar ahora, sin coste');
    } catch {
      if (vigente()) setAviso('No se pudo verificar ahora, sin coste');
    } finally {
      if (vigente()) setOperacion(null);
    }
  }

  async function detener() {
    const op = operacion;
    setDeteniendo(true);
    const ok = await pedirDetener(op);
    setDeteniendo(false);
    if (actual.current !== op) return;
    if (!ok) return setAviso('No se ha podido detener. Sigue en marcha.');
    actual.current = null;
    setOperacion(null);
    setAviso(null);
  }

  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start', gap: 3 }}>
      {operacion ? (
        <EnCurso pasos={PASOS_VERIFICAR} icono="ti-mail-search" onDetener={detener} deteniendo={deteniendo} />
      ) : (
        <button
          type="button"
          onClick={verificar}
          style={{
            fontSize: 11.5,
            fontWeight: 500,
            border: `1px solid ${BORDE}`,
            background: '#f5f4ef',
            color: '#4a4a4e',
            borderRadius: 7,
            padding: '4px 9px',
            cursor: 'pointer',
            fontFamily: 'inherit',
          }}
        >
          {`Verificar (${creditosTexto(CREDITOS_VERIFICAR)})`}
        </button>
      )}
      {aviso && <span style={texto}>{aviso}</span>}
    </span>
  );
}

export const AYUDA_PROBABLE = 'Sigue el patrón de su organismo; su servidor no permite comprobarlo.';

export function limpiarEmail(v) {
  if (!v) return null;
  return String(v).split(',')[0].replace(/mailto:/gi, '').trim() || null;
}

export function fecha(v) {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('es-ES');
}

export function miles(n) {
  return Number(n || 0).toLocaleString('es-ES');
}

export function dominio(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'fuente';
  }
}

export const ESTILOS_CONTACTOS = `
  .gt-ct { padding: 24px 28px 48px; max-width: 1320px; margin: 0 auto; }
  .gt-ct .btn-g:hover { background: #f3f2ff; border-color: #d8d3f5; color: #5443d6; }
  .gt-ct-cab { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; margin-bottom: 18px; }
  .gt-ct-cab h1 { font-size: 19px; font-weight: 700; margin: 0; }
  .gt-ct-cab p { font-size: 12.5px; color: #888; margin: 4px 0 0; }
  .gt-ct-portada { max-width: 760px; margin: 48px auto 0; display: flex; flex-direction: column; gap: 18px; align-items: stretch; }
  .gt-ct-portada h2 { margin: 0; text-align: center; font-size: 26px; font-weight: 600; letter-spacing: -.4px; color: #1a1a18; }
  .gt-ct-portada > p { margin: 0; text-align: center; font-size: 14px; color: ${GRIS}; }
  .gt-ct-caja { background: #fff; border: 1px solid ${BORDE}; border-radius: 20px; box-shadow: 0 1px 2px rgba(26,26,24,.04), 0 10px 30px rgba(26,26,24,.06); padding: 18px 18px 14px; display: flex; flex-direction: column; gap: 12px; }
  .gt-ct-caja:focus-within { border-color: #d8d3f5; }
  .gt-ct-entrada { display: flex; gap: 12px; align-items: flex-start; }
  .gt-ct-entrada > i { font-size: 20px; color: ${MORADO}; margin-top: 1px; flex-shrink: 0; }
  .gt-ct-entrada textarea { flex: 1; min-width: 0; min-height: 56px; border: none; outline: none; background: transparent; font-family: inherit; font-size: 15px; line-height: 1.55; color: #1a1a18; padding: 0; }
  .gt-ct-entrada textarea::placeholder { color: #a8a49c; }
  .gt-ct-pie { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
  .gt-ct-pie small { font-size: 12px; color: #a8a49c; }
  .gt-ct-enviar { width: 38px; height: 38px; border-radius: 50%; border: 1px solid ${BORDE}; background: #f7f6f2; color: #a8a49c; display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
  .gt-ct-enviar.listo { background: ${MORADO}; border-color: ${MORADO}; color: #fff; }
  .gt-ct-enviar i { font-size: 18px; }
  .gt-ct-ideas { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
  .gt-ct-idea { display: inline-flex; align-items: center; gap: 7px; border: 1px solid #e0dfd8; background: #fff; border-radius: 9px; padding: 8px 12px; font-family: inherit; font-size: 13px; color: #1a1a18; cursor: pointer; }
  .gt-ct-idea i { color: ${MORADO}; font-size: 15px; }
  .gt-ct-idea:hover { border-color: #d8d3f5; }
  .gt-ct-fuentes { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-top: 28px; }
  .gt-ct-fuente { border: 1px solid #ececef; border-radius: 12px; padding: 14px; display: flex; flex-direction: column; gap: 6px; background: #fff; }
  .gt-ct-fuente b { font-size: 13.5px; font-weight: 600; }
  .gt-ct-fuente span { font-size: 12.5px; color: ${GRIS}; line-height: 1.45; }
  .gt-ct-fuente.ia { border-style: dashed; border-color: #cfc9f8; background: #faf9ff; }
  .gt-ct-fuente.ia b { color: #5443d6; }
  .gt-ct-res { display: flex; gap: 20px; align-items: flex-start; flex-wrap: wrap; }
  .gt-ct-aside { flex: 1 1 240px; max-width: 280px; display: flex; flex-direction: column; gap: 10px; position: sticky; top: 16px; max-height: calc(100vh - 32px); overflow-y: auto; align-self: flex-start; padding-bottom: 8px; }
  .gt-ct-buscando { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 500; color: #8b8780; }
  .gt-ct-anillo { width: 15px; height: 15px; border-radius: 50%; border: 2px solid #e6e2fd; border-top-color: ${MORADO}; animation: gt-ct-gira .8s linear infinite; flex-shrink: 0; }
  .gt-ct-brillo { background: linear-gradient(90deg, #a8a49c 0%, #a8a49c 35%, ${MORADO} 50%, #a8a49c 65%, #a8a49c 100%); background-size: 220% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: gt-ct-brilla 1.8s linear infinite; }
  @keyframes gt-ct-gira { to { transform: rotate(360deg); } }
  @keyframes gt-ct-brilla { from { background-position: 120% 0; } to { background-position: -120% 0; } }
  @media (prefers-reduced-motion: reduce) { .gt-ct-anillo, .gt-ct-brillo { animation: none; } .gt-ct-brillo { color: #8b8780; background: none; } }
  .gt-ct-main { flex: 999 1 560px; min-width: 0; display: flex; flex-direction: column; gap: 10px; }
  .gt-ct-panel { flex: 1 1 300px; max-width: 380px; display: flex; flex-direction: column; border: 1px solid #e6e2fd; border-radius: 12px; background: #fff; }
  .gt-ct-flt { display: flex; flex-direction: column; gap: 7px; border: 1px solid #ececef; border-radius: 10px; padding: 10px 12px; background: #fff; }
  .gt-ct-flt-t { font-size: 11.5px; color: ${GRIS}; cursor: default; }
  details.gt-ct-flt summary { cursor: pointer; }
  .gt-ct-chip { display: inline-flex; align-items: center; gap: 4px; font-size: 12.5px; background: #f1effe; color: #3d2fb3; border-radius: 999px; padding: 3px 4px 3px 9px; }
  .gt-ct-chip button { border: none; background: transparent; color: #5443d6; cursor: pointer; padding: 0 2px; display: flex; }
  .gt-ct-chip button i { font-size: 12px; }
  .gt-ct-in { font-family: inherit; font-size: 12.5px; border: 1px solid #ececef; border-radius: 7px; padding: 6px 8px; width: 100%; box-sizing: border-box; background: #fff; }
  .gt-ct-chk { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: #1a1a18; padding: 2px 0; }
  .gt-ct-consulta { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-bottom: 16px; }
  .gt-ct-consulta form { flex: 1 1 420px; display: flex; align-items: center; gap: 10px; border: 1px solid #dcd8fb; border-radius: 12px; padding: 6px 6px 6px 12px; background: #fff; }
  .gt-ct-consulta input { flex: 1; min-width: 0; border: none; outline: none; font-family: inherit; font-size: 14.5px; background: transparent; }
  .gt-ct-tabla { overflow-x: auto; border: 1px solid #ececef; border-radius: 12px; background: #fff; }
  .gt-ct-tabla table { width: 100%; border-collapse: collapse; min-width: 860px; }
  .gt-ct-tabla th { font-size: 12px; font-weight: 500; color: ${GRIS}; text-align: left; padding: 10px 12px; border-bottom: 1px solid #ececef; white-space: nowrap; }
  .gt-ct-tabla td { font-size: 13px; padding: 11px 12px; border-bottom: 1px solid #f3f3f4; vertical-align: top; }
  .gt-ct-tabla tr:last-child td { border-bottom: none; }
  .gt-ct-cto { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 12.5px; }
  .gt-ct-cto a { color: #1a1a18; text-decoration: none; white-space: nowrap; }
  .gt-ct-cto a:hover { text-decoration: underline; }
  .gt-ct-tipo { font-size: 10.5px; font-weight: 600; color: #3a3a3d; background: #f1f1f3; border-radius: 999px; padding: 1px 7px; }
  .gt-ct-tit { font-size: 10.5px; font-weight: 600; color: #5443d6; background: #efedfd; border-radius: 999px; padding: 1px 7px; margin-left: 6px; }
  .gt-ct-enr { font-family: inherit; font-size: 12px; font-weight: 600; color: #5443d6; background: #fff; border: 1px solid #cfc9f8; border-radius: 999px; padding: 3px 10px; cursor: pointer; align-self: flex-start; }
  .gt-ct-enr:hover { background: #faf9ff; }
  .gt-ct-enr:disabled { opacity: .6; cursor: not-allowed; }
  .gt-ct-fte { font-size: 11.5px; color: ${GRIS}; }
  .gt-ct-fte a { color: #5443d6; text-decoration: none; }
  .gt-ct-sel { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; background: #faf9ff; border: 1px solid #e6e2fd; border-radius: 10px; padding: 8px 10px; }
  .gt-ct-aviso { font-size: 12.5px; color: #3a3a3d; background: #f7f6f2; border-radius: 8px; padding: 8px 12px; }
  .gt-ct-fuera { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; border: 1px dashed #cfc9f8; background: #f6f4fe; border-radius: 10px; padding: 11px 14px; margin-bottom: 12px; }
  .gt-ct-fuera b { display: block; font-size: 13.5px; font-weight: 600; color: #1a1a18; }
  .gt-ct-fuera span { display: block; font-size: 12px; color: #6b6b70; margin-top: 2px; }
  .gt-ct-cambio { padding: 13px 16px; border-bottom: 1px solid #f1f1f3; display: flex; flex-direction: column; gap: 6px; }
  .gt-ct-cambio:last-child { border-bottom: none; }
  .gt-ct-cambio-t { font-size: 10.5px; font-weight: 600; color: #5443d6; text-transform: uppercase; letter-spacing: .05em; }
  .gt-ct-cambio-t.gris { color: ${GRIS}; }
  .gt-ct-mini { font-family: inherit; font-size: 12px; border-radius: 7px; padding: 5px 10px; cursor: pointer; }
  .gt-ct-mini.p { background: ${MORADO}; border: 1px solid ${MORADO}; color: #fff; }
  .gt-ct-mini.s { background: #fff; border: 1px solid ${BORDE}; color: #3a3a3d; }
  .gt-ct-pill { display: inline-flex; font-size: 12px; background: #f4f4f5; border: 1px solid #ececef; border-radius: 8px; padding: 2px 8px; }
  .gt-ct-tabs { display: flex; gap: 22px; font-size: 14px; border-bottom: 1px solid #ececef; margin-bottom: 18px; }
  .gt-ct-tabs a { color: ${GRIS}; text-decoration: none; padding-bottom: 10px; }
  .gt-ct-tabs a.on { color: #1a1a18; font-weight: 600; border-bottom: 2px solid #1a1a18; }
  @media (max-width: 900px) { .gt-ct-fuentes { grid-template-columns: repeat(2, minmax(0, 1fr)); } .gt-ct-aside, .gt-ct-panel { max-width: none; } .gt-ct-aside { position: static; max-height: none; overflow: visible; } }
  @media (max-width: 720px) { .gt-ct { padding: 18px 16px 96px; } .gt-ct-portada { margin-top: 20px; } .gt-ct-portada h2 { font-size: 21px; } }
`;

// ---------------------------------------------------------------------------
// Créditos

/**
 * Avisa a la tarjeta del plan del menú lateral (app/(app)/layout.js) de
 * que ha cambiado el saldo de créditos de contacto.
 */
export function avisarSaldo(saldo) {
  if (!saldo || typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent('gt-creditos', { detail: saldo }));
  } catch {}
}

export function ModalComprar({ packs, onClose, volver = null }) {
  const [enCurso, setEnCurso] = useState(null);
  const [error, setError] = useState('');

  async function comprar(creditos) {
    setEnCurso(creditos);
    setError('');
    try {
      const res = await fetch('/api/creditos/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(volver ? { creditos, volver } : { creditos }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.url) throw new Error(json.error || 'No se pudo iniciar el pago');
      window.location.href = json.url;
    } catch (e) {
      setError(e.message);
      setEnCurso(null);
    }
  }

  return (
    <Modal titulo="Comprar créditos" onClose={onClose} ancho={520}>
      <p style={{ fontSize: 13, color: '#666', margin: '4px 0 16px', lineHeight: 1.6 }}>
        Un crédito enriquece una persona y solo se descuenta si encontramos su correo publicado en fuentes oficiales. Los
        créditos comprados no caducan y se usan después de los del mes.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
        {(packs || []).map((p) => (
          <div key={p.creditos} style={{ border: `1px solid ${BORDE}`, borderRadius: 12, padding: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 20, fontWeight: 600 }}>{miles(p.creditos)}</span>
            <span style={{ fontSize: 12, color: GRIS }}>créditos</span>
            <span style={{ fontSize: 15, fontWeight: 600, marginTop: 4 }}>{p.precio} €</span>
            <span style={{ fontSize: 11.5, color: GRIS }}>+ IVA</span>
            <button type="button" className="btn-ai" disabled={enCurso !== null} onClick={() => comprar(p.creditos)} style={{ marginTop: 8, padding: '7px 10px', fontSize: 12.5 }}>
              {enCurso === p.creditos ? 'Abriendo…' : 'Comprar'}
            </button>
          </div>
        ))}
      </div>
      {error && <p style={{ fontSize: 12.5, color: '#444', marginTop: 12 }}>{error}</p>}
    </Modal>
  );
}

export function Modal({ titulo, onClose, children, ancho = 440, bloqueado = false }) {
  return (
    <div className="modal-ov on" onClick={(e) => e.target === e.currentTarget && !bloqueado && onClose()}>
      <div className="modal-box" style={{ maxWidth: ancho }} role="dialog" aria-modal="true" aria-label={titulo}>
        <div className="modal-head">
          <h2>{titulo}</h2>
          <button type="button" className="modal-x" onClick={() => !bloqueado && onClose()} aria-label="Cerrar" style={{ border: 'none', background: 'transparent' }}>
            <i className="ti ti-x"></i>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Enriquecer

/**
 * Estado de los enriquecimientos en curso y lanzador con concurrencia.
 * estado: Map id → { fase: 'buscando' | 'hecho' | 'error', resultado?, error? }
 */
export function useEnriquecer({ onSaldo, onSinCreditos }) {
  const [estado, setEstado] = useState(() => new Map());
  const [enMarcha, setEnMarcha] = useState(0);
  const tandas = useRef(new Set()); // las que están en marcha: { parada }
  const enCurso = useRef(new Map()); // id → operación, para poder detenerla

  function poner(id, v) {
    setEstado((prev) => {
      const n = new Map(prev);
      n.set(id, v);
      return n;
    });
  }

  async function uno(id, tanda) {
    const operacion = crypto.randomUUID();
    enCurso.current.set(id, operacion);
    poner(id, { fase: 'buscando' });
    try {
      const res = await fetch('/api/contactos/enriquecer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, operacion }),
      });
      const json = await res.json().catch(() => ({}));
      if (json.saldo && onSaldo) onSaldo(json.saldo);
      if (json.detenida) return quitar(id);
      // Detenida por el usuario: solo cuenta si ya se había cobrado.
      if (enCurso.current.get(id) !== operacion && !json.cobrado) return;
      if (!res.ok) {
        poner(id, { fase: 'error', error: json.error || 'No se pudo completar' });
        if (json.sinCreditos) {
          // Se para la tanda y, una sola vez, se abre la compra de créditos.
          if (!tanda.parada && onSinCreditos) onSinCreditos();
          tanda.parada = true;
        }
        return;
      }
      poner(id, { fase: 'hecho', resultado: json.resultado, cobrado: json.cobrado });
    } catch {
      if (enCurso.current.get(id) === operacion) poner(id, { fase: 'error', error: 'No se pudo completar' });
    } finally {
      if (enCurso.current.get(id) === operacion) enCurso.current.delete(id);
    }
  }

  function quitar(id) {
    setEstado((prev) => {
      const n = new Map(prev);
      n.delete(id);
      return n;
    });
  }

  /** Detiene una búsqueda (id) o todas, con las que esperan en la cola. */
  async function detener(id = null) {
    if (!id) {
      tandas.current.forEach((t) => (t.parada = true));
      setEnMarcha(0);
    }
    const ids = id ? [id] : [...enCurso.current.keys()];
    await Promise.all(ids.map(async (x) => {
      const operacion = enCurso.current.get(x);
      if (!operacion || !(await pedirDetener(operacion))) return;
      if (enCurso.current.get(x) !== operacion) return;
      enCurso.current.delete(x);
      quitar(x);
    }));
  }

  async function varios(ids, concurrencia = 3) {
    const tanda = { parada: false };
    tandas.current.add(tanda);
    const cola = [...ids];
    setEnMarcha((n) => n + cola.length);
    async function trabajador() {
      while (cola.length && !tanda.parada) {
        const id = cola.shift();
        await uno(id, tanda);
        if (!tanda.parada) setEnMarcha((n) => Math.max(0, n - 1));
      }
    }
    await Promise.all(Array.from({ length: Math.min(concurrencia, cola.length) }, trabajador));
    tandas.current.delete(tanda);
    if (!tandas.current.size) setEnMarcha(0);
  }

  return { estado, enMarcha, enriquecer: (id) => varios([id], 1), enriquecerVarios: varios, detener };
}

/** El enriquecimiento visible de una fila: el recién hecho o el de la caché. */
export function enriquecimientoDe(f, estado) {
  const e = estado?.get(f.id);
  if (e?.fase === 'hecho') return e.resultado;
  return f.enriquecido || null;
}

/** ¿Tiene sentido ofrecer «Enriquecer» en esta fila? */
export function enriquecible(f, estado) {
  if (limpiarEmail(f.email)) return false;
  const e = enriquecimientoDe(f, estado);
  return !e;
}

// Mientras busca: un anillo que gira y el paso en curso con un brillo
// que lo recorre (estilo Enginy, 08-10-2026). Los pasos rotan solos.
export const PASOS_CORREO = ['Consultando su servidor', 'Mirando fuentes oficiales', 'Revisando webs', 'Comprobando el correo'];

export function Buscando({ pasos }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % pasos.length), 2600);
    return () => clearInterval(t);
  }, [pasos.length]);
  return (
    <span className="gt-ct-buscando" role="status" aria-live="polite">
      <span className="gt-ct-anillo" aria-hidden="true"></span>
      <span className="gt-ct-brillo">{pasos[i]}</span>
    </span>
  );
}

/**
 * La barra de selección, fija abajo y centrada, igual que la de la Base
 * de datos: el contador con su aspa y la acción principal en morado.
 */
// La barra de la selección (Base de datos y Listas). Solo negro y gris, sin
// colores ni botón destacado, y en una sola fila: nada baja a una segunda
// línea (11-11-2026).
export function BarraSeleccion({ cuantas, onQuitar, onExportar, children }) {
  // Se centra en la zona de la página, no en la ventana: si no, el menú
  // lateral (que puede estar plegado o no) le tapa el principio.
  const [izq, setIzq] = useState(0);
  useEffect(() => {
    if (!cuantas) return;
    const medir = () => setIzq(Math.max(0, Math.round(document.querySelector('.gt-lienzo')?.getBoundingClientRect().left || 0)));
    medir();
    window.addEventListener('resize', medir);
    const t = setInterval(medir, 600);
    return () => {
      window.removeEventListener('resize', medir);
      clearInterval(t);
    };
  }, [cuantas > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!cuantas) return null;
  const secundario = {
    background: 'transparent',
    color: '#fff',
    border: '1px solid #55524c',
    padding: '7px 12px',
    borderRadius: 7,
    fontSize: 12.5,
    fontWeight: 500,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontFamily: 'inherit',
    whiteSpace: 'nowrap',
    flexShrink: 0,
  };
  return (
    <div
      role="region"
      aria-label="Selección"
      style={{
        position: 'fixed',
        bottom: 24,
        // Centrada con márgenes, no con left: 50%: así puede ocupar todo el
        // ancho que necesite en vez de quedarse en media pantalla y partirse.
        left: izq + 16,
        right: 16,
        margin: '0 auto',
        width: 'max-content',
        maxWidth: `calc(100vw - ${izq + 32}px)`,
        boxSizing: 'border-box',
        background: '#1a1a18',
        borderRadius: 12,
        padding: '10px 14px',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        color: '#fff',
        fontSize: 13,
        boxShadow: '0 8px 24px rgba(0,0,0,.25)',
        zIndex: 40,
        flexWrap: 'nowrap',
        overflowX: 'auto',
        scrollbarWidth: 'none',
      }}
    >
      <span
        style={{
          background: '#3a3a36',
          color: '#fff',
          padding: '5px 10px',
          borderRadius: 7,
          fontWeight: 600,
          fontSize: 12.5,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          whiteSpace: 'nowrap',
          flexShrink: 0,
        }}
      >
        {miles(cuantas)} seleccionada{cuantas === 1 ? '' : 's'}
        <button
          type="button"
          onClick={onQuitar}
          aria-label="Quitar selección"
          style={{ background: 'none', border: 'none', color: '#fff', padding: 0, cursor: 'pointer', display: 'flex' }}
        >
          <i className="ti ti-x" style={{ fontSize: 13 }} aria-hidden="true"></i>
        </button>
      </span>
      {typeof children === 'function' ? children(secundario) : children}
      {onExportar && (
        <button type="button" onClick={onExportar} style={secundario}>
          <i className="ti ti-download" aria-hidden="true"></i> Exportar seleccionadas
        </button>
      )}
    </div>
  );
}

export function CeldaContacto({ f, estado, onEnriquecer, onDetener, puedeEnriquecer = true, onSaldo, onSinCreditos }) {
  // El correo probable, que puede cambiar al verificarlo.
  const [prob, setProb] = useState(f.probable || null);
  useEffect(() => setProb(f.probable || null), [f.probable]);
  const email = limpiarEmail(f.email);
  const emailUnidad = limpiarEmail(f.email_unidad);
  const enCurso = estado?.get(f.id);
  const enr = enriquecimientoDe(f, estado);
  const enrEmail = enr?.estado === 'encontrado' ? limpiarEmail(enr.email) : null;
  const nada = !email && !emailUnidad && !f.telefono;
  // Con un probable que se puede verificar (o ya verificado), solo «Verificar».
  const probVerificable = !email && !!prob?.email && (prob.verificado || (prob.verificable && !prob.noConfirmado));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      {email && (
        <span className="gt-ct-cto">
          <ConCopia email={email}><a href={`mailto:${email}`}>{email}</a></ConCopia>
          <span className="gt-ct-tipo">Directo</span>
        </span>
      )}
      {enr?.estado === 'encontrado' && enrEmail && enrEmail !== email && (
        <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
          {enr.calidad === 'verificado' || enr.calidad === 'probable' ? (
            <CorreoConMarca verificado={enr.calidad === 'verificado'} debajo={<span className="gt-ct-fte">{AYUDA_PROBABLE}</span>}>
              <span className="gt-ct-cto"><ConCopia email={enrEmail}><a href={`mailto:${enrEmail}`}>{enrEmail}</a></ConCopia></span>
            </CorreoConMarca>
          ) : (
            <span className="gt-ct-cto">
              <ConCopia email={enrEmail}><a href={`mailto:${enrEmail}`}>{enrEmail}</a></ConCopia>
              <span className="gt-ct-tipo">{etiquetaEnriquecido(enr)}</span>
            </span>
          )}
          {enr.telefono && <span style={{ fontSize: 12, color: '#444' }}>{enr.telefono}</span>}
        </span>
      )}
      {!email && !enrEmail && prob?.email && (
        <CorreoConMarca verificado={prob.verificado} debajo={<VerificarCorreo id={f.id} p={prob} onCambio={setProb} onSaldo={onSaldo} onSinCreditos={onSinCreditos} />}>
          <span className="gt-ct-cto"><ConCopia email={prob.email}><a href={`mailto:${prob.email}`}>{prob.email}</a></ConCopia></span>
        </CorreoConMarca>
      )}
      {emailUnidad && emailUnidad !== email && emailUnidad !== enrEmail && (
        <span className="gt-ct-cto">
          <ConCopia email={emailUnidad}><a href={`mailto:${emailUnidad}`}>{emailUnidad}</a></ConCopia>
          <span className="gt-ct-tipo">General</span>
        </span>
      )}
      {f.telefono && <span style={{ fontSize: 12, color: '#444' }}>{f.telefono}</span>}
      {nada && !enr && !enCurso && <span style={{ fontSize: 12, color: GRIS }}>Sin contacto publicado</span>}

      {enCurso?.fase === 'buscando' && <EnCurso pasos={PASOS_CORREO} icono="ti-mail-search" onDetener={onDetener ? () => onDetener(f.id) : null} />}
      {enCurso?.fase === 'error' && <span style={{ fontSize: 12, color: GRIS }}>{enCurso.error}</span>}
      {(enr?.estado === 'no_encontrado' || (enr?.estado === 'encontrado' && !enrEmail)) && (
        <span style={{ fontSize: 12, color: GRIS }}>Sin correo publicado, sin coste</span>
      )}
      {puedeEnriquecer && onEnriquecer && enriquecible(f, estado) && !probVerificable && enCurso?.fase !== 'buscando' && (
        <button type="button" className="gt-ct-enr" onClick={() => onEnriquecer(f.id)}>
          Enriquecer ({creditosTexto(CREDITOS_CORREO)})
        </button>
      )}
    </div>
  );
}

export function ModalEnriquecerVarios({ cuantos, saldo, onConfirmar, onClose, onComprar }) {
  const disponibles = saldo?.disponibles ?? 0;
  const maximo = cuantos * CREDITOS_CORREO;
  const llega = disponibles >= maximo;
  return (
    <Modal titulo={`Enriquecer ${miles(cuantos)} ${cuantos === 1 ? 'contacto' : 'contactos'}`} onClose={onClose}>
      <p style={{ fontSize: 13, color: '#555', margin: '4px 0 12px', lineHeight: 1.6 }}>
        Buscamos su contacto en fuentes oficiales. {creditosTexto(CREDITOS_CORREO)} por persona, como máximo {miles(maximo)}: solo se
        cobran los que encontremos, y los que ya estén enriquecidos por otro usuario salen gratis. Tarda unos segundos por persona.
      </p>
      <p style={{ fontSize: 13, margin: '0 0 16px' }}>
        Te quedan <b>{miles(disponibles)}</b> créditos.
        {!llega && ' Se enriquecerá hasta donde lleguen.'}
      </p>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <button type="button" className="btn-g" onClick={onClose}>
          Cancelar
        </button>
        {!llega && onComprar && (
          <button type="button" className="btn-ai-o" onClick={onComprar}>
            Comprar créditos
          </button>
        )}
        <button type="button" className="btn-ai" onClick={onConfirmar} disabled={disponibles < 1}>
          Enriquecer
        </button>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Guardar en lista

/**
 * modo: 'busqueda' (toda la búsqueda, se recuerda para avisar de
 * incorporaciones) o 'seleccion' (las personas marcadas).
 */
export function ModalGuardarLista({ modo, cuantos, filtros, consulta, ids, onClose, onHecho }) {
  const [listas, setListas] = useState(null);
  const [destino, setDestino] = useState('nueva');
  const [nombre, setNombre] = useState(consulta ? consulta.slice(0, 80) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (modo !== 'seleccion') return;
    let vivo = true;
    fetch('/api/contactos/listas')
      .then((r) => r.json())
      .then((j) => vivo && setListas(j.listas || []))
      .catch(() => vivo && setListas([]));
    return () => {
      vivo = false;
    };
  }, [modo]);

  async function guardar() {
    setBusy(true);
    setError('');
    try {
      let res;
      if (destino === 'nueva') {
        res = await fetch('/api/contactos/listas', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            modo === 'busqueda' ? { nombre, todos: true, filtros, consulta } : { nombre, ids, consulta }
          ),
        });
      } else {
        res = await fetch(`/api/contactos/listas/${destino}/miembros`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids }),
        });
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'No se pudo guardar');
      onHecho(destino === 'nueva' ? json.id : destino);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <Modal titulo={modo === 'busqueda' ? 'Guardar como lista' : 'Añadir a una lista'} onClose={onClose} bloqueado={busy}>
      <p style={{ fontSize: 13, color: '#555', margin: '4px 0 14px', lineHeight: 1.6 }}>
        {modo === 'busqueda'
          ? `Se guardan las ${miles(Math.min(cuantos, 2000))} personas de esta búsqueda. La lista recuerda los filtros: si alguien nuevo los cumple, o alguien cambia de cargo o deja de figurar, te lo avisa.`
          : `${miles(cuantos)} ${cuantos === 1 ? 'persona' : 'personas'}. La lista te avisará si alguien cambia de cargo o deja de figurar en la fuente.`}
      </p>
      {modo === 'seleccion' && (
        <div className="gt-ct-flt" style={{ marginBottom: 12 }}>
          <label className="gt-ct-chk">
            <input type="radio" name="destino" checked={destino === 'nueva'} onChange={() => setDestino('nueva')} />
            Nueva lista
          </label>
          {listas === null && <span style={{ fontSize: 12, color: GRIS }}>Cargando tus listas…</span>}
          {(listas || []).map((l) => (
            <label key={l.id} className="gt-ct-chk">
              <input type="radio" name="destino" checked={destino === l.id} onChange={() => setDestino(l.id)} />
              {l.nombre} <span style={{ color: GRIS }}>({miles(l.n_miembros)})</span>
            </label>
          ))}
        </div>
      )}
      {destino === 'nueva' && (
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, color: GRIS, marginBottom: 14 }}>
          Nombre de la lista
          <input className="gt-ct-in" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={120} autoFocus style={{ fontSize: 13.5, padding: '8px 10px' }} />
        </label>
      )}
      {error && <p style={{ fontSize: 12.5, color: '#444', margin: '0 0 12px' }}>{error}</p>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <button type="button" className="btn-g" onClick={onClose} disabled={busy}>
          Cancelar
        </button>
        <button type="button" className="btn-ai" onClick={guardar} disabled={busy || (destino === 'nueva' && !nombre.trim())}>
          {busy ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Excel

export function exportarExcel(filas, nombreArchivo = 'contactos', estado = null) {
  const ws = XLSX.utils.json_to_sheet(
    filas.map((f) => {
      const enr = enriquecimientoDe(f, estado);
      const ok = enr?.estado === 'encontrado' && !!limpiarEmail(enr.email);
      return {
        Nombre: f.nombre || '',
        Cargo: f.cargo || '',
        Unidad: f.unidad || '',
        Institución: f.institucion || '',
        Ámbito: f.jurisdiccion || '',
        Nivel: BANDAS[f.banda] || '',
        Titular: f.es_titular ? 'Sí' : 'No',
        Email: limpiarEmail(f.email) || '',
        'Email de la unidad': limpiarEmail(f.email_unidad) || '',
        Teléfono: f.telefono || '',
        'Email enriquecido': ok ? limpiarEmail(enr.email) || '' : '',
        'Email deducido': !limpiarEmail(f.email) && !ok && f.probable?.email ? f.probable.email : '',
        'Estado del email deducido': !limpiarEmail(f.email) && !ok && f.probable?.email
          ? f.probable.verificado
            ? 'Verificado en el servidor'
            : f.probable.noConfirmado
              ? 'No confirmado'
              : 'Probable'
          : '',
        'Teléfono enriquecido': ok ? enr.telefono || '' : '',
        'Tipo de contacto enriquecido': ok ? etiquetaEnriquecido(enr) : '',
        'Dirección postal': f.direccion_postal || '',
        Fuente: f.fuente || '',
        'Fecha de la fuente': fecha(f.fuente_fecha) || '',
      };
    })
  );
  ws['!cols'] = [30, 40, 38, 34, 9, 16, 8, 34, 34, 16, 34, 18, 20, 40, 40, 30, 12].map((wch) => ({ wch }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Contactos');
  XLSX.writeFile(wb, `${nombreArchivo}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

/** Guardián de cuota de exportación (el mismo que la Base de datos). */
export async function registrarExportacion(rowCount, filters) {
  const g = await fetch('/api/instituciones/directorio/export', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rowCount, filters }),
  });
  const gj = await g.json().catch(() => ({}));
  if (!g.ok) {
    const e = new Error(gj.error || 'No se pudo exportar.');
    e.cuota = gj.usedThisMonth != null ? { usedThisMonth: gj.usedThisMonth, limit: gj.limit } : null;
    throw e;
  }
  return gj;
}

// ---------------------------------------------------------------------------
// Filtros en las cabeceras de la tabla (sql/81): orden y filtro de cada
// columna, en un panel que sale debajo del título. Va con posición fija
// para que no lo recorte el contenedor con scroll horizontal.

export function CabeceraFiltro({ etiqueta, activo, children }) {
  const [abierto, setAbierto] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const btn = useRef(null);
  const panel = useRef(null);

  useEffect(() => {
    if (!abierto) return;
    function colocar() {
      const r = btn.current?.getBoundingClientRect();
      if (!r) return;
      const ancho = 260;
      setPos({ top: r.bottom + 6, left: Math.max(12, Math.min(r.left, window.innerWidth - ancho - 12)) });
    }
    colocar();
    function fuera(e) {
      if (panel.current?.contains(e.target) || btn.current?.contains(e.target)) return;
      setAbierto(false);
    }
    function tecla(e) {
      if (e.key === 'Escape') setAbierto(false);
    }
    window.addEventListener('scroll', colocar, true);
    window.addEventListener('resize', colocar);
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      window.removeEventListener('scroll', colocar, true);
      window.removeEventListener('resize', colocar);
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierto]);

  return (
    <>
      <button
        ref={btn}
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          border: 'none',
          background: 'transparent',
          padding: 0,
          font: 'inherit',
          color: activo ? '#5443d6' : 'inherit',
          fontWeight: activo ? 600 : 'inherit',
          cursor: 'pointer',
        }}
      >
        {etiqueta}
        <i className={`ti ${activo ? 'ti-filter' : 'ti-chevron-down'}`} style={{ fontSize: 13 }} aria-hidden="true"></i>
      </button>
      {abierto ? (
        <div
          ref={panel}
          role="dialog"
          aria-label={`Filtrar ${etiqueta}`}
          style={{
            position: 'fixed',
            top: pos.top,
            left: pos.left,
            width: 260,
            zIndex: 1000,
            background: '#fff',
            border: `1px solid ${BORDE}`,
            borderRadius: 10,
            boxShadow: '0 10px 30px rgba(26,26,24,.12)',
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            fontWeight: 400,
            whiteSpace: 'normal',
          }}
        >
          {children(() => setAbierto(false))}
        </div>
      ) : null}
    </>
  );
}

const OPCION = (on) => ({
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  width: '100%',
  border: 'none',
  background: on ? '#f1effe' : 'transparent',
  color: on ? '#3d2fb3' : '#1a1a18',
  borderRadius: 7,
  padding: '6px 8px',
  fontFamily: 'inherit',
  fontSize: 12.5,
  textAlign: 'left',
  cursor: 'pointer',
});

/** Orden A-Z / Z-A de una columna. */
export function OrdenColumna({ campo, orden, onOrden, cerrar }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {[
        [`${campo}_asc`, 'ti-sort-ascending-letters', 'Ordenar de la A a la Z'],
        [`${campo}_desc`, 'ti-sort-descending-letters', 'Ordenar de la Z a la A'],
      ].map(([v, icono, texto]) => (
        <button
          key={v}
          type="button"
          style={OPCION(orden === v)}
          onClick={() => {
            onOrden(orden === v ? null : v);
            cerrar();
          }}
        >
          <i className={`ti ${icono}`} style={{ fontSize: 15 }} aria-hidden="true"></i>
          {texto}
        </button>
      ))}
    </div>
  );
}

/** Campo «contiene…» con Aplicar. */
export function TextoColumna({ placeholder, inicial = '', onAplicar, cerrar }) {
  const [v, setV] = useState(inicial);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onAplicar(v.trim());
        cerrar();
      }}
      style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
    >
      <input className="gt-ct-in" autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      <button type="submit" className="gt-ct-mini p" style={{ alignSelf: 'flex-end' }}>
        Aplicar
      </button>
    </form>
  );
}

export const OPCION_COLUMNA = OPCION;

/**
 * Valores de una columna con su recuento (sql/82), para marcar varios.
 * campo: 'cargo' | 'grupo' | 'institucion'. seleccion: array de valores.
 */
export function ValoresColumna({ campo, filtros, titulo, seleccion, onCambiar }) {
  const [valores, setValores] = useState(null);
  const [q, setQ] = useState('');
  useEffect(() => {
    let vivo = true;
    fetch('/api/contactos/facetas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filtros, campo }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => vivo && setValores(j?.valores || []))
      .catch(() => vivo && setValores([]));
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campo]);

  if (valores === null) return <span style={{ fontSize: 12, color: GRIS }}>Cargando…</span>;
  if (valores.length === 0) return null;
  const t = q.trim().toLowerCase();
  const visibles = t ? valores.filter((x) => x.v.toLowerCase().includes(t)) : valores;
  const marcar = (v) => onCambiar(seleccion.includes(v) ? seleccion.filter((x) => x !== v) : [...seleccion, v]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {titulo ? <span style={{ fontSize: 11.5, color: GRIS }}>{titulo}</span> : null}
      {valores.length > 8 ? (
        <CampoBusqueda atajo={false} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" aria-label={`Buscar en ${titulo || campo}`} />
      ) : null}
      <div style={{ maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
        {visibles.map((x) => (
          <label key={x.v} className="gt-ct-chk" style={{ justifyContent: 'space-between', padding: '4px 2px', cursor: 'pointer' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <input type="checkbox" checked={seleccion.includes(x.v)} onChange={() => marcar(x.v)} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.v}</span>
            </span>
            <span style={{ fontSize: 11.5, color: GRIS, flexShrink: 0 }}>{miles(x.n)}</span>
          </label>
        ))}
      </div>
      {seleccion.length > 0 ? (
        <button type="button" style={OPCION(false)} onClick={() => onCambiar([])}>
          <i className="ti ti-x" style={{ fontSize: 14 }} aria-hidden="true"></i> Quitar selección
        </button>
      ) : null}
    </div>
  );
}
