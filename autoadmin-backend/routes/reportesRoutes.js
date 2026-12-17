const express = require('express');
const db = require('../db');

const router = express.Router();

/*
  REPORTES (solo administrador; se monta con soloAdmin en server.js).
  Todos los reportes reciben ?desde=YYYY-MM-DD&hasta=YYYY-MM-DD&agrupar=dia|semana|mes
  y están acotados al taller del usuario (req.idTaller).

  Complementan al Dashboard (que muestra el estado actual y períodos relativos a hoy):
  aquí se elige cualquier período, hay trazabilidad completa y todo es descargable.

  Criterios de fecha:
   - Órdenes ingresadas ........ fecha_ingreso dentro del período
   - Órdenes terminadas ........ estado = 'Terminado' y fecha_cierre dentro del período
                                 (si la orden es antigua y no tiene fecha_cierre, se usa fecha_ingreso)
   - Facturado ................. total_estimado de las órdenes terminadas (repuestos + mano de obra, sin IVA)
   - Movimientos de inventario . fecha del movimiento dentro del período
*/

const AGRUPACIONES = { dia: 'day', semana: 'week', mes: 'month' };
const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DIAS = 400;

const dosDigitos = (n) => String(n).padStart(2, '0');
const aFechaIso = (d) => `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`;

function leerPeriodo(req, res, next) {
  const hoy = new Date();
  const hace30 = new Date();
  hace30.setDate(hoy.getDate() - 29);

  const desde = String(req.query.desde || aFechaIso(hace30));
  const hasta = String(req.query.hasta || aFechaIso(hoy));
  const agrupar = String(req.query.agrupar || 'semana');

  if (!FECHA_ISO.test(desde) || !FECHA_ISO.test(hasta)) {
    return res.status(400).json({ error: 'Fechas inválidas. Usa el formato AAAA-MM-DD.' });
  }
  const d1 = new Date(`${desde}T00:00:00`);
  const d2 = new Date(`${hasta}T00:00:00`);
  // Rechaza fechas inexistentes (p. ej. 2026-02-31) que JavaScript "corrige" en silencio
  if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime()) || aFechaIso(d1) !== desde || aFechaIso(d2) !== hasta) {
    return res.status(400).json({ error: 'Fecha inexistente en el período.' });
  }
  if (d1 > d2) {
    return res.status(400).json({ error: 'La fecha inicial no puede ser posterior a la final.' });
  }
  if ((d2 - d1) / 86400000 > MAX_DIAS) {
    return res.status(400).json({ error: `El período no puede superar ${MAX_DIAS} días.` });
  }
  if (!AGRUPACIONES[agrupar]) {
    return res.status(400).json({ error: 'Agrupación inválida. Usa dia, semana o mes.' });
  }

  req.periodo = { desde, hasta, agrupar, truncar: AGRUPACIONES[agrupar] };
  return next();
}

router.use(leerPeriodo);

function manejarError(res, nombre, error) {
  console.error(`Error en reporte ${nombre}:`, error);
  return res.status(500).json({ error: 'No se pudo generar el reporte' });
}

// ------------------------------------------------------------------
// ÓRDENES DE TRABAJO
// ------------------------------------------------------------------
router.get('/ordenes', async (req, res) => {
  try {
    const { desde, hasta } = req.periodo;
    const taller = req.idTaller;
    const LIMITE = 500;

    const [kpiRes, estadosRes, mecanicosRes, listadoRes, tiposRes] = await Promise.all([
      db.query(
        `SELECT
           COUNT(*) FILTER (
             WHERE o.estado = 'Terminado'
               AND COALESCE(o.fecha_cierre, o.fecha_ingreso) BETWEEN $2::date AND $3::date
           )::int AS ordenes_terminadas,
           ROUND(AVG(o.fecha_cierre - o.fecha_ingreso) FILTER (
             WHERE o.estado = 'Terminado' AND o.fecha_cierre BETWEEN $2::date AND $3::date
           ), 1)::float AS dias_promedio_cierre
         FROM orden_trabajo o
         WHERE o.id_taller = $1`,
        [taller, desde, hasta]
      ),
      db.query(
        `SELECT o.estado, COUNT(*)::int AS cantidad
         FROM orden_trabajo o
         WHERE o.id_taller = $1 AND o.fecha_ingreso BETWEEN $2::date AND $3::date
         GROUP BY o.estado
         ORDER BY cantidad DESC`,
        [taller, desde, hasta]
      ),
      db.query(
        `SELECT m.nombre AS mecanico,
                COUNT(*)::int AS asignadas,
                COUNT(*) FILTER (WHERE o.estado = 'Terminado')::int AS terminadas
         FROM ot_mecanico om
         JOIN orden_trabajo o ON o.id_ot = om.id_ot
         JOIN mecanico m ON m.id_mecanico = om.id_mecanico
         WHERE o.id_taller = $1 AND o.fecha_ingreso BETWEEN $2::date AND $3::date
         GROUP BY m.id_mecanico, m.nombre
         ORDER BY asignadas DESC, m.nombre`,
        [taller, desde, hasta]
      ),
      db.query(
        `SELECT o.id_ot,
                TO_CHAR(o.fecha_ingreso, 'YYYY-MM-DD') AS fecha_ingreso,
                TO_CHAR(o.fecha_cierre, 'YYYY-MM-DD') AS fecha_cierre,
                o.estado,
                o.tipo_servicio,
                v.patente,
                c.nombre_razon_social AS cliente,
                COALESCE(STRING_AGG(DISTINCT m.nombre, ', '), '') AS mecanicos,
                o.mano_obra::float AS mano_obra,
                o.total_estimado::float AS total
         FROM orden_trabajo o
         JOIN vehiculo v ON v.id_vehiculo = o.id_vehiculo
         LEFT JOIN cliente c ON c.id_cliente = v.id_cliente
         LEFT JOIN ot_mecanico om ON om.id_ot = o.id_ot
         LEFT JOIN mecanico m ON m.id_mecanico = om.id_mecanico
         WHERE o.id_taller = $1 AND o.fecha_ingreso BETWEEN $2::date AND $3::date
         GROUP BY o.id_ot, v.patente, c.nombre_razon_social
         ORDER BY o.fecha_ingreso DESC, o.id_ot DESC
         LIMIT ${LIMITE + 1}`,
        [taller, desde, hasta]
      ),
      // Órdenes terminadas y facturado del período según tipo de servicio
      db.query(
        `SELECT COALESCE(o.tipo_servicio, 'sin_clasificar') AS tipo,
                COUNT(*)::int AS terminadas,
                COALESCE(SUM(o.total_estimado), 0)::float AS facturado
         FROM orden_trabajo o
         WHERE o.id_taller = $1 AND o.estado = 'Terminado'
           AND COALESCE(o.fecha_cierre, o.fecha_ingreso) BETWEEN $2::date AND $3::date
         GROUP BY 1
         ORDER BY facturado DESC`,
        [taller, desde, hasta]
      )
    ]);

    const truncado = listadoRes.rows.length > LIMITE;
    res.json({
      periodo: { desde, hasta, agrupar: req.periodo.agrupar },
      kpi: kpiRes.rows[0],
      por_estado: estadosRes.rows,
      por_mecanico: mecanicosRes.rows,
      por_tipo: tiposRes.rows,
      listado: truncado ? listadoRes.rows.slice(0, LIMITE) : listadoRes.rows,
      truncado
    });
  } catch (error) {
    manejarError(res, 'ordenes', error);
  }
});

// ------------------------------------------------------------------
// INVENTARIO Y TRAZABILIDAD (repuesto -> OT -> vehículo -> cliente)
// ------------------------------------------------------------------
router.get('/inventario', async (req, res) => {
  try {
    const { desde, hasta, truncar } = req.periodo;
    const taller = req.idTaller;
    const LIMITE = 500;

    const [bajoRes, serieRes, movRes] = await Promise.all([
      db.query(
        `SELECT codigo, nombre, categoria, stock_actual, stock_minimo
         FROM repuesto
         WHERE id_taller = $1 AND stock_actual <= stock_minimo
         ORDER BY (stock_actual - stock_minimo), nombre
         LIMIT 200`,
        [taller]
      ),
      db.query(
        `SELECT TO_CHAR(DATE_TRUNC($4::text, m.fecha)::date, 'YYYY-MM-DD') AS periodo,
                COALESCE(SUM(ABS(m.cantidad)) FILTER (WHERE m.tipo = 'Entrada'), 0)::int AS entradas,
                COALESCE(SUM(ABS(m.cantidad)) FILTER (WHERE m.tipo = 'Salida'), 0)::int AS salidas
         FROM movimiento_inventario m
         JOIN repuesto r ON r.id_repuesto = m.id_repuesto
         WHERE r.id_taller = $1 AND m.fecha >= $2::date AND m.fecha < ($3::date + 1)
         GROUP BY 1
         ORDER BY 1`,
        [taller, desde, hasta, truncar]
      ),
      db.query(
        `SELECT m.id_movimiento,
                TO_CHAR(m.fecha, 'YYYY-MM-DD HH24:MI') AS fecha,
                r.codigo, r.nombre AS repuesto, r.categoria,
                m.tipo, ABS(m.cantidad)::int AS cantidad, m.anterior, m.nuevo,
                m.id_ot, v.patente, c.nombre_razon_social AS cliente,
                COALESCE(u.email, 'Sistema') AS responsable,
                m.motivo
         FROM movimiento_inventario m
         JOIN repuesto r ON r.id_repuesto = m.id_repuesto
         LEFT JOIN orden_trabajo o ON o.id_ot = m.id_ot
         LEFT JOIN vehiculo v ON v.id_vehiculo = o.id_vehiculo
         LEFT JOIN cliente c ON c.id_cliente = v.id_cliente
         LEFT JOIN usuario u ON u.id_usuario = m.id_usuario
         WHERE r.id_taller = $1 AND m.fecha >= $2::date AND m.fecha < ($3::date + 1)
         ORDER BY m.fecha DESC, m.id_movimiento DESC
         LIMIT ${LIMITE + 1}`,
        [taller, desde, hasta]
      )
    ]);

    const truncado = movRes.rows.length > LIMITE;
    res.json({
      periodo: { desde, hasta, agrupar: req.periodo.agrupar },
      stock_bajo: bajoRes.rows,
      serie: serieRes.rows,
      movimientos: truncado ? movRes.rows.slice(0, LIMITE) : movRes.rows,
      truncado
    });
  } catch (error) {
    manejarError(res, 'inventario', error);
  }
});

// ------------------------------------------------------------------
// CLIENTES
// ------------------------------------------------------------------
router.get('/clientes', async (req, res) => {
  try {
    const { desde, hasta } = req.periodo;
    const taller = req.idTaller;

    const result = await db.query(
      `SELECT c.id_cliente,
              c.nombre_razon_social AS cliente,
              c.rut,
              COUNT(DISTINCT o.id_ot)::int AS ordenes,
              COUNT(DISTINCT o.id_ot) FILTER (WHERE o.estado = 'Terminado')::int AS terminadas,
              COUNT(DISTINCT v.id_vehiculo)::int AS vehiculos,
              COALESCE(SUM(o.total_estimado) FILTER (WHERE o.estado = 'Terminado'), 0)::float AS monto,
              TO_CHAR(MAX(o.fecha_ingreso), 'YYYY-MM-DD') AS ultima_visita,
              (SELECT COUNT(*)::int
                 FROM cotizacion q
                 JOIN vehiculo vq ON vq.id_vehiculo = q.id_vehiculo
                WHERE vq.id_cliente = c.id_cliente AND q.id_taller = $1 AND q.estado = 'Emitida'
              ) AS cotizaciones_pendientes
       FROM cliente c
       JOIN vehiculo v ON v.id_cliente = c.id_cliente
       JOIN orden_trabajo o ON o.id_vehiculo = v.id_vehiculo
       WHERE c.id_taller = $1 AND o.id_taller = $1
         AND o.fecha_ingreso BETWEEN $2::date AND $3::date
       GROUP BY c.id_cliente, c.nombre_razon_social, c.rut
       ORDER BY ordenes DESC, monto DESC, c.nombre_razon_social
       LIMIT 100`,
      [taller, desde, hasta]
    );

    res.json({ periodo: { desde, hasta, agrupar: req.periodo.agrupar }, clientes: result.rows });
  } catch (error) {
    manejarError(res, 'clientes', error);
  }
});

// ------------------------------------------------------------------
// PRODUCTOS (repuestos usados en las OT del período)
// ------------------------------------------------------------------
router.get('/productos', async (req, res) => {
  try {
    const { desde, hasta } = req.periodo;
    const taller = req.idTaller;

    const [categoriasRes, repuestosRes] = await Promise.all([
      db.query(
        `SELECT r.categoria,
                SUM(orr.cantidad)::int AS unidades,
                COALESCE(SUM(orr.cantidad * orr.precio_unitario), 0)::float AS monto,
                COUNT(DISTINCT orr.id_ot)::int AS ordenes
         FROM ot_repuesto orr
         JOIN orden_trabajo o ON o.id_ot = orr.id_ot
         JOIN repuesto r ON r.id_repuesto = orr.id_repuesto
         WHERE o.id_taller = $1 AND o.fecha_ingreso BETWEEN $2::date AND $3::date
         GROUP BY r.categoria
         ORDER BY monto DESC, unidades DESC`,
        [taller, desde, hasta]
      ),
      db.query(
        `SELECT r.codigo, r.nombre, r.categoria,
                SUM(orr.cantidad)::int AS unidades,
                COALESCE(SUM(orr.cantidad * orr.precio_unitario), 0)::float AS monto,
                COUNT(DISTINCT orr.id_ot)::int AS ordenes,
                r.stock_actual
         FROM ot_repuesto orr
         JOIN orden_trabajo o ON o.id_ot = orr.id_ot
         JOIN repuesto r ON r.id_repuesto = orr.id_repuesto
         WHERE o.id_taller = $1 AND o.fecha_ingreso BETWEEN $2::date AND $3::date
         GROUP BY r.id_repuesto, r.codigo, r.nombre, r.categoria, r.stock_actual
         ORDER BY unidades DESC, monto DESC
         LIMIT 20`,
        [taller, desde, hasta]
      )
    ]);

    res.json({
      periodo: { desde, hasta, agrupar: req.periodo.agrupar },
      por_categoria: categoriasRes.rows,
      top_repuestos: repuestosRes.rows
    });
  } catch (error) {
    manejarError(res, 'productos', error);
  }
});

module.exports = router;
