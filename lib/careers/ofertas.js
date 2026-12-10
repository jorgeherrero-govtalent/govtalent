/** Campos de una oferta que manda el formulario del administrador. */
export function filaOferta(b) {
  const t = (v, n = 300) => (v == null ? null : String(v).trim().slice(0, n) || null);
  const fila = {
    empresa_id: b.empresa_id || null,
    tipo: b.tipo === 'practicas' ? 'practicas' : 'empleo',
    titulo: t(b.titulo, 200),
    area: t(b.area, 120),
    ubicacion: t(b.ubicacion, 120),
    modalidad: ['presencial', 'hibrido', 'remoto'].includes(b.modalidad) ? b.modalidad : null,
    jornada: t(b.jornada, 120),
    descripcion: t(b.descripcion, 10000),
    requisitos: (Array.isArray(b.requisitos) ? b.requisitos : String(b.requisitos || '').split('\n'))
      .map((r) => String(r).trim())
      .filter(Boolean)
      .slice(0, 30),
    inscripcion: b.inscripcion === 'externa' ? 'externa' : 'plataforma',
    url_externa: t(b.url_externa, 1000),
    cierra_el: /^\d{4}-\d{2}-\d{2}$/.test(b.cierra_el || '') ? b.cierra_el : null,
  };
  if (fila.url_externa && !/^(https?:\/\/|mailto:)/i.test(fila.url_externa)) fila.url_externa = `https://${fila.url_externa}`;
  if (!fila.empresa_id) return { falta: 'Elige la empresa.' };
  if (!fila.titulo) return { falta: 'Escribe el puesto.' };
  if (fila.inscripcion === 'externa' && !fila.url_externa) return { falta: 'Escribe el enlace de la web de la empresa.' };
  if (fila.inscripcion === 'plataforma') fila.url_externa = null;
  return { fila };
}

