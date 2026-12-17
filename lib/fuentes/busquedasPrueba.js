// Las cinco búsquedas del banco. Los sectores van en inglés porque así los
// guardan los proveedores; los cargos, en los dos idiomas.
export const BUSQUEDAS = [
  {
    id: 'energia',
    frase: 'Directores de asuntos públicos de empresas energéticas en España',
    filtros: { cargos: ['Asuntos Públicos', 'Public Affairs', 'Relaciones Institucionales', 'Institutional Relations'], sectores: ['Utilities', 'Oil and Gas', 'Renewable Energy', 'Electric Power Generation'], pais: 'Spain' },
  },
  {
    id: 'farma',
    frase: 'Responsables de relaciones institucionales en farmacéuticas en España',
    filtros: { cargos: ['Relaciones Institucionales', 'Institutional Relations', 'Market Access', 'Public Affairs', 'Government Affairs'], sectores: ['Pharmaceutical', 'Biotechnology'], pais: 'Spain' },
  },
  {
    id: 'consultoras',
    frase: 'Socios y directores de consultoras de asuntos públicos en España',
    filtros: { cargos: ['Socio', 'Socia', 'Partner', 'Director', 'Directora', 'Managing Director'], palabrasEmpresa: ['public affairs', 'asuntos públicos', 'lobbying', 'government relations'], pais: 'Spain' },
  },
  {
    id: 'patronales',
    frase: 'Secretarios y directores generales de patronales y asociaciones en España',
    filtros: { cargos: ['Secretario General', 'Secretaria General', 'Director General', 'Directora General', 'Secretary General'], sectores: ['Industry Associations', 'Non-profit Organizations', 'Civic and Social Organizations'], pais: 'Spain' },
  },
  {
    id: 'defensa',
    frase: 'Relaciones institucionales en empresas de defensa de más de 200 empleados en España',
    filtros: { cargos: ['Relaciones Institucionales', 'Institutional Relations', 'Public Affairs', 'Government Relations'], sectores: ['Defense', 'Aviation and Aerospace', 'Space Manufacturing'], empleadosMin: 200, pais: 'Spain' },
  },
];
