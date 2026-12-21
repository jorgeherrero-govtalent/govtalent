'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { createClient } from '@/lib/supabase/client';
import { toast } from '@/lib/toast';
import SelectorProyecto from '@/components/SelectorProyecto';
import UpgradeModal from '@/components/UpgradeModal';
import { PROYECTOS_VISIBLES } from '@/lib/proyectos';

/**
 * Botón de seguir, compartido por toda la plataforma.
 *
 * Un solo concepto en vez de tres. Antes había guardar, seguir y
 * compartir según la ficha, sin criterio común: guardar no avisaba de
 * nada y compartir llevaba a una pantalla de registro.
 *
 * Uso:
 *   <FollowButton kind="ley" refId="121/000021/0000" label="Proyecto..." />
 *   <FollowButton kind="expediente" refId="15352" label="..." variant="icon" />
 *
 * El color acompaña a la sección: morado en Regulatorio, verde en
 * Instituciones. Se deduce del tipo para no tener que pasarlo.
 */

// Qué se avisa de cada tipo. Es lo que dice el mensaje al seguir, y
// tiene que coincidir con las reglas de change_rules: prometer avisos
// que el motor no genera sería mentir.
const QUE_AVISAMOS = {
  ley: 'cuando cambie de fase, se designen ponentes o se acerque el plazo de enmiendas',
  actividad: 'cuando cambie de situación o se resuelva',
  expediente: 'cuando cambie de fase, se publiquen documentos o se acerque el plazo',
  procedimiento: 'cuando avance de fase o concluya',
  // Lo que el motor vigila de una consulta: la fecha de cierre y la
  // publicación del documento. Nada más, así que nada más se promete.
  consulta: 'cuando se mueva la fecha de cierre, se publique el documento o se acerque el plazo',
  diputado: 'cuando cambie de grupo o de comisión',
  // Las comisiones se siguen para saber qué entra en ellas, no quién
  // las preside: es la forma natural de cubrir un ámbito.
  comision: 'cuando entren asuntos nuevos o cambien sus portavoces',
  grupo: 'cuando presente iniciativas nuevas o cambie su composición',
  // De los miembros del Gobierno, además, su agenda pública
  // (app/api/sync/agenda-gobierno).
  cargo: 'si cambia de puesto o cesa, y de su agenda pública si es miembro del Gobierno',
  eurodiputado: 'cuando cambie de comisión o sea ponente de un procedimiento',
  direccion: 'cuando abra consultas nuevas o cambie su equipo',
  comisario: 'cuando se abran consultas bajo su cartera o cambie su gabinete',
  'comision-eu': 'cuando entren procedimientos nuevos o cambie su mesa',
  // El BOE ya está publicado: lo que puede cambiar es que otra norma
  // la modifique o la derogue.
  boe: 'si otra norma la modifica o la deroga',
  // Parlamentos autonómicos: cada trámite nuevo que lee el sync (ficha
  // del parlamento o boletín), incluidos plazos de enmiendas y ampliaciones.
  ccaa: 'de cada nuevo trámite: plazos de enmiendas y ampliaciones, ponencia, dictamen y votación',
};


/**
 * El botón de proyecto, bloqueado hasta que existan.
 *
 * Va dentro de este componente y no suelto en cada ficha: así aparece en
 * todas partes con el mismo aspecto, y el día que se active basta con
 * tocarlo aquí.
 */
function BotonProyecto({ onClick }) {
  const [hover, setHover] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      title="Añadir a un proyecto"
      aria-label="Añadir a un proyecto"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '6px 8px',
        borderRadius: 7,
        border: 'none',
        background: hover ? '#f0eefe' : 'transparent',
        color: hover ? '#6d5aef' : '#a8a49c',
        cursor: 'pointer',
        flexShrink: 0,
        transition: 'background .15s ease, color .15s ease',
      }}
    >
      <i className="ti ti-folder-plus" style={{ fontSize: 15 }} aria-hidden="true"></i>
    </button>
  );
}

/**
 * Los modales salen al <body> por un portal.
 *
 * Si se quedaran donde están, cualquier antepasado con `transform`
 * —el hover de las tarjetas de la home, por ejemplo— se convierte en el
 * bloque contenedor de sus hijos `position: fixed`, y el overlay deja de
 * ocupar la ventana para encajonarse dentro de la tarjeta.
 */
function EnElBody({ children }) {
  if (typeof document === 'undefined') return null;
  return createPortal(children, document.body);
}

/**
 * Solo el botón de proyecto, sin Seguir. Para fichas de cosas que se
 * pueden llevar a un proyecto pero de las que no hay avisos que dar: las
 * organizaciones del directorio (medios, partidos, patronales…), que no
 * tienen un motor que vigile sus cambios (05-10-2026).
 */
export function BotonSoloProyecto({ kind, refId, label }) {
  const [selector, setSelector] = useState(false);
  const [hover, setHover] = useState(false);
  if (!PROYECTOS_VISIBLES) return null;
  // Con texto, como el botón de Seguir de las demás fichas: solo el icono
  // en la cabecera no se entendería. Gris y sin morado, como la ficha.
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
      <button
        type="button"
        onClick={() => setSelector(true)}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 10px',
          borderRadius: 7,
          border: 'none',
          fontSize: 12.5,
          fontFamily: 'inherit',
          cursor: 'pointer',
          whiteSpace: 'nowrap',
          background: hover ? '#ebeae4' : '#f5f4f1',
          color: '#57534e',
          transition: 'background .15s ease',
        }}
      >
        <i className="ti ti-folder-plus" style={{ fontSize: 15 }} aria-hidden="true"></i>
        Añadir a proyecto
      </button>
      {selector && (
        <EnElBody>
          <SelectorProyecto kind={kind} refId={refId} label={label} onClose={() => setSelector(false)} />
        </EnElBody>
      )}
    </span>
  );
}

export default function FollowButton({ kind, refId, label, variant = 'button', className, conProyecto = true, conIconoProyecto = false }) {
  const supabase = createClient();
  const [siguiendo, setSiguiendo] = useState(false);
  const [userId, setUserId] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [hover, setHover] = useState(false);
  const [selector, setSelector] = useState(false);
  const [esPro, setEsPro] = useState(false);
  const [upsell, setUpsell] = useState(false);

  // Siempre morado, sin importar la sección. Seguir es un solo concepto
  // y tiene que verse igual en toda la plataforma: si en Instituciones
  // saliera verde y en Regulatorio morado, parecerían dos cosas
  // distintas.
  const color = '#6d5aef';
  const fondo = '#f0eefe';

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth?.user?.id || null;
      if (cancelled) return;
      setUserId(uid);
      if (!uid) {
        setCargando(false);
        return;
      }

      // Seguir es de Pro. Se consulta aquí y no en cada ficha para que
      // la regla viva en un solo sitio.
      const { data: perfil } = await supabase.from('users').select('plan').eq('id', uid).single();
      if (!cancelled) setEsPro(perfil?.plan === 'pro');
      const { data } = await supabase
        .from('follows')
        .select('id')
        .eq('user_id', uid)
        .eq('kind', kind)
        .eq('ref_id', String(refId))
        .limit(1)
        .maybeSingle();
      if (!cancelled) {
        setSiguiendo(!!data);
        setCargando(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [kind, refId]);

  async function alternar(e) {
    e?.preventDefault();
    e?.stopPropagation();
    if (!userId) {
      toast.info('Inicia sesión para seguir esto');
      return;
    }

    // Quien ya sigue algo desde antes puede dejar de seguirlo aunque no
    // sea Pro: bloquear la salida sería encerrarle en algo que no eligió.
    if (!esPro && !siguiendo) {
      setUpsell(true);
      return;
    }

    if (siguiendo) {
      // Se cambia primero y se revierte si falla: el botón responde al
      // instante y solo da marcha atrás si algo va mal.
      setSiguiendo(false);
      const { error } = await supabase
        .from('follows')
        .delete()
        .eq('user_id', userId)
        .eq('kind', kind)
        .eq('ref_id', String(refId));
      if (error) {
        setSiguiendo(true);
        toast.error('No se ha podido dejar de seguir');
        return;
      }
      toast.info('Has dejado de seguirlo', {
        action: { label: 'Deshacer', onClick: () => seguir(true) },
      });
      return;
    }

    seguir();
  }

  async function seguir(silencioso = false) {
    setSiguiendo(true);
    const { error } = await supabase.from('follows').insert({
      user_id: userId,
      kind,
      ref_id: String(refId),
      label: (label || '').slice(0, 200),
    });
    if (error) {
      setSiguiendo(false);
      toast.error('No se ha podido seguir');
      return;
    }
    if (!silencioso) {
      // El mensaje explica qué va a pasar: es la pedagogía en el momento
      // en que importa, sin necesidad de tooltips permanentes.
      // Las licitaciones aún no tienen avisos (llegarán con sus alarmas):
      // no se promete lo que todavía no se envía.
      if (kind === 'licitacion') toast('La tienes en Seguimiento.');
      else toast(`Te avisaremos ${QUE_AVISAMOS[kind] || 'cuando haya novedades'}.`);
    }
  }

  if (cargando) return null;

  // --- Variante icono: para listados, donde el texto sobra -----------
  //
  // Con conProyecto sale también el botón de proyecto al lado, en el
  // mismo formato de icono. Las dos acciones son igual de habituales en
  // una lista y separarlas obliga a entrar en la ficha para una de las
  // dos. La variante antigua sigue intacta: `conProyecto` es false por
  // defecto SOLO en esta variante, para no cambiar de golpe todos los
  // listados que ya la usan.
  if (variant === 'icon') {
    const boton = (
      <button
        type="button"
        onClick={alternar}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        aria-label={siguiendo ? 'Dejar de seguir' : 'Seguir'}
        title={siguiendo ? 'Dejar de seguir' : 'Seguir'}
        className={className}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 5,
          borderRadius: 6,
          border: 'none',
          background: hover ? fondo : 'transparent',
          color: siguiendo ? color : hover ? color : '#a8a49c',
          cursor: 'pointer',
          flexShrink: 0,
          transition: 'background .15s ease, color .15s ease',
        }}
      >
        <i className={`ti ti-bell${siguiendo ? '-filled' : ''}`} style={{ fontSize: 15 }} aria-hidden="true"></i>
      </button>
    );

    if (!conIconoProyecto || !PROYECTOS_VISIBLES) return boton;

    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
        {boton}
        <BotonProyecto onClick={() => setSelector(true)} />
        {selector && (
          <EnElBody>
            <SelectorProyecto kind={kind} refId={refId} label={label} onClose={() => setSelector(false)} />
          </EnElBody>
        )}
        {upsell && (
          <EnElBody>
            <UpgradeModal
              title="Seguir requiere suscripción"
              message="Sigue leyes, expedientes y personas, y recibe un aviso cuando se mueva algo. Con alertas, proyectos y el directorio completo."
              onClose={() => setUpsell(false)}
            />
          </EnElBody>
        )}
      </span>
    );
  }

  // --- Variante botón: para fichas ------------------------------------
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
    <button
      type="button"
      onClick={alternar}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '6px 10px',
        borderRadius: 7,
        border: 'none',
        fontSize: 12.5,
        cursor: 'pointer',
        whiteSpace: 'nowrap',
        background: siguiendo ? fondo : hover ? fondo : '#f5f4f1',
        color: siguiendo ? color : hover ? color : '#57534e',
        transition: 'background .15s ease, color .15s ease',
      }}
    >
      <i className={`ti ti-bell${siguiendo ? '-filled' : ''}`} style={{ fontSize: 15 }} aria-hidden="true"></i>
      {siguiendo ? 'Siguiendo' : 'Seguir'}
    </button>
    {conProyecto && PROYECTOS_VISIBLES && <BotonProyecto onClick={() => setSelector(true)} />}
    {selector && (
      <EnElBody>
        <SelectorProyecto kind={kind} refId={refId} label={label} onClose={() => setSelector(false)} />
      </EnElBody>
    )}
    {upsell && (
      <EnElBody>
        <UpgradeModal
          title="Seguir requiere suscripción"
          message="Sigue leyes, expedientes y personas, y recibe un aviso cuando se mueva algo. Con alertas, proyectos y el directorio completo."
          onClose={() => setUpsell(false)}
        />
      </EnElBody>
    )}
    </span>
  );
}
