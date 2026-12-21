'use client';

import { useEffect, useState } from 'react';
import { toast } from '@/lib/toast';
import { PLANES, USOS_CREDITOS, PACKS_PAGINA } from '@/lib/planes';
import { euros, miles } from '@/lib/precios';
import ComprarPack from '@/components/ComprarPack';
import ContratarPlan from '@/components/ContratarPlan';
import UsuariosDirectorio from '@/components/UsuariosDirectorio';

/**
 * Configuración › Plan para Basic, Professional y la cuenta gratuita
 * (maquetas E y F, 21-12-2026). Las cuentas antiguas (Vigilancia o el
 * Directorio de 350 €) siguen con CreditosPlan y BloquePlanCuenta.
 *
 * Recibe lo que devuelve api/plan (lib/planCuenta.js).
 */

const CARD = {
  background: '#fff',
  border: '1px solid #e5e4de',
  borderRadius: 14,
  padding: 24,
  display: 'flex',
  flexDirection: 'column',
  gap: 18,
  marginBottom: 16,
};
const GRIS = '#6e6a63';
const TEXTO = '#4a4843';
const BOTON = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: 38,
  padding: '0 16px',
  borderRadius: 9,
  fontSize: 13.5,
  fontWeight: 600,
  fontFamily: 'inherit',
  textDecoration: 'none',
  whiteSpace: 'nowrap',
  background: '#fff',
  color: '#1a1a18',
  border: '1px solid #dcdbd4',
  cursor: 'pointer',
};

function fecha(v) {
  if (!v) return null;
  return new Date(v).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
}

function Barra({ parte, total }) {
  const p = total > 0 ? Math.min(100, Math.round((parte / total) * 100)) : 0;
  return (
    <div style={{ height: 6, borderRadius: 999, background: '#ebe9e2', overflow: 'hidden' }} aria-hidden="true">
      <div style={{ width: `${p}%`, height: '100%', background: '#6d5aef', borderRadius: 999 }}></div>
    </div>
  );
}

function Medidor({ titulo, valor, pie, parte, total }) {
  return (
    <div
      style={{
        flex: '1 1 200px',
        border: '1px solid #eeede8',
        borderRadius: 12,
        padding: '14px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}
    >
      <span style={{ fontSize: 12.5, color: GRIS }}>{titulo}</span>
      <b style={{ fontSize: 20, letterSpacing: '-.3px' }}>{valor}</b>
      {total != null ? <Barra parte={parte} total={total} /> : <span style={{ flex: 1 }}></span>}
      <span style={{ fontSize: 12, color: GRIS }}>{pie}</span>
    </div>
  );
}

function Etiqueta({ children }) {
  return (
    <span style={{ fontSize: 11, fontWeight: 600, borderRadius: 999, padding: '2px 8px', background: '#efecfd', color: '#4b3cc4' }}>
      {children}
    </span>
  );
}

export default function PlanCuenta({ datos }) {
  const [ocupado, setOcupado] = useState(false);
  const [avisoCompra, setAvisoCompra] = useState(false);
  const [creditos, setCreditos] = useState(datos.creditos || null);

  // Al volver del pago de un pack (?compra=ok): aviso y relectura, que el
  // webhook suma los créditos unos segundos después.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('compra') !== 'ok') return;
    setAvisoCompra(true);
    const releer = () =>
      fetch('/api/plan', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => j?.creditos && setCreditos(j.creditos))
        .catch(() => {});
    const t1 = setTimeout(releer, 3000);
    const t2 = setTimeout(releer, 8000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  async function abrirPortal() {
    if (ocupado) return;
    setOcupado(true);
    try {
      const res = await fetch('/api/stripe/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (data?.url) {
        window.location.href = data.url;
        return;
      }
      toast.error(data?.error || 'No hemos podido abrir la gestión de la suscripción');
    } catch {
      toast.error('No hemos podido conectar. Inténtalo de nuevo.');
    }
    setOcupado(false);
  }

  if (datos.plan === 'gratis') return <PlanGratis datos={datos} />;

  const plan = PLANES.find((p) => p.id === datos.plan);
  const renueva = fecha(datos.renueva);
  const estadoTexto =
    datos.estado === 'past_due'
      ? 'No hemos podido cobrar la última renovación. Revisa tu método de pago en Gestionar suscripción.'
      : datos.cancela
      ? `Cancelado, no se renovará.${renueva ? ` Mantienes el acceso hasta el ${renueva}.` : ''}`
      : `${euros(plan.precioAnual)} al año, sin IVA.${renueva ? ` Se renueva el ${renueva}.` : ''}`;
  const libres = datos.usuarios ? datos.usuarios.max - datos.usuarios.usados : 0;
  const renuevanCreditos = fecha(creditos?.renuevan);

  return (
    <>
      <section style={CARD}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <span style={{ fontSize: 12.5, color: GRIS }}>Tu plan</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
              <b style={{ fontSize: 24, letterSpacing: '-.4px' }}>{plan.nombre}</b>
              <Etiqueta>{datos.estado === 'past_due' ? 'Pago pendiente' : datos.cancela ? 'Cancelado' : 'Activo'}</Etiqueta>
            </div>
            <p style={{ margin: '6px 0 0', fontSize: 13.5, color: TEXTO }}>
              {datos.esTitular ? estadoTexto : `Formas parte del plan de ${datos.titular}, que es quien lo gestiona.`}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {datos.esTitular && (
              <button type="button" style={BOTON} onClick={abrirPortal} disabled={ocupado}>
                {ocupado ? 'Abriendo…' : 'Gestionar suscripción'}
              </button>
            )}
            <a href="/precios" style={BOTON}>
              Ver planes
            </a>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Medidor
            titulo="Usuarios"
            valor={`${datos.usuarios.usados} de ${datos.usuarios.max}`}
            parte={datos.usuarios.usados}
            total={datos.usuarios.max}
            pie={
              datos.plan === 'basic'
                ? 'Basic es para una persona'
                : libres > 0
                ? `Puedes invitar a ${libres} ${libres === 1 ? 'persona' : 'personas'} más`
                : 'Ya tienes todos los usuarios del plan'
            }
          />
          <Medidor
            titulo="Agentes de monitorización"
            valor={`${datos.agentes.activos} de ${datos.agentes.limite}`}
            parte={datos.agentes.activos}
            total={datos.agentes.limite}
            pie={datos.plan === 'professional' ? 'Activos en toda la cuenta' : 'Activos a la vez'}
          />
        </div>
      </section>

      {creditos && (
        <section style={CARD}>
          <div>
            <span style={{ fontSize: 12.5, color: GRIS }}>Créditos disponibles</span>
            <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: '-.6px', marginTop: 4 }}>{miles(creditos.disponibles)}</div>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: TEXTO }}>
              Se usan para buscar datos en otras fuentes fuera de GovTalent. Solo se gastan si encontramos el dato.
            </p>
          </div>
          {avisoCompra && (
            <div style={{ fontSize: 13, background: '#faf9ff', border: '1px solid #e6e2fb', borderRadius: 10, padding: '10px 12px' }}>
              Hemos recibido tu compra. Los créditos se suman en unos segundos.
            </div>
          )}
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Medidor
              titulo="Del plan este mes"
              valor={`${miles(creditos.mensualesDisponibles)} de ${miles(creditos.mensuales)}`}
              parte={creditos.mensualesDisponibles}
              total={creditos.mensuales}
              pie={renuevanCreditos ? `Se recargan el ${renuevanCreditos}` : 'Se recargan cada mes'}
            />
            <Medidor
              titulo="Comprados"
              valor={miles(creditos.comprados)}
              pie="No caducan. Se usan después de los del mes."
            />
          </div>
          <div>
            <h3 style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 600 }}>Comprar créditos</h3>
            <div className="pp-packs">
              {PACKS_PAGINA.map((p) => (
                <ComprarPack
                  key={p.creditos}
                  creditos={p.creditos}
                  cifra={miles(p.creditos)}
                  precio={euros(p.precio)}
                  ahorro={p.ahorro}
                  volver="plan"
                />
              ))}
            </div>
            <p style={{ margin: '10px 0 0', fontSize: 12.5, color: GRIS }}>Precios sin IVA. Los créditos son de toda la cuenta.</p>
          </div>
          <details style={{ borderTop: '1px solid #eeede8', paddingTop: 14 }}>
            <summary style={{ fontSize: 13.5, fontWeight: 600, cursor: 'pointer' }}>Qué gasta créditos</summary>
            <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0 }}>
              {USOS_CREDITOS.map((u) => (
                <li
                  key={u.t}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '8px 0', fontSize: 13, borderTop: '1px solid #f2f1ec' }}
                >
                  <span>{u.t}</span>
                  <span className="pp-pill">{u.c} créditos</span>
                </li>
              ))}
            </ul>
          </details>
        </section>
      )}

      {datos.plan === 'professional' && datos.esTitular && (
        <section style={CARD}>
          <div>
            <b style={{ fontSize: 16 }}>Equipo</b>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: TEXTO }}>
              Hasta 3 usuarios a la vez. Comparten créditos, agentes, listas y proyectos.
            </p>
          </div>
          <UsuariosDirectorio />
        </section>
      )}
    </>
  );
}

function PlanGratis({ datos }) {
  const g = datos.gratis || { contactosUsados: 0, contactosDe: 3 };
  return (
    <>
      <section style={CARD}>
        <div>
          <span style={{ fontSize: 12.5, color: GRIS }}>Tu plan</span>
          <div style={{ marginTop: 4 }}>
            <b style={{ fontSize: 24, letterSpacing: '-.4px' }}>Gratuito</b>
          </div>
          <p style={{ margin: '6px 0 0', fontSize: 13.5, color: TEXTO }}>
            Una muestra del directorio, 3 búsquedas en AI Finder, 3 contactos y 1 agente con resumen semanal.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Medidor
            titulo="Contactos gratis"
            valor={`${g.contactosUsados} de ${g.contactosDe}`}
            parte={g.contactosUsados}
            total={g.contactosDe}
            pie="Para ver el correo de una persona"
          />
          <Medidor
            titulo="Agentes de monitorización"
            valor={`${datos.agentes?.activos || 0} de ${datos.agentes?.limite || 1}`}
            parte={datos.agentes?.activos || 0}
            total={datos.agentes?.limite || 1}
            pie="Resumen cada lunes"
          />
        </div>
      </section>
      <section style={CARD}>
        <b style={{ fontSize: 16 }}>Pasa a un plan de pago</b>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          {PLANES.map((p) => (
            <div
              key={p.id}
              style={{ flex: '1 1 280px', border: '1px solid #e5e4de', borderRadius: 12, padding: 18, display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              <span style={{ fontSize: 12.5, color: GRIS }}>{p.usuarios}</span>
              <b style={{ fontSize: 18 }}>{p.nombre}</b>
              <div>
                <b style={{ fontSize: 26, letterSpacing: '-.5px' }}>{euros(p.precioAnual)}</b>{' '}
                <span style={{ fontSize: 13, color: GRIS }}>al año</span>
              </div>
              <span style={{ fontSize: 13, color: TEXTO, flex: 1 }}>
                {p.id === 'basic'
                  ? 'Directorio completo, 30 créditos al mes y 5 agentes.'
                  : 'Todo lo de Basic, 90 créditos al mes y 15 agentes para el equipo.'}
              </span>
              <ContratarPlan plan={p.id} nombre={p.nombre} />
            </div>
          ))}
        </div>
        <a href="/precios" style={{ fontSize: 13, fontWeight: 500, color: '#6d5aef' }}>
          Comparar planes
        </a>
      </section>
    </>
  );
}
