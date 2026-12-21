// =====================================================================
// DOSSIER DE UN PROYECTO (21-12-2026)
// lib/dossier.js
//
// Proyectos dejó de ser un espacio de trabajo con editor: GovTalent pone
// los datos (asunto, quién decide, contactos del directorio, novedades)
// y el dossier se exporta a la herramienta donde trabaja cada consultora.
// Maquetas «Exportar dossier» y «Dossier exportado».
//
// Solo navegador: dibuja el mapa y el isotipo en un canvas y genera el
// archivo con docx o pptxgenjs, que se cargan al exportar (import
// dinámico) para no engordar la página.
//
// Sin puntos medios en el texto: separamos con comas o espacios.
// =====================================================================

import { ISOTIPO_NEGRO_SVG } from '@/lib/isotipoSvg';
import { posicionLabel } from '@/lib/proyectos';

const MORADO = '#6d5aef';
const COLOR_POS = { 'A favor': MORADO, Neutral: '#a8a49c', 'En contra': '#d97706' };
const PIE = 'Resumen generado con GovTalent';
const TEXTO_POS = { 'A favor': '4B3CC4', Neutral: '57534E', 'En contra': '9A4B07' };

export function fechaLarga(d = new Date()) {
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function influenciaLabel(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 'Media';
  if (n >= 66) return 'Alta';
  if (n >= 33) return 'Media';
  return 'Baja';
}

function iniciales(nombre) {
  return String(nombre || '')
    .replace(/\(.*?\)/g, '')
    .split(/\s+/)
    .filter((w) => /^[A-Za-zÁÉÍÓÚÑÜáéíóúñü]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

function nombreCorto(n) {
  const s = String(n || '').trim();
  if (s.length <= 28) return s;
  const ac = s.match(/\(([^)]{2,10})\)\s*$/);
  return ac ? ac[1] : `${s.slice(0, 26)}…`;
}

function lienzo(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

async function aBytes(canvas) {
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
  return new Uint8Array(await blob.arrayBuffer());
}

/** El mapa de quién decide, en PNG (2× para que se lea impreso). */
export async function dibujarMapa(actores) {
  const W = 1120;
  const H = 680;
  const M = { l: 40, r: 20, t: 20, b: 40 };
  const c = lienzo(W, H);
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);
  const aw = W - M.l - M.r;
  const ah = H - M.t - M.b;
  const mx = M.l + aw / 2;
  const my = M.t + ah / 2;
  g.fillStyle = '#fdf6ee';
  g.fillRect(M.l, M.t, aw / 2, ah / 2);
  g.fillStyle = '#f6f4fe';
  g.fillRect(mx, M.t, aw / 2, ah / 2);
  g.strokeStyle = '#dcdbd4';
  g.setLineDash([6, 6]);
  g.beginPath();
  g.moveTo(mx, M.t);
  g.lineTo(mx, M.t + ah);
  g.moveTo(M.l, my);
  g.lineTo(M.l + aw, my);
  g.stroke();
  g.setLineDash([]);
  g.font = '600 20px Helvetica, Arial, sans-serif';
  g.fillStyle = '#9a4b07';
  g.fillText('Riesgo: deciden y están en contra', M.l + 14, M.t + 30);
  g.fillStyle = MORADO;
  const t2 = 'Aliados que deciden';
  g.fillText(t2, M.l + aw - 14 - g.measureText(t2).width, M.t + 30);
  g.font = '20px Helvetica, Arial, sans-serif';
  g.fillStyle = '#8b8780';
  g.fillText('En contra', M.l, H - 12);
  const tp = 'Posición';
  g.fillText(tp, mx - g.measureText(tp).width / 2, H - 12);
  const tf = 'A favor';
  g.fillText(tf, M.l + aw - g.measureText(tf).width, H - 12);
  g.save();
  g.translate(22, my);
  g.rotate(-Math.PI / 2);
  const ti = 'Influencia';
  g.fillText(ti, -g.measureText(ti).width / 2, 0);
  g.restore();

  for (const a of actores) {
    const p = Number.isFinite(Number(a.posicion)) ? Number(a.posicion) : 50;
    const i = Number.isFinite(Number(a.influencia)) ? Number(a.influencia) : 50;
    const x = M.l + (p / 100) * aw;
    const y = M.t + (1 - i / 100) * ah;
    g.beginPath();
    g.arc(x, y, 18, 0, Math.PI * 2);
    g.fillStyle = '#ffffff';
    g.fill();
    g.beginPath();
    g.arc(x, y, 15, 0, Math.PI * 2);
    g.fillStyle = COLOR_POS[posicionLabel(a.posicion)];
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = '700 13px Helvetica, Arial, sans-serif';
    const ini = iniciales(a.nombre);
    g.fillText(ini, x - g.measureText(ini).width / 2, y + 5);
    g.font = '500 17px Helvetica, Arial, sans-serif';
    const n = nombreCorto(a.nombre);
    const tw = g.measureText(n).width;
    const lx = Math.min(x + 24, W - M.r - tw - 8);
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.fillRect(lx - 4, y - 12, tw + 8, 24);
    g.fillStyle = '#1a1a18';
    g.fillText(n, lx, y + 6);
  }
  return { bytes: await aBytes(c), w: W, h: H };
}

/** El isotipo en negro, en PNG. */
export async function isotipoPng(alto = 120) {
  const ancho = Math.round((alto * 888) / 788);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(ISOTIPO_NEGRO_SVG)}`;
  await img.decode();
  const c = lienzo(ancho, alto);
  c.getContext('2d').drawImage(img, 0, 0, ancho, alto);
  return { bytes: await aBytes(c), w: ancho, h: alto };
}

function b64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(bin);
}

function descargar(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function nombreArchivo(nombre, ext) {
  const base = String(nombre || 'Proyecto')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 _-]/g, '')
    .trim()
    .slice(0, 80);
  return `Dossier ${base || 'Proyecto'}.${ext}`;
}

function lineaContacto(c) {
  if (!c) return 'Sin contacto publicado';
  return [c.email, c.telefono].filter(Boolean).join('   ');
}

/**
 * Datos del dossier:
 * { titulo, cliente, objetivo, asuntos: [texto], hito: texto|null,
 *   actores: [{ nombre, descripcion, posicion, influencia, nota, contacto }],
 *   novedades: [{ fecha, titulo }], incluir: { resumen, mapa, actores, novedades, notas } }
 */
export async function exportarWord(d) {
  const docx = await import('docx');
  const { Document, Packer, Paragraph, TextRun, ImageRun, AlignmentType, Table, TableRow, TableCell, WidthType, BorderStyle, Footer } = docx;
  const iso = await isotipoPng(120);
  const sinBorde = { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } };
  const linea = { style: BorderStyle.SINGLE, size: 4, color: 'EEEDE8' };
  const h2 = (t) => new Paragraph({ spacing: { before: 320, after: 120 }, children: [new TextRun({ text: t, bold: true, size: 26, font: 'Arial' })] });
  const p = (t, o = {}) => new Paragraph({ spacing: { after: 100 }, children: [new TextRun({ text: t, size: o.size || 21, color: o.color || '2B2A27', bold: o.bold, font: 'Arial' })] });

  const hijos = [
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: { ...sinBorde, insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE } },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              borders: sinBorde,
              children: [
                new Paragraph({ children: [new TextRun({ text: 'DOSSIER', bold: true, size: 17, color: '6D5AEF', font: 'Arial' })] }),
                new Paragraph({ children: [new TextRun({ text: fechaLarga(), size: 18, color: '8B8780', font: 'Arial' })] }),
              ],
            }),
            new TableCell({
              borders: sinBorde,
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [new ImageRun({ type: 'png', data: iso.bytes, transformation: { width: 34, height: 30 } })],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
    new Paragraph({ spacing: { before: 300, after: 80 }, children: [new TextRun({ text: d.titulo, bold: true, size: 40, font: 'Arial' })] }),
  ];
  if (d.cliente) hijos.push(p(`Preparado para ${d.cliente}`, { color: '4A4843' }));

  if (d.incluir.resumen) {
    if (d.objetivo) {
      hijos.push(h2('Objetivo'));
      hijos.push(p(d.objetivo));
    }
    if (d.asuntos.length || d.hito) {
      hijos.push(h2('Dónde está'));
      for (const a of d.asuntos) hijos.push(p(a));
      if (d.hito) hijos.push(p(`Próximo hito: ${d.hito}`, { color: '4A4843' }));
    }
  }

  if (d.incluir.mapa && d.actores.length) {
    const mapa = await dibujarMapa(d.actores);
    hijos.push(h2('Quién decide'));
    hijos.push(new Paragraph({ children: [new ImageRun({ type: 'png', data: mapa.bytes, transformation: { width: 600, height: Math.round((600 * mapa.h) / mapa.w) } })] }));
  }

  if (d.incluir.actores && d.actores.length) {
    hijos.push(h2('Actores'));
    const filas = d.actores.map(
      (a) =>
        new TableRow({
          children: [
            new TableCell({
              borders: { top: linea, bottom: linea, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
              children: [
                new Paragraph({ children: [new TextRun({ text: a.nombre, bold: true, size: 21, font: 'Arial' })] }),
                ...(a.descripcion ? [new Paragraph({ children: [new TextRun({ text: a.descripcion, size: 19, color: '4A4843', font: 'Arial' })] })] : []),
                new Paragraph({ children: [new TextRun({ text: lineaContacto(a.contacto), size: 18, color: '6E6A63', font: 'Arial' })] }),
                ...(d.incluir.notas && a.nota ? [new Paragraph({ children: [new TextRun({ text: `Nota: ${a.nota}`, size: 18, italics: true, color: '6E6A63', font: 'Arial' })] })] : []),
              ],
            }),
            new TableCell({
              width: { size: 22, type: WidthType.PERCENTAGE },
              borders: { top: linea, bottom: linea, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
              children: [
                new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: posicionLabel(a.posicion), bold: true, size: 18, color: TEXTO_POS[posicionLabel(a.posicion)], font: 'Arial' })] }),
                new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `Influencia ${influenciaLabel(a.influencia).toLowerCase()}`, size: 17, color: '8B8780', font: 'Arial' })] }),
              ],
            }),
          ],
        })
    );
    hijos.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: filas }));
  }

  if (d.incluir.novedades && d.novedades.length) {
    hijos.push(h2('Novedades'));
    for (const n of d.novedades) hijos.push(p(`${n.fecha}   ${n.titulo}`));
  }

  const doc = new Document({
    sections: [
      {
        properties: { page: { margin: { top: 1200, bottom: 1200, left: 1300, right: 1300 } } },
        footers: { default: new Footer({ children: [new Paragraph({ children: [new TextRun({ text: PIE, size: 16, color: 'A8A49C', font: 'Arial' })] })] }) },
        children: hijos,
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  descargar(blob, nombreArchivo(d.titulo, 'docx'));
}

export async function exportarPowerPoint(d) {
  const mod = await import('pptxgenjs');
  const PptxGenJS = mod.default || mod;
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  const iso = await isotipoPng(120);
  const isoData = `data:image/png;base64,${b64(iso.bytes)}`;
  const base = (s) => {
    s.background = { color: 'FFFFFF' };
    s.addImage({ data: isoData, x: 12.35, y: 0.35, w: 0.5, h: 0.44 });
    s.addText(PIE, { x: 0.5, y: 7.05, w: 8, h: 0.3, fontSize: 9, color: 'A8A49C', fontFace: 'Arial' });
  };
  const titulo = (s, t) => s.addText(t, { x: 0.5, y: 0.35, w: 11.5, h: 0.6, fontSize: 24, bold: true, color: '1A1A18', fontFace: 'Arial' });

  const s1 = pptx.addSlide();
  base(s1);
  s1.addText('DOSSIER', { x: 0.7, y: 2.3, w: 6, h: 0.3, fontSize: 12, bold: true, color: '6D5AEF', fontFace: 'Arial' });
  s1.addText(fechaLarga(), { x: 0.7, y: 2.6, w: 6, h: 0.3, fontSize: 12, color: '8B8780', fontFace: 'Arial' });
  s1.addText(d.titulo, { x: 0.7, y: 3.0, w: 11.5, h: 1.2, fontSize: 34, bold: true, color: '1A1A18', fontFace: 'Arial' });
  if (d.cliente) s1.addText(`Preparado para ${d.cliente}`, { x: 0.7, y: 4.2, w: 11, h: 0.4, fontSize: 16, color: '4A4843', fontFace: 'Arial' });

  if (d.incluir.resumen && (d.objetivo || d.asuntos.length || d.hito)) {
    const s = pptx.addSlide();
    base(s);
    titulo(s, 'Objetivo y tramitación');
    const partes = [];
    if (d.objetivo) partes.push({ text: `${d.objetivo}\n\n`, options: { fontSize: 16, color: '2B2A27' } });
    for (const a of d.asuntos) partes.push({ text: `${a}\n`, options: { fontSize: 14, color: '2B2A27', bullet: true } });
    if (d.hito) partes.push({ text: `\nPróximo hito: ${d.hito}`, options: { fontSize: 14, color: '6D5AEF', bold: true } });
    s.addText(partes, { x: 0.5, y: 1.2, w: 12, h: 5.5, valign: 'top', fontFace: 'Arial' });
  }

  if (d.incluir.mapa && d.actores.length) {
    const s = pptx.addSlide();
    base(s);
    titulo(s, 'Quién decide');
    const mapa = await dibujarMapa(d.actores);
    const w = 9.6;
    s.addImage({ data: `data:image/png;base64,${b64(mapa.bytes)}`, x: 1.85, y: 1.1, w, h: (w * mapa.h) / mapa.w });
  }

  if (d.incluir.actores && d.actores.length) {
    for (let i = 0; i < d.actores.length; i += 8) {
      const s = pptx.addSlide();
      base(s);
      titulo(s, i === 0 ? 'Actores' : 'Actores (sigue)');
      const filas = [
        ['Nombre', 'Cargo', 'Posición', 'Contacto'].map((t) => ({ text: t, options: { bold: true, color: '6E6A63', fontSize: 11 } })),
        ...d.actores.slice(i, i + 8).map((a) => [
          { text: a.nombre, options: { bold: true, fontSize: 12 } },
          { text: a.descripcion || '', options: { fontSize: 11, color: '4A4843' } },
          { text: posicionLabel(a.posicion), options: { fontSize: 11, color: TEXTO_POS[posicionLabel(a.posicion)], bold: true } },
          { text: lineaContacto(a.contacto), options: { fontSize: 10, color: '6E6A63' } },
        ]),
      ];
      s.addTable(filas, { x: 0.5, y: 1.2, w: 12.3, colW: [3.2, 4.1, 1.5, 3.5], fontFace: 'Arial', border: { type: 'solid', pt: 0.5, color: 'EEEDE8' }, rowH: 0.55 });
    }
  }

  if (d.incluir.novedades && d.novedades.length) {
    const s = pptx.addSlide();
    base(s);
    titulo(s, 'Novedades');
    s.addText(
      d.novedades.map((n) => ({ text: `${n.fecha}   ${n.titulo}\n`, options: { fontSize: 14, color: '2B2A27' } })),
      { x: 0.5, y: 1.2, w: 12, h: 5.5, valign: 'top', fontFace: 'Arial', paraSpaceAfter: 8 }
    );
  }

  await pptx.writeFile({ fileName: nombreArchivo(d.titulo, 'pptx') });
}
