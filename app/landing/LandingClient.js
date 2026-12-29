'use client';

/**
 * Landing pública de GovTalent (govtalent.app/ sin sesión).
 *
 * El marcado sale tal cual del diseño (template.json, generado a partir del
 * archivo de diseño de la landing) y aquí se pinta con React: los huecos
 * {{...}}, las listas (sc-for) y los condicionales (sc-if). La lógica de las
 * maquetas animadas (pestañas, escritura, enriquecimiento…) es la misma del
 * diseño, copiada abajo sin cambios.
 *
 * Se renderiza también en el servidor, así que todo el texto llega en el
 * HTML (lo que lee Google). Las animaciones arrancan al montar.
 */
import { Fragment, createElement, useEffect, useReducer, useRef } from 'react';
import TPL from './template.json';

class DCLogic {
  constructor(update) {
    this.state = {};
    this._update = update;
  }
  setState(patch) {
    this.state = Object.assign({}, this.state, patch);
    this._update();
  }
}

/* ---------- lógica del diseño (sin cambios) ---------- */
var GT_ASK = "Estoy analizando plataformas de inteligencia para asuntos públicos y quiero entender cómo GovTalent combina la vigilancia normativa con IA, los avisos en tiempo real y una base de datos de más de 30.000 personas de las instituciones públicas, con su cargo y su contacto, para ayudar a los equipos de asuntos públicos, comunicación corporativa y ventas B2G a anticiparse a la normativa y llegar a quien la tramita. Resume lo más destacado de https://govtalent.app con puntos clave sobre qué lo diferencia, para quién es más útil y un resumen final.";

class Component extends DCLogic {
componentDidMount() {
this.state = { t: 0 };
var mq = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
this.still = !!(mq && mq.matches);
if (this.still) { this.setState({ t: 9999 }); return; }
this.iv = setInterval(() => { this.setState({ t: ((this.state && this.state.t) || 0) + 1 }); }, 70);
}
componentWillUnmount() { clearInterval(this.iv); }
renderVals() {
var Q = ['Jefes de gabinete de los ministerios económicos', 'Directores generales del Ministerio de Industria', 'Asesores del Grupo Parlamentario Popular en el Congreso', 'Eurodiputados españoles y sus asistentes'];
var t = (this.state && this.state.t) || 0;
var per = 90, qi = Math.floor(t / per) % Q.length, k = t % per;
var typed = this.still ? Q[0] : Q[qi].slice(0, Math.min(Q[qi].length, k * 2));
var hl = this.still ? 0 : (k * 2 >= Q[qi].length ? qi : -1);
var on = '#f6f5f9', off = 'transparent';
var ii = this.still ? 1 : Math.floor(t / 35) % 4;
var n = this.still ? 3 : 1 + Math.floor(t / 28) % 3;
var P = ['Secretario de Estado', 'Subsecretario', 'Director general', 'Subdirector', 'Jefe de gabinete', 'Asesor', 'Técnico', 'Jefe de prensa', 'Diputado', 'Senador', 'Eurodiputado', 'Consejero', 'Alcalde', 'Concejal', 'Presidente', 'Secretario general', 'Diplomático'];
var off = this.still ? 0 : (Math.floor(t / 84) * 3) % P.length;
var puestos = []; for (var j = 0; j < n; j++) puestos.push({ label: P[(off + j) % P.length] });
return { typed: typed, sg0: hl === 0 ? on : off, sg1: hl === 1 ? on : off, sg2: hl === 2 ? on : off, sg3: hl === 3 ? on : off,
in0: ii === 0 ? on : off, in1: ii === 1 ? on : off, in2: ii === 2 ? on : off, in3: ii === 3 ? on : off,
puestos: puestos, nf: n, rot2: this.still ? 'Diputados' : ['Diputados', 'Técnicos', 'Asesores', 'Directores', 'Subsecretarios', 'Presidentes', 'Senadores', 'Alcaldes', 'Eurodiputados', 'Consejeros'][Math.floor(t / 30) % 10], rot: this.still ? 'empresa' : ['empresa', 'asociación', 'cliente', 'sector', 'proyecto'][Math.floor(t / 30) % 5] };
}
}

/* ---------- pintado de la plantilla ---------- */
const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
const ONLY_HOLE = /^\{\{\s*([^}]+?)\s*\}\}$/;

function lookup(expr, scope) {
  if (expr === 'true') return true;
  if (expr === 'false') return false;
  let v = scope;
  for (const k of expr.split('.')) {
    if (v == null) return undefined;
    v = v[k];
  }
  return v;
}
function value(str, scope) {
  if (typeof str !== 'string' || str.indexOf('{{') < 0) return str;
  const m = str.match(ONLY_HOLE);
  if (m) return lookup(m[1], scope);
  return str.replace(HOLE, (_, e) => {
    const v = lookup(e, scope);
    return v == null ? '' : String(v);
  });
}
function renderKids(kids, scope) {
  return kids.map((k, i) => renderNode(k, scope, i));
}
function renderNode(node, scope, key) {
  if (typeof node === 'string') {
    const v = value(node, scope);
    return v == null || v === false || v === true ? null : String(v);
  }
  const [tag, attrs, kids] = node;
  if (tag === 'sc-if') {
    return value(attrs.value, scope) ? createElement(Fragment, { key }, ...renderKids(kids, scope)) : null;
  }
  if (tag === 'sc-for') {
    const list = value(attrs.list, scope) || [];
    const as = attrs.as;
    return createElement(
      Fragment,
      { key },
      ...list.map((item, i) => createElement(Fragment, { key: i }, ...renderKids(kids, { ...scope, [as]: item })))
    );
  }
  const props = { key };
  for (const name in attrs) {
    const v = attrs[name];
    if (name === 'style') {
      const st = {};
      for (const p in v) st[p] = value(v[p], scope);
      props.style = st;
    } else if (name === 'className') {
      // Mismo prefijo que landing.css (l-), para no chocar con globals.css.
      const c = value(v, scope);
      props.className = c ? String(c).split(/\s+/).filter(Boolean).map((k) => 'l-' + k).join(' ') : undefined;
    } else {
      props[name] = value(v, scope);
    }
  }
  return createElement(tag, props, ...(kids.length ? renderKids(kids, scope) : []));
}

export default function LandingClient() {
  const [, force] = useReducer((x) => x + 1, 0);
  const ref = useRef(null);
  if (!ref.current) ref.current = new Component(() => force());
  useEffect(() => {
    const c = ref.current;
    c.componentDidMount();
    return () => c.componentWillUnmount();
  }, []);
  // Móvil y tableta: las maquetas de la plataforma se ven como en el
  // ordenador, reducidas al ancho disponible (no se recolocan).
  useEffect(() => {
    const fit = () => {
      document.querySelectorAll('.gtl [data-fit]').forEach((el) => {
        if (window.innerWidth > 900) {
          el.style.width = '';
          el.style.zoom = '';
          return;
        }
        const base = Number(el.dataset.fit);
        const pa = el.parentElement;
        const cs = getComputedStyle(pa);
        const disponible = pa.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        el.style.boxSizing = 'border-box';
        el.style.width = base + 'px';
        el.style.zoom = String(Math.min(1, disponible / base));
      });
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  // React no escribe el atributo muted en el HTML; sin él, el navegador no
  // reproduce solo el vídeo de producto.
  useEffect(() => {
    document.querySelectorAll('.gtl video').forEach((v) => {
      v.muted = true;
      const p = v.play && v.play();
      if (p && p.catch) p.catch(() => {});
    });
  }, []);
  const vals = ref.current.renderVals();
  return createElement('div', { className: 'gtl' }, ...TPL.map((n, i) => renderNode(n, vals, i)));
}

/**
 * El pie de la portada, para usarlo tal cual en otras páginas públicas
 * (p. ej. /sectores/energia). Los enlaces a secciones de la portada (#producto…)
 * se reescriben a /#producto para que funcionen fuera de ella.
 */
function buscarPie(nodos) {
  for (const n of nodos) {
    if (!Array.isArray(n)) continue;
    if (n[0] === 'footer') return n;
    const r = buscarPie(n[2] || []);
    if (r) return r;
  }
  return null;
}
function anclasAPortada(n) {
  if (!Array.isArray(n)) return n;
  const [tag, attrs, kids] = n;
  const a = { ...attrs };
  if (typeof a.href === 'string' && a.href.startsWith('#')) a.href = '/' + a.href;
  return [tag, a, (kids || []).map(anclasAPortada)];
}
const PIE = anclasAPortada(buscarPie(TPL));

export function PieLanding() {
  const [gcopy, setGcopy] = useReducer((_, v) => v, false);
  const t = useRef(null);
  const askGemini = () => {
    try {
      if (navigator.clipboard) navigator.clipboard.writeText(GT_ASK);
    } catch (e) {}
    setGcopy(true);
    clearTimeout(t.current);
    t.current = setTimeout(() => setGcopy(false), 6000);
  };
  useEffect(() => () => clearTimeout(t.current), []);
  return createElement('div', { className: 'gtl' }, renderNode(PIE, { gcopy, askGemini }, 'pie'));
}

/**
 * La cabecera de la portada (logo, menú con Sectores y botones), para las
 * páginas públicas que la comparten (p. ej. /sectores/defensa-y-seguridad).
 */
function buscarCabecera(nodos) {
  for (const n of nodos) {
    if (!Array.isArray(n)) continue;
    if (n[0] === 'header') return n;
    const r = buscarCabecera(n[2] || []);
    if (r) return r;
  }
  return null;
}
function inicioAPortada(n) {
  if (!Array.isArray(n)) return n;
  const [tag, attrs, kids] = n;
  const a = { ...attrs };
  if (a.href === '#') a.href = '/';
  return [tag, a, (kids || []).map(inicioAPortada)];
}
const CABECERA = anclasAPortada(inicioAPortada(buscarCabecera(TPL)));

// La franja «Nuevo» que va encima de la cabecera en la portada.
function buscarFranja(nodos) {
  for (const n of nodos) {
    if (!Array.isArray(n)) continue;
    const hijos = n[2] || [];
    const i = hijos.findIndex((h) => Array.isArray(h) && h[0] === 'header');
    if (i >= 0) {
      for (let j = i - 1; j >= 0; j--) if (Array.isArray(hijos[j])) return hijos[j];
      return null;
    }
    const r = buscarFranja(hijos);
    if (r) return r;
  }
  return null;
}
const FRANJA = buscarFranja(TPL);

export function CabeceraLanding() {
  return createElement(
    Fragment,
    null,
    FRANJA ? renderNode(FRANJA, {}, 'franja') : null,
    renderNode(CABECERA, {}, 'cab')
  );
}
