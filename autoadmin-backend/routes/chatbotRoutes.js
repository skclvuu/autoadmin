const express = require('express');
const db = require('../db');

const router = express.Router();
const memoriaPorUsuario = new Map();

function obtenerClaveUsuario(req) {
  return String(
    req.user?.id ||
      req.user?.id_usuario ||
      req.user?.email ||
      req.headers.authorization ||
      'anonimo'
  );
}

async function consultarGemini(prompt) {
  if (!process.env.GEMINI_API_KEY) {
    return null;
  }

  const { GoogleGenAI } = await import('@google/genai');
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  const res = await ai.models.generateContent({
    model,
    contents: prompt,
    config: { temperature: 0.2 },
  });

  return (res.text || '').trim() || null;
}

router.post('/limpiar', (req, res) => {
  const clave = obtenerClaveUsuario(req);
  memoriaPorUsuario.delete(clave);
  return res.json({ contexto_limpiado: true });
});

router.post('/preguntar', async (req, res) => {
  try {
    const pregunta = String(req.body?.pregunta || '').trim();
    if (!pregunta) {
      return res.status(400).json({ error: 'Debes enviar una pregunta.' });
    }

    const clave = obtenerClaveUsuario(req);
    const historial = memoriaPorUsuario.get(clave) || [];
    const textoLower = pregunta.toLowerCase();

    // 1. Alertas de inventario / stock crítico
    if (textoLower.includes('inventario') || textoLower.includes('stock') || textoLower.includes('alerta')) {
      const repRes = await db.query(
        `SELECT id_repuesto, codigo, nombre, stock_actual, stock_minimo, ubicacion
         FROM repuesto
         WHERE COALESCE(stock_actual, 0) <= COALESCE(stock_minimo, 0)
         ORDER BY stock_actual ASC, id_repuesto ASC
         LIMIT 30`
      );

      const repuestos = repRes.rows.map((r) => {
        const actual = Number(r.stock_actual || 0);
        const minimo = Number(r.stock_minimo || 0);
        return {
          ...r,
          critico: actual <= minimo,
          unidades_para_superar_minimo: Math.max(0, minimo - actual + 1),
        };
      });

      const criticos = repuestos.filter((r) => r.stock_actual > 0 && r.critico).length;
      const agotados = repuestos.filter((r) => r.stock_actual <= 0).length;

      const resumenIa = await consultarGemini(
        `Resume en 2 frases breves estas alertas de inventario de un taller mecánico: ${JSON.stringify(repuestos.slice(0, 10))}`
      );

      const payload = {
        tipo: 'repuestos',
        respuesta:
          resumenIa ||
          `Se encontraron ${repuestos.length} repuestos en stock crítico o agotado (${agotados} agotados y ${criticos} críticos).`,
        total: repuestos.length,
        truncado: repuestos.length >= 30,
        repuestos,
        resumen_inventario: {
          total_repuestos: repuestos.length,
          repuestos_criticos: criticos,
          repuestos_agotados: agotados,
          unidades_totales: repuestos.reduce((acc, item) => acc + Number(item.stock_actual || 0), 0),
        },
      };

      memoriaPorUsuario.set(clave, [...historial.slice(-8), { pregunta, tipo: payload.tipo }]);
      return res.json(payload);
    }

    // 2. Cotizaciones
    if (textoLower.includes('cotiz')) {
      const cotRes = await db.query(
        `SELECT id_cotizacion, fecha_cotizacion, estado, nombre_cliente, vehiculo, patente, total
         FROM cotizacion
         ORDER BY id_cotizacion DESC
         LIMIT 25`
      );
      const cotizaciones = cotRes.rows;
      const totales = cotizaciones.map((c) => Number(c.total || 0));
      const suma = totales.reduce((a, b) => a + b, 0);

      const payload = {
        tipo: 'cotizaciones',
        respuesta: `Se consultaron ${cotizaciones.length} cotizaciones recientes en el sistema.`,
        total: cotizaciones.length,
        truncado: cotizaciones.length >= 25,
        cotizaciones,
        resumen_economico: {
          suma_total: suma,
          promedio_total: totales.length ? Math.round(suma / totales.length) : 0,
          mayor_total: totales.length ? Math.max(...totales) : 0,
          menor_total: totales.length ? Math.min(...totales) : 0,
        },
      };

      memoriaPorUsuario.set(clave, [...historial.slice(-8), { pregunta, tipo: payload.tipo }]);
      return res.json(payload);
    }

    // 3. Órdenes / actividad / finanzas
    const [ordRes, statsRes] = await Promise.all([
      db.query(
        `SELECT id_ot AS numero_orden, fecha_ingreso AS fecha_servicio, estado, diagnostico AS trabajo, total_estimado
         FROM orden_trabajo
         ORDER BY id_ot DESC
         LIMIT 25`
      ),
      db.query(
        `SELECT
           COUNT(*)::int AS total_ordenes,
           COUNT(DISTINCT id_vehiculo)::int AS vehiculos_atendidos,
           COUNT(DISTINCT id_cliente)::int AS clientes_atendidos,
           COUNT(*) FILTER (WHERE LOWER(COALESCE(estado, '')) LIKE '%termin%')::int AS terminadas,
           COUNT(*) FILTER (WHERE LOWER(COALESCE(estado, '')) LIKE '%pend%')::int AS pendientes,
           COUNT(*) FILTER (WHERE LOWER(COALESCE(estado, '')) LIKE '%proces%')::int AS en_proceso,
           COUNT(*) FILTER (WHERE LOWER(COALESCE(estado, '')) LIKE '%ingres%')::int AS ingresadas,
           COALESCE(SUM(total_estimado), 0)::numeric AS suma_estimada
         FROM orden_trabajo`
      ),
    ]);

    const stats = statsRes.rows[0] || {};
    const totalOrdenes = Number(stats.total_ordenes || 0);
    const terminadas = Number(stats.terminadas || 0);
    const conocidos =
      terminadas +
      Number(stats.pendientes || 0) +
      Number(stats.en_proceso || 0) +
      Number(stats.ingresadas || 0);

    const resumenIa = await consultarGemini(
      `Responde de forma breve y clara en español a esta consulta del taller "${pregunta}" usando estos datos: ${JSON.stringify(stats)}`
    );

    const payload = {
      tipo: 'estadisticas',
      respuesta:
        resumenIa ||
        `Hay ${totalOrdenes} órdenes registradas con un monto estimado acumulado de $${Number(stats.suma_estimada || 0).toLocaleString('es-CL')}.`,
      total: totalOrdenes,
      resumen_estadistico: {
        ...stats,
        otros_estados: Math.max(0, totalOrdenes - conocidos),
        porcentaje_terminadas: totalOrdenes ? (terminadas / totalOrdenes) * 100 : 0,
      },
      ordenes: ordRes.rows,
    };

    memoriaPorUsuario.set(clave, [...historial.slice(-8), { pregunta, tipo: payload.tipo }]);
    return res.json(payload);
  } catch (error) {
    console.error('Error en /api/chatbot/preguntar:', error);
    return res.status(500).json({ error: error.message || 'Error al procesar la consulta del chatbot.' });
  }
});
router.post('/patente/recomendacion-ia', async (req, res) => {
  try {
    const { vehiculo, cliente, ordenes } = req.body || {}
    const listaOrdenes = Array.isArray(ordenes) ? ordenes : []

    const resumen = await consultarGemini(
      `Eres asistente técnico de un taller mecánico en Chile. Redacta una recomendación breve (máximo 3 oraciones, en español, sin inventar datos) sobre revisión y mantenimiento preventivo para este vehículo: ${JSON.stringify({ vehiculo, cliente, ordenes: listaOrdenes.slice(0, 10) })}`
    )

    return res.json({ recomendacion: resumen || null })
  } catch (error) {
    console.error('Error en /api/patente/recomendacion-ia:', error)
    return res.status(500).json({ error: 'No se pudo generar la recomendación IA.' })
  }
})
// GET /api/consulta/:patente
router.get('/consulta/:patente', async (req, res) => {
  try {
    const patenteBuscada = String(req.params.patente || '').trim().toUpperCase();
    if (!patenteBuscada) {
      return res.status(400).json({ error: 'Debes indicar una patente.' });
    }

    const vehRes = await db.query(
      `SELECT
         v.id_vehiculo,
         v.patente,
         v.marca,
         v.modelo,
         v.anio,
         c.nombre AS nombre_cliente,
         c.rut,
         c.telefono,
         c.email
       FROM vehiculo v
       LEFT JOIN cliente c ON c.id_cliente = v.id_cliente
       WHERE UPPER(TRIM(v.patente)) = $1
       LIMIT 1`,
      [patenteBuscada]
    );

    if (!vehRes.rows.length) {
      return res.status(404).json({
        error: `No se encontró un vehículo con la patente ${patenteBuscada}.`
      });
    }

    const vehiculo = vehRes.rows[0];
    const histRes = await db.query(
      `SELECT
         id_ot AS id_orden,
         fecha_ingreso,
         diagnostico AS descripcion_falla,
         total_estimado,
         estado
       FROM orden_trabajo
       WHERE id_vehiculo = $1
       ORDER BY fecha_ingreso DESC NULLS LAST, id_ot DESC
       LIMIT 50`,
      [vehiculo.id_vehiculo]
    );

    return res.json({
      vehiculo,
      historial: histRes.rows
    });
  } catch (error) {
    console.error('Error en GET /api/consulta/:patente:', error);
    return res.status(500).json({ error: 'Error al consultar la patente.' });
  }
});

// POST /api/ia/analizar-vehiculo
router.post('/ia/analizar-vehiculo', async (req, res) => {
  try {
    const patenteBuscada = String(req.body?.patente || '').trim().toUpperCase();
    if (!patenteBuscada) {
      return res.status(400).json({ error: 'Falta la patente del vehículo.' });
    }

    const vehRes = await db.query(
      `SELECT id_vehiculo, patente, marca, modelo, anio
       FROM vehiculo
       WHERE UPPER(TRIM(patente)) = $1
       LIMIT 1`,
      [patenteBuscada]
    );

    if (!vehRes.rows.length) {
      return res.status(404).json({ error: 'Vehículo no encontrado para analizar.' });
    }

    const vehiculo = vehRes.rows[0];
    const histRes = await db.query(
      `SELECT id_ot AS id_orden, fecha_ingreso, diagnostico AS descripcion_falla, estado
       FROM orden_trabajo
       WHERE id_vehiculo = $1
       ORDER BY fecha_ingreso DESC NULLS LAST, id_ot DESC
       LIMIT 20`,
      [vehiculo.id_vehiculo]
    );

    const ordenes = histRes.rows;
    const modelo = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

    const prompt = [
      'Eres un asistente técnico de un taller mecánico en Chile.',
      'Analiza el vehículo y su historial de órdenes SIN incluir datos personales.',
      'Responde ÚNICAMENTE con este formato exacto en español:',
      'Posible falla futura: <1 a 2 frases orientativas>',
      'Se recomienda: <1 a 2 frases prácticas de inspección o mantenimiento>',
      `Vehículo: ${JSON.stringify({
        patente: vehiculo.patente,
        marca: vehiculo.marca,
        modelo: vehiculo.modelo,
        anio: vehiculo.anio
      })}`,
      `Órdenes: ${JSON.stringify(ordenes)}`
    ].join('\n');

    const textoIA = await consultarGemini(prompt);
    const analisis =
      textoIA ||
      'Posible falla futura: Desgaste progresivo en componentes de servicio o sistemas asociados a los diagnósticos previos.\nSe recomienda: Revisar los puntos pendientes del historial, verificar niveles y realizar una inspección preventiva en el taller.';

    return res.json({
      analisis,
      modelo,
      ordenes_analizadas: ordenes.length,
      fecha_analisis: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error en POST /api/ia/analizar-vehiculo:', error);
    return res.status(500).json({ error: 'Error al generar el análisis con IA.' });
  }
});
module.exports = router;