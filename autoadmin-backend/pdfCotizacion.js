const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');

// ---------- Utilidades ----------

// Las fuentes estándar del PDF solo admiten caracteres Latin-1 (tildes y ñ sí).
// Cualquier otro carácter se reemplaza para que la generación nunca falle.
const limpiar = (valor) =>
  String(valor ?? '')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\u2026/g, '...')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '?')
    .trim();

const dinero = (n) => '$' + (Number(n) || 0).toLocaleString('es-CL');

const capitalizar = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

// Misma lógica que usa la pantalla de Cotizaciones para leer el campo "detalle"
function parsearDetalle(detalle, netoFallback) {
  const raw = String(detalle || '').trim();
  const partes = raw.split('|').map((p) => p.trim()).filter(Boolean);

  let servicio = 'Servicio automotriz';
  let nota = '';
  const items = [];
  const monto = (txt) => Number(String(txt || '').replace(/[^0-9]/g, '')) || 0;

  partes.forEach((parte, i) => {
    if (i === 0 && !parte.includes(':')) {
      servicio = parte;
      return;
    }
    const agregar = (descripcion) => {
      const v = monto(parte);
      if (v > 0) items.push({ descripcion, cantidad: 1, unitario: v, subtotal: v });
    };
    if (/^mo\s*:/i.test(parte)) return agregar('Mano de obra');
    if (/^repuestos\s*:/i.test(parte)) return agregar('Repuestos');
    if (/^otros\s*:/i.test(parte)) return agregar('Otros costos');
    if (/^nota\s*:/i.test(parte)) {
      nota = parte.replace(/^nota\s*:/i, '').trim();
      return;
    }
    if (i === 0) servicio = parte;
  });

  if (items.length === 0) {
    items.push({
      descripcion: servicio || raw || 'Servicio automotriz',
      cantidad: 1,
      unitario: netoFallback,
      subtotal: netoFallback
    });
  }

  return {
    servicio: capitalizar(servicio.toLowerCase()),
    nota: nota || 'Sin observaciones adicionales.',
    items
  };
}

function dividirEnLineas(texto, font, size, anchoMax) {
  const palabras = limpiar(texto).split(/\s+/).filter(Boolean);
  const lineas = [];
  let actual = '';
  for (const palabra of palabras) {
    const prueba = actual ? `${actual} ${palabra}` : palabra;
    if (font.widthOfTextAtSize(prueba, size) <= anchoMax) {
      actual = prueba;
    } else {
      if (actual) lineas.push(actual);
      actual = palabra;
    }
  }
  if (actual) lineas.push(actual);
  return lineas.length ? lineas : [''];
}

// ---------- Generador principal ----------

/**
 * @param {object} d
 * @param {number|string} d.id
 * @param {string|Date} [d.fecha]
 * @param {string} [d.estado]
 * @param {string} [d.patente]
 * @param {string} d.detalle
 * @param {number} d.total       Total con IVA incluido
 * @param {{nombre,rut,telefono,email,direccion}} d.cliente
 * @param {{nombre,rut,telefono,email,direccion,comuna,logo}} [d.taller]  logo como data URL
 * @returns {Promise<Buffer>}
 */
async function generarPdfCotizacion(d) {
  const total = Number(d.total) || 0;
  const neto = Math.round(total / 1.19);
  const iva = total - neto;
  const { servicio, nota, items } = parsearDetalle(d.detalle, neto);

  const fechaObj = d.fecha ? new Date(d.fecha) : new Date();
  const fechaLarga = Number.isNaN(fechaObj.getTime())
    ? '-'
    : fechaObj.toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });

  const pdf = await PDFDocument.create();
  pdf.setTitle(`Cotización N° ${d.id}`);
  pdf.setAuthor(d.taller?.nombre || 'AutoAdmin');

  const page = pdf.addPage([612, 792]); // Carta
  const { width, height } = page.getSize();
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const negrita = await pdf.embedFont(StandardFonts.HelveticaBold);

  const M = 42; // margen
  const ancho = width - M * 2;
  const oscuro = rgb(0.12, 0.16, 0.23);
  const gris = rgb(0.4, 0.45, 0.53);
  const azul = rgb(0.145, 0.388, 0.922);
  const linea = rgb(0.86, 0.89, 0.93);
  const fondoSuave = rgb(0.97, 0.98, 0.99);

  const texto = (t, x, y, { size = 10, font = normal, color = oscuro } = {}) =>
    page.drawText(limpiar(t), { x, y, size, font, color });

  const textoDerecha = (t, xDerecha, y, opts = {}) => {
    const { size = 10, font = normal } = opts;
    const w = font.widthOfTextAtSize(limpiar(t), size);
    texto(t, xDerecha - w, y, opts);
  };

  let y = height - M;

  // --- Encabezado con los datos del taller ---
  const t = d.taller || {};
  const nombreTaller = t.nombre || 'AutoAdmin';
  let xMarca = M;
  if (t.logo) {
    try {
      const img = t.logo.startsWith('data:image/png')
        ? await pdf.embedPng(t.logo)
        : await pdf.embedJpg(t.logo);
      const esc = Math.min(64 / img.width, 64 / img.height);
      page.drawImage(img, {
        x: M, y: y - img.height * esc,
        width: img.width * esc, height: img.height * esc
      });
      xMarca = M + img.width * esc + 12;
    } catch {
      // Logo dañado: se sigue sin él
    }
  }

  const anchoMarca = width - M - 190 - xMarca;
  let yMarca = y - 14;
  const marca = (valor, size, font, color) => {
    if (!valor) return;
    for (const ln of dividirEnLineas(valor, font, size, anchoMarca)) {
      texto(ln, xMarca, yMarca, { size, font, color });
      yMarca -= size + 3;
    }
  };
  marca(nombreTaller, 16, negrita, azul);
  marca(t.rut && `RUT: ${t.rut}`, 9, normal, gris);
  marca(t.telefono && `Teléfono: ${t.telefono}`, 9, normal, gris);
  marca(t.email, 9, normal, gris);
  marca([t.direccion, t.comuna].filter(Boolean).join(', '), 9, normal, gris);

  textoDerecha('COTIZACIÓN', width - M, y - 14, { size: 18, font: negrita });
  textoDerecha(`N° ${d.id}`, width - M, y - 31, { size: 13, font: negrita, color: azul });
  textoDerecha('DOCUMENTO NO TRIBUTARIO', width - M, y - 44, { size: 8, color: gris });

  y = Math.min(y - 66, yMarca - 2);
  page.drawLine({ start: { x: M, y }, end: { x: width - M, y }, thickness: 1.2, color: linea });
  y -= 18;
  texto(`Fecha: ${fechaLarga}`, M, y, { size: 10, color: gris });
  y -= 26;

  // --- Dos columnas: cliente / servicio ---
  const colAncho = ancho / 2 - 10;
  const xDer = M + ancho / 2 + 10;
  const bloque = (titulo, pares, x) => {
    let yy = y;
    texto(titulo, x, yy, { size: 9, font: negrita, color: azul });
    yy -= 5;
    page.drawLine({ start: { x, y: yy }, end: { x: x + colAncho, y: yy }, thickness: 0.8, color: linea });
    yy -= 14;
    for (const [etiqueta, valor] of pares) {
      if (!valor) continue;
      const prefijo = `${etiqueta}: `;
      const wPref = negrita.widthOfTextAtSize(prefijo, 10);
      const lineas = dividirEnLineas(valor, normal, 10, colAncho - wPref);
      texto(prefijo, x, yy, { size: 10, font: negrita });
      lineas.forEach((ln, i) => {
        texto(ln, x + wPref, yy - i * 13, { size: 10 });
      });
      yy -= lineas.length * 13 + 2;
    }
    return yy;
  };

  const c = d.cliente || {};
  const yIzq = bloque(
    'DATOS DEL CLIENTE',
    [
      ['Nombre', c.nombre || '-'],
      ['RUT', c.rut],
      ['Teléfono', c.telefono],
      ['Correo', c.email],
      ['Dirección', c.direccion]
    ],
    M
  );
  const yDer = bloque(
    'INFORMACIÓN DEL SERVICIO',
    [
      ['Patente', d.patente || '-'],
      ['Estado', d.estado || 'Emitida'],
      ['Servicio', servicio]
    ],
    xDer
  );
  y = Math.min(yIzq, yDer) - 14;

  // --- Tabla de ítems ---
  const colCant = M + ancho - 250;
  const colUnit = M + ancho - 150;
  const colSub = M + ancho - 8;

  page.drawRectangle({ x: M, y: y - 20, width: ancho, height: 20, color: oscuro });
  texto('DETALLE DE ÍTEMS Y SERVICIOS', M + 10, y - 14, { size: 9, font: negrita, color: rgb(1, 1, 1) });
  y -= 20;

  page.drawRectangle({ x: M, y: y - 20, width: ancho, height: 20, color: fondoSuave });
  texto('Descripción', M + 10, y - 14, { size: 9, font: negrita, color: gris });
  textoDerecha('Cantidad', colCant + 40, y - 14, { size: 9, font: negrita, color: gris });
  textoDerecha('Precio unitario', colUnit + 30, y - 14, { size: 9, font: negrita, color: gris });
  textoDerecha('Subtotal', colSub, y - 14, { size: 9, font: negrita, color: gris });
  y -= 20;

  for (const it of items) {
    const lineas = dividirEnLineas(capitalizar(it.descripcion), normal, 10, colCant - M - 20);
    const alto = Math.max(26, lineas.length * 13 + 12);
    lineas.forEach((ln, i) => texto(ln, M + 10, y - 17 - i * 13, { size: 10 }));
    textoDerecha(String(it.cantidad), colCant + 40, y - 17, { size: 10 });
    textoDerecha(dinero(it.unitario), colUnit + 30, y - 17, { size: 10 });
    textoDerecha(dinero(it.subtotal), colSub, y - 17, { size: 10, font: negrita });
    y -= alto;
    page.drawLine({ start: { x: M, y }, end: { x: M + ancho, y }, thickness: 0.6, color: linea });
  }
  y -= 20;

  // --- Observaciones ---
  const lineasNota = dividirEnLineas(nota, normal, 10, ancho - 24).slice(0, 8);
  const altoNota = 34 + lineasNota.length * 13;
  page.drawRectangle({
    x: M, y: y - altoNota, width: ancho, height: altoNota,
    color: fondoSuave, borderColor: linea, borderWidth: 0.8
  });
  texto('OBSERVACIONES', M + 12, y - 16, { size: 9, font: negrita, color: azul });
  lineasNota.forEach((ln, i) => texto(ln, M + 12, y - 32 - i * 13, { size: 10 }));
  y -= altoNota + 26;

  // --- Totales (derecha) y nota legal (izquierda) ---
  const xTot = M + ancho - 230;
  const fila = (etiqueta, valor, yy, destacado = false) => {
    if (destacado) {
      page.drawRectangle({ x: xTot, y: yy - 8, width: 230, height: 26, color: azul });
    }
    const col = destacado ? rgb(1, 1, 1) : oscuro;
    texto(etiqueta, xTot + 10, yy, { size: destacado ? 11 : 10, font: negrita, color: col });
    textoDerecha(valor, xTot + 220, yy, { size: destacado ? 12 : 10, font: negrita, color: col });
  };
  fila('MONTO NETO', dinero(neto), y);
  fila('IVA 19%', dinero(iva), y - 20);
  fila('MONTO TOTAL', dinero(total), y - 48, true);

  texto(`${nombreTaller} - Cotización de servicio`, M, y, { size: 9, font: negrita });
  texto('Documento referencial de presupuesto.', M, y - 13, { size: 9, color: gris });
  texto('No constituye factura ni comprobante de pago.', M, y - 26, { size: 9, color: gris });

  return Buffer.from(await pdf.save());
}

module.exports = { generarPdfCotizacion, parsearDetalle };
