const express = require('express');
const db = require('../db');

const router = express.Router();

/*
  RUTA PÚBLICA (sin login): seguimiento del estado de un vehículo por patente.
  Solo devuelve datos NO sensibles: marca, modelo, año, estado y fechas.
  Nunca devuelve: cliente, RUT, teléfono, correo, diagnóstico ni montos.
*/

// Formatos chilenos: 4 letras + 2 números (BCDF12) o 2 letras + 4 números (AB1234). Igual que en la landing.
const PATENTE_VALIDA = /^([A-Z]{4}[0-9]{2}|[A-Z]{2}[0-9]{4})$/;

// Límite simple por IP: 20 consultas por minuto (evita que alguien "barra" patentes)
const VENTANA_MS = 60 * 1000;
const MAX_CONSULTAS = 20;
const consultasPorIp = new Map();

function limitarConsultas(req, res, next) {
  const ip = req.ip || req.headers['x-forwarded-for'] || 'desconocida';
  const ahora = Date.now();
  const recientes = (consultasPorIp.get(ip) || []).filter((t) => ahora - t < VENTANA_MS);

  if (recientes.length >= MAX_CONSULTAS) {
    return res.status(429).json({ error: 'Demasiadas consultas. Intenta de nuevo en un minuto.' });
  }

  recientes.push(ahora);
  consultasPorIp.set(ip, recientes);

  // Limpieza ocasional para que el Map no crezca sin control
  if (consultasPorIp.size > 5000) {
    for (const [clave, tiempos] of consultasPorIp) {
      if (!tiempos.some((t) => ahora - t < VENTANA_MS)) consultasPorIp.delete(clave);
    }
  }
  return next();
}

// Convierte el texto libre de "estado" en una etapa: 0 ingresada, 1 pendiente, 2 en proceso, 3 terminada
function etapaDeEstado(estado) {
  const e = String(estado || '').toLowerCase();
  if (e.includes('termin')) return 3;
  if (e.includes('proces')) return 2;
  if (e.includes('pend')) return 1;
  if (e.includes('ingres')) return 0;
  return -1; // estado desconocido
}

router.get('/:patente', limitarConsultas, async (req, res) => {
  try {
    const patente = String(req.params.patente || '')
      .replace(/[\s-]/g, '')
      .toUpperCase();

    if (!PATENTE_VALIDA.test(patente)) {
      return res.status(400).json({ error: 'Ingresa una patente válida.' });
    }

    const rawTaller = req.query.id_taller;
    const idTallerFiltro = rawTaller && /^\d+$/.test(String(rawTaller)) ? Number(rawTaller) : null;

    const vehRes = idTallerFiltro
      ? await db.query(
          `SELECT v.id_vehiculo, v.patente, v.marca, v.modelo, v.anio, t.nombre AS nombre_taller
           FROM vehiculo v
           LEFT JOIN taller t ON t.id_taller = v.id_taller
           WHERE UPPER(REPLACE(REPLACE(TRIM(v.patente), '-', ''), ' ', '')) = $1
             AND v.id_taller = $2
           LIMIT 1`,
          [patente, idTallerFiltro]
        )
      : await db.query(
          `SELECT v.id_vehiculo, v.patente, v.marca, v.modelo, v.anio, t.nombre AS nombre_taller
           FROM vehiculo v
           LEFT JOIN taller t ON t.id_taller = v.id_taller
           WHERE UPPER(REPLACE(REPLACE(TRIM(v.patente), '-', ''), ' ', '')) = $1
           LIMIT 1`,
          [patente]
        );

    if (!vehRes.rows.length) {
      return res.status(404).json({
        error: 'No encontramos un vehículo con esa patente en nuestro taller.',
      });
    }

    const vehiculo = vehRes.rows[0];

    const ordRes = await db.query(
      `SELECT id_ot, fecha_ingreso, estado
       FROM orden_trabajo
       WHERE id_vehiculo = $1
       ORDER BY fecha_ingreso DESC NULLS LAST, id_ot DESC
       LIMIT 5`,
      [vehiculo.id_vehiculo]
    );

    const ordenes = ordRes.rows.map((o) => ({
      numero_orden: o.id_ot,
      fecha_ingreso: o.fecha_ingreso,
      estado: o.estado,
      etapa: etapaDeEstado(o.estado),
    }));

    return res.json({
      taller: vehiculo.nombre_taller || null,
      vehiculo: {
        patente: vehiculo.patente,
        marca: vehiculo.marca,
        modelo: vehiculo.modelo,
        anio: vehiculo.anio,
      },
      orden_actual: ordenes[0] || null,
      historial: ordenes.slice(1),
    });
  } catch (error) {
    console.error('Error en GET /api/seguimiento/:patente:', error);
    return res.status(500).json({ error: 'No pudimos consultar el estado. Intenta nuevamente.' });
  }
});

module.exports = router;