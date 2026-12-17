const express = require('express');
const db = require('../db');

const router = express.Router();

/*
  RUTA PÚBLICA (sin login): seguimiento del estado de un vehículo con patente y código.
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

    // El código va en una cabecera para que no quede escrito en los registros de URL
    const codigo = String(req.get('x-codigo-seguimiento') || '').replace(/[\s-]/g, '').toUpperCase();
    if (!/^[0-9A-F]{8}$/.test(codigo)) {
      return res.status(400).json({ error: 'Ingresa el código de 8 caracteres que te entregó el taller.' });
    }

    // Patente y código deben coincidir en la misma orden
    const ordRes = await db.query(
      `SELECT o.id_ot, o.fecha_ingreso, o.estado,
              v.patente, v.marca, v.modelo, v.anio, t.nombre AS nombre_taller
       FROM orden_trabajo o
       JOIN vehiculo v ON v.id_vehiculo = o.id_vehiculo AND v.id_taller = o.id_taller
       LEFT JOIN taller t ON t.id_taller = v.id_taller
       WHERE UPPER(REPLACE(REPLACE(TRIM(v.patente), '-', ''), ' ', '')) = $1
         AND o.codigo_seguimiento = $2
       LIMIT 1`,
      [patente, codigo]
    );

    if (!ordRes.rows.length) {
      return res.status(404).json({ error: 'La patente y el código no coinciden.' });
    }

    const vehiculo = ordRes.rows[0];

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
      historial: [],
    });
  } catch (error) {
    console.error('Error en GET /api/seguimiento/:patente:', error);
    return res.status(500).json({ error: 'No pudimos consultar el estado. Intenta nuevamente.' });
  }
});

module.exports = router;