// =====================================================================
// PLANES — lo que enseña la página /precios (diciembre 2026)
// lib/planes.js
//
// Basic, Professional y Company. Solo suscripción anual, precios sin IVA.
// Decisión de Jorge (21-12-2026), recogida en el documento «GovTalent:
// precios, créditos y límites (diciembre 2026)».
//
// Cobro: Stripe, precios basic_anual y professional_anual (lib/plans.js).
// Límites: sql/156 (créditos 30/90, agentes 5/15, 2 invitados en
// Professional). Con CONTRATACION_ONLINE a false los botones vuelven a
// abrir un correo de alta.
// Sin dependencias: lo puede usar cualquier componente.
// =====================================================================

import { CREDITOS_CORREO, CREDITOS_VERIFICAR, CREDITOS_BUSCAR_FUERA } from '@/lib/costesCreditos';

export const CONTRATACION_ONLINE = true;
export const CORREO_ALTAS = 'hola@govtalent.app';
// «Hablar con nosotros» (Company): la agenda de Jorge para reservar una llamada.
export const CALENDARIO_COMPANY = 'https://calendar.app.google/R3fLhBSRFrygyyN76';

export const PLANES = [
  {
    id: 'basic',
    nombre: 'Basic',
    icono: 'ti-user',
    usuarios: '1 usuario',
    precioAnual: 470,
    nota: 'Para una persona',
    creditosMes: 30,
    agentes: 5,
    incluye: [
      { t: 'Directorio y Base de datos completos, con correos' },
      { t: '30 créditos al mes' },
      { t: 'AI Finder sin límite dentro del directorio' },
      { t: '5 agentes de monitorización', beta: true },
      { t: 'Licitaciones', beta: true },
      { t: 'Listas y exportación' },
      { t: 'Tareas' },
      { t: 'Conexión con Claude y ChatGPT (MCP)' },
      { t: 'Extensión de Chrome' },
    ],
  },
  {
    id: 'professional',
    nombre: 'Professional',
    icono: 'ti-users',
    usuarios: 'Hasta 3 usuarios simultáneos',
    precioAnual: 1290,
    // Frente a 3 Basic (3 × 470 = 1.410 €): 1.290 € es un 9 % menos.
    nota: 'Ahorra 9 % frente a 3 Basic',
    creditosMes: 90,
    agentes: 15,
    antes: 'Todo lo de Basic, y además:',
    incluye: [
      { t: 'Hasta 3 usuarios trabajando a la vez' },
      { t: '90 créditos al mes, para todo el equipo' },
      { t: '15 agentes de monitorización', beta: true },
      { t: 'Tareas asignables a tu equipo' },
      { t: 'Listas y proyectos compartidos' },
      { t: 'Onboarding y formación para tu equipo' },
    ],
  },
];

export const COMPANY = {
  nombre: 'Company',
  subtitulo: 'Para consultoras, patronales y grandes equipos',
  antes: 'Todo lo de Professional, y además:',
  incluye: [
    { t: 'Agentes de seguimiento legislativo a medida', d: 'Configurados con tu equipo para tus sectores, clientes y normas.' },
    { t: 'Usuarios y equipos a medida', d: 'Sin tope de usuarios simultáneos, con créditos según tu equipo.' },
    { t: 'Integraciones a medida', d: 'Con tu CRM, tu intranet o tus herramientas internas.' },
  ],
};

// Lo que gasta cada acción (los números salen de lib/costesCreditos.js).
export const USOS_CREDITOS = [
  { t: 'Encontrar el correo de una persona', c: CREDITOS_CORREO },
  { t: 'Comprobar que un correo probable existe', c: CREDITOS_VERIFICAR },
  { t: 'Buscar personas que no están en el directorio (cada 20)', c: CREDITOS_BUSCAR_FUERA },
  { t: 'Ver la foto y trayectoria de una persona que no está en el directorio', c: 5 },
];

// Packs de la página nueva. El ahorro se calcula sobre el precio por
// crédito del pack pequeño.
export const PACKS_PAGINA = [
  { creditos: 100, precio: 35 },
  { creditos: 500, precio: 150 },
  { creditos: 2000, precio: 490 },
].map((p, _i, todos) => {
  const base = todos[0].precio / todos[0].creditos;
  const ahorro = Math.round((1 - p.precio / (p.creditos * base)) * 100);
  return { ...p, ahorro: ahorro > 0 ? ahorro : 0 };
});

export function correoAlta(plan) {
  const asunto = plan ? `Quiero contratar GovTalent ${plan}` : 'Quiero hablar sobre GovTalent Company';
  return `mailto:${CORREO_ALTAS}?subject=${encodeURIComponent(asunto)}`;
}
