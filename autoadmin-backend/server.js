require('dotenv').config();
const chatbotRoutes = require('./routes/chatbotRoutes');
const express = require('express');
const {
  helmet, corsConfig, limiteGeneral, limiteLogin,
  limiteCorreos, limiteChatbot, verificarToken, soloRoles
} = require('./middlewares/seguridad');
const db = require('./db'); // Conexión a PostgreSQL (Pool de pg)
const path = require('path');
const cron = require('node-cron');
const authRoutes = require('./routes/authRoutes');
const bcrypt = require('bcrypt');
const { generarPdfCotizacion } = require('./pdfCotizacion');
const app = express();
const PORT = process.env.PORT || 3000;

if (!process.env.JWT_SECRET) {
  console.error('Falta JWT_SECRET en el archivo .env');
  process.exit(1);
}

const ROLES_ADMIN = ['Administrador', 'Admin'];
const soloAdmin = soloRoles(...ROLES_ADMIN);

const escapeHtml = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

// ==========================================
// SEGURIDAD Y MIDDLEWARES GLOBALES
// ==========================================
app.set('trust proxy', 1);
app.use(helmet());
app.use(corsConfig);
app.use(express.json({ limit: '100kb' }));
app.use('/api', limiteGeneral);

// ==========================================
// RUTAS PÚBLICAS (sin token)
// ==========================================
app.use('/api/auth/login', limiteLogin);
app.use('/api/auth', authRoutes);
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// Seguimiento público por patente
app.use('/api/seguimiento', require('./routes/seguimientoRoutes'));

// ==========================================
// DESDE AQUÍ TODO /api EXIGE TOKEN
// ==========================================
app.use('/api', verificarToken);

app.use('/api', (req, res, next) => {
  const idTaller = req.usuario?.id_taller;
  if (!idTaller) {
    return res.status(401).json({ error: 'Token sin taller asociado' });
  }
  req.idTaller = idTaller;
  next();
});

// ==========================================
// PRUEBA DE BD (solo administrador)
// ==========================================
app.get('/api/test-db', soloAdmin, async (req, res) => {
  try {
    const result = await db.query('SELECT NOW() AS hora_actual');
    res.json({
      mensaje: '¡Conexión exitosa a PostgreSQL!',
      hora: result.rows[0].hora_actual
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error conectando a la base de datos' });
  }
});

// ==========================================
// MECÁNICOS Y GESTIÓN DE PERSONAL
// ==========================================
app.get('/api/mecanicos', async (req, res) => {
  try {
    const result = await db.query(
      'SELECT id_mecanico, nombre, cargo, activo FROM mecanico WHERE activo = true AND id_taller = $1 ORDER BY nombre ASC',
      [req.idTaller]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener mecánicos:', error);
    res.status(500).json({ error: 'Error al obtener mecánicos' });
  }
});

app.get('/api/trabajadores', soloAdmin, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT
         id_mecanico AS id_trabajador,
         nombre,
         rut,
         cargo,
         correo,
         acceso,
         CASE WHEN activo THEN 'Activo' ELSE 'Inactivo' END AS estado,
         activo
       FROM mecanico
       WHERE id_taller = $1
       ORDER BY id_mecanico DESC`,
      [req.idTaller]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error obteniendo trabajadores:', error);
    res.status(500).json({ error: 'Error al obtener trabajadores' });
  }
});

app.get('/api/trabajadores/historial', soloAdmin, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT
         h.id_historial,
         h.id_mecanico AS id_trabajador,
         m.nombre AS nombre_trabajador,
         h.evento,
         h.detalle,
         h.fecha_evento
       FROM historial_mecanico h
       JOIN mecanico m ON m.id_mecanico = h.id_mecanico
       WHERE m.id_taller = $1
         AND (h.id_taller = $1 OR h.id_taller IS NULL)
       ORDER BY h.fecha_evento DESC`,
      [req.idTaller]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error obteniendo historial de trabajadores:', error);
    res.status(500).json({ error: 'Error al obtener historial de trabajadores' });
  }
});

app.post('/api/trabajadores', soloAdmin, async (req, res) => {
  try {
    const { nombre, rut, cargo, correo, acceso, estado, activo, password } = req.body;
    const estaActivo =
      typeof activo === 'boolean' ? activo : (estado || 'Activo') !== 'Inactivo';

    const datosMecanico = [
      nombre,
      rut || null,
      cargo || 'Mecánico',
      correo || null,
      acceso || 'Mecánico',
      estaActivo,
      req.idTaller
    ];

    const crearAcceso = typeof password === 'string' && password.trim() !== '';
    let creado;

    if (crearAcceso) {
      if (!correo || !correo.trim()) {
        return res.status(400).json({ error: 'El correo es obligatorio para crear un acceso' });
      }
      const rolRes = await db.query(
        'SELECT id_rol FROM rol WHERE LOWER(nombre) = LOWER($1)',
        [acceso || 'Mecánico']
      );
      if (rolRes.rows.length === 0) {
        return res.status(400).json({ error: 'El rol seleccionado no existe' });
      }
      const hash = await bcrypt.hash(password.trim(), 10);

      const insertRes = await db.query(
        `WITH nuevo AS (
           INSERT INTO mecanico (nombre, rut, cargo, correo, acceso, activo, id_taller)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING *
         ),
         usr AS (
           INSERT INTO usuario (email, password_hash, id_rol, id_taller)
           VALUES ($8, $9, $10, $7)
         )
         SELECT * FROM nuevo`,
        [...datosMecanico, correo.trim().toLowerCase(), hash, rolRes.rows[0].id_rol]
      );
      creado = insertRes.rows[0];
    } else {
      const insertRes = await db.query(
        `INSERT INTO mecanico (nombre, rut, cargo, correo, acceso, activo, id_taller)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        datosMecanico
      );
      creado = insertRes.rows[0];
    }

    await db.query(
      `INSERT INTO historial_mecanico (id_mecanico, evento, detalle, id_taller)
       VALUES ($1, $2, $3, $4)`,
      [
        creado.id_mecanico,
        'Registro creado',
        `Cargo: ${creado.cargo} | Acceso: ${creado.acceso}`,
        req.idTaller
      ]
    );

    res.status(201).json({
      ...creado,
      id_trabajador: creado.id_mecanico,
      estado: creado.activo ? 'Activo' : 'Inactivo'
    });
  } catch (error) {
    console.error('Error creando trabajador:', error);
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Ya existe un trabajador o usuario con ese RUT o correo' });
    }
    res.status(500).json({ error: 'Error al registrar trabajador' });
  }
});

app.put('/api/trabajadores/:id', soloAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, rut, cargo, correo, acceso, estado, activo } = req.body;
    const estaActivo =
      typeof activo === 'boolean' ? activo : (estado || 'Activo') !== 'Inactivo';

    const updateRes = await db.query(
      `UPDATE mecanico
       SET nombre = $1, rut = $2, cargo = $3, correo = $4, acceso = $5, activo = $6
       WHERE id_mecanico = $7 AND id_taller = $8
       RETURNING *`,
      [nombre, rut || null, cargo || 'Mecánico', correo || null, acceso || 'Mecánico', estaActivo, id, req.idTaller]
    );

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ error: 'Trabajador no encontrado' });
    }

    const actualizado = updateRes.rows[0];
    await db.query(
      `INSERT INTO historial_mecanico (id_mecanico, evento, detalle, id_taller)
       VALUES ($1, $2, $3, $4)`,
      [
        id,
        'Datos actualizados',
        `Estado: ${estaActivo ? 'Activo' : 'Inactivo'} | Cargo: ${actualizado.cargo}`,
        req.idTaller
      ]
    );

    res.json({
      ...actualizado,
      id_trabajador: actualizado.id_mecanico,
      estado: actualizado.activo ? 'Activo' : 'Inactivo'
    });
  } catch (error) {
    console.error('Error actualizando trabajador:', error);
    res.status(500).json({ error: 'Error al actualizar trabajador' });
  }
});

app.delete('/api/trabajadores/:id', soloAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const delRes = await db.query(
      'DELETE FROM mecanico WHERE id_mecanico = $1 AND id_taller = $2 RETURNING id_mecanico',
      [id, req.idTaller]
    );
    if (delRes.rows.length === 0) {
      return res.status(404).json({ error: 'Trabajador no encontrado' });
    }
    res.json({ mensaje: 'Trabajador eliminado correctamente' });
  } catch (error) {
    console.error('Error eliminando trabajador:', error);
    res.status(500).json({ error: 'Error al eliminar trabajador' });
  }
});

// ==========================================
// INVENTARIO (REPUESTOS)
// ==========================================
app.get('/api/inventario', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT * FROM repuesto
       WHERE id_taller = $1
       ORDER BY (CASE WHEN stock_actual <= stock_minimo THEN 0 ELSE 1 END) ASC,
                stock_actual ASC,
                id_repuesto ASC`,
      [req.idTaller]
    );

    const inventario = result.rows.map((item) => {
      const stock = parseFloat(item.stock_actual);
      const min = parseFloat(item.stock_minimo);
      const esCritico = stock <= min;

      return {
        id_repuesto: item.id_repuesto,
        sku: item.codigo,
        nombre: item.nombre,
        cat: 'N/A',
        ubi: item.ubicacion || 'Sin ubicación',
        stock,
        min,
        estado: esCritico ? 'CRÍTICO' : 'OK',
        bg: esCritico ? '#fee2e2' : '#dcfce3',
        text: esCritico ? '#b91c1c' : '#15803d'
      };
    });

    res.json(inventario);
  } catch (error) {
    console.error('Error obteniendo el inventario:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

app.post('/api/inventario', async (req, res) => {
  try {
    const { sku, nombre, stock, stock_actual, min, stock_minimo, ubi, ubicacion } = req.body;
    const stockVal = stock ?? stock_actual ?? 0;
    const minVal = min ?? stock_minimo ?? 0;
    const ubiVal = ubi || ubicacion || 'Bodega General';

    const result = await db.query(
      `INSERT INTO repuesto (codigo, nombre, stock_actual, stock_minimo, ubicacion, id_taller)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [sku, nombre, stockVal, minVal, ubiVal, req.idTaller]
    );
    res.status(201).json({ mensaje: 'Repuesto guardado exitosamente', data: result.rows[0] });
  } catch (error) {
    console.error('Error al guardar el repuesto:', error);
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Ya existe un repuesto con ese SKU/código' });
    }
    res.status(500).json({ error: 'Error interno guardando en la BD' });
  }
});

app.put('/api/inventario/:sku', async (req, res) => {
  try {
    const { sku } = req.params;
    const { nombre, stock, stock_actual, min, stock_minimo, ubicacion, ubi } = req.body;
    const stockVal = stock_actual ?? stock ?? 0;
    const minVal = stock_minimo ?? min ?? 0;
    const ubiVal = ubicacion || ubi || 'Bodega General';

    const result = await db.query(
      `UPDATE repuesto
       SET nombre = $1, stock_actual = $2, stock_minimo = $3, ubicacion = $4
       WHERE codigo = $5 AND id_taller = $6
       RETURNING *`,
      [nombre, stockVal, minVal, ubiVal, sku, req.idTaller]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Repuesto no encontrado' });
    }
    res.json({ mensaje: 'Repuesto actualizado correctamente', data: result.rows[0] });
  } catch (error) {
    console.error('Error actualizando:', error);
    res.status(500).json({ error: 'Error interno actualizando la BD' });
  }
});

app.delete('/api/inventario/:sku', soloAdmin, async (req, res) => {
  try {
    const { sku } = req.params;
    const result = await db.query(
      'DELETE FROM repuesto WHERE codigo = $1 AND id_taller = $2 RETURNING id_repuesto',
      [sku, req.idTaller]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Repuesto no encontrado' });
    }
    res.json({ mensaje: 'Repuesto eliminado' });
  } catch (error) {
    console.error('Error eliminando:', error);
    res.status(500).json({ error: 'Error interno eliminando en la BD' });
  }
});

app.patch('/api/inventario/:sku/stock', async (req, res) => {
  try {
    const { sku } = req.params;
    const { delta, cantidad, tipo } = req.body;

    let cambio = Number(delta);
    if (Number.isNaN(cambio)) {
      const cant = Math.abs(Number(cantidad) || 1);
      cambio = tipo === 'Salida' ? -cant : cant;
    }

    if (!Number.isFinite(cambio) || cambio === 0) {
      return res.status(400).json({ error: 'Debe indicar un cambio de stock válido' });
    }

    const actualRes = await db.query(
      'SELECT id_repuesto, codigo, nombre, stock_actual, stock_minimo, ubicacion FROM repuesto WHERE codigo = $1 AND id_taller = $2',
      [sku, req.idTaller]
    );

    if (actualRes.rows.length === 0) {
      return res.status(404).json({ error: 'Repuesto no encontrado' });
    }

    const rep = actualRes.rows[0];
    const nuevoStock = Number(rep.stock_actual) + cambio;

    if (nuevoStock < 0) {
      return res.status(400).json({ error: 'El stock no puede quedar menor a 0' });
    }

    const updateRes = await db.query(
      `UPDATE repuesto
       SET stock_actual = $1
       WHERE codigo = $2 AND id_taller = $3
       RETURNING *`,
      [nuevoStock, sku, req.idTaller]
    );

    await db.query(
      `INSERT INTO movimiento_inventario (id_repuesto, tipo, cantidad, anterior, nuevo, motivo, id_usuario, id_taller)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        rep.id_repuesto,
        cambio > 0 ? 'Entrada' : 'Salida',
        Math.abs(cambio),
        Number(rep.stock_actual),
        nuevoStock,
        cambio > 0 ? 'Ingreso / reposición' : 'Salida / descuento',
        req.usuario.id_usuario,
        req.idTaller
      ]
    );

    if (nuevoStock <= Number(rep.stock_minimo)) {
      await db.query(
        `INSERT INTO alerta_stock (id_repuesto, estado, id_taller)
         VALUES ($1, 'Activa', $2)`,
        [rep.id_repuesto, req.idTaller]
      );
    }

    const item = updateRes.rows[0];
    const esCritico = Number(item.stock_actual) <= Number(item.stock_minimo);

    res.json({
      mensaje: 'Stock actualizado en base de datos',
      item: {
        id_repuesto: item.id_repuesto,
        sku: item.codigo,
        nombre: item.nombre,
        cat: 'N/A',
        ubi: item.ubicacion || 'Sin ubicación',
        stock: Number(item.stock_actual),
        min: Number(item.stock_minimo),
        estado: esCritico ? 'CRÍTICO' : 'OK',
        bg: esCritico ? '#fee2e2' : '#dcfce3',
        text: esCritico ? '#b91c1c' : '#15803d'
      }
    });
  } catch (error) {
    console.error('Error ajustando stock:', error);
    res.status(500).json({ error: 'Error interno al actualizar el stock' });
  }
});

app.get('/api/inventario/movimientos', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT
         m.id_movimiento,
         m.fecha,
         r.codigo AS sku,
         r.nombre AS repuesto,
         m.tipo,
         m.cantidad,
         m.anterior,
         m.nuevo,
         COALESCE(m.motivo, CASE WHEN m.id_ot IS NOT NULL THEN 'OT #' || m.id_ot ELSE 'Ajuste de stock' END) AS motivo,
         COALESCE(u.email, 'Sistema') AS responsable
       FROM movimiento_inventario m
       INNER JOIN repuesto r ON m.id_repuesto = r.id_repuesto
       LEFT JOIN usuario u ON m.id_usuario = u.id_usuario
       WHERE r.id_taller = $1
       ORDER BY m.fecha DESC, m.id_movimiento DESC`,
      [req.idTaller]
    );

    res.json(result.rows);
  } catch (error) {
    console.error('Error obteniendo movimientos de inventario:', error);
    res.status(500).json({ error: 'Error interno al cargar movimientos' });
  }
});

// ==========================================
// CLIENTES
// ==========================================
app.get('/api/clientes', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT id_cliente, tipo_cliente, rut, nombre_razon_social AS nombre, telefono, email, direccion
       FROM cliente
       WHERE id_taller = $1
       ORDER BY id_cliente DESC`,
      [req.idTaller]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error obteniendo clientes:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

app.post('/api/clientes', async (req, res) => {
  try {
    const { tipo_cliente, rut, nombre, nombre_razon_social, telefono, email, direccion } = req.body;
    const nombreFinal = nombre || nombre_razon_social;

    const result = await db.query(
      `INSERT INTO cliente (tipo_cliente, nombre_razon_social, rut, telefono, email, direccion, id_taller)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [tipo_cliente || 'Persona', nombreFinal, rut, telefono || null, email || null, direccion || null, req.idTaller]
    );
    res.status(201).json({ mensaje: 'Cliente guardado exitosamente', data: result.rows[0] });
  } catch (error) {
    console.error('Error guardando cliente:', error);
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Ya existe un cliente con ese RUT' });
    }
    res.status(500).json({ error: 'Error interno al guardar en BD' });
  }
});

app.put('/api/clientes/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { rut, nombre, nombre_razon_social, telefono, email, direccion } = req.body;
    const nombreFinal = nombre || nombre_razon_social;

    const result = await db.query(
      `UPDATE cliente
       SET nombre_razon_social = $1, rut = $2, telefono = $3, email = $4, direccion = $5
       WHERE id_cliente = $6 AND id_taller = $7
       RETURNING *`,
      [nombreFinal, rut, telefono || null, email || null, direccion || null, id, req.idTaller]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Cliente no encontrado' });
    }
    res.json({ mensaje: 'Cliente actualizado correctamente', data: result.rows[0] });
  } catch (error) {
    console.error('Error actualizando cliente:', error);
    res.status(500).json({ error: 'Error interno al actualizar BD' });
  }
});

app.delete('/api/clientes/:id', soloAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      'DELETE FROM cliente WHERE id_cliente = $1 AND id_taller = $2 RETURNING id_cliente',
      [id, req.idTaller]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Cliente no encontrado' });
    }
    res.json({ mensaje: 'Cliente eliminado correctamente' });
  } catch (error) {
    console.error('Error eliminando cliente:', error);
    res.status(500).json({ error: 'Error interno al eliminar cliente' });
  }
});

// ==========================================
// VEHÍCULOS
// ==========================================
app.get('/api/vehiculos', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT v.*, c.nombre_razon_social AS nombre_cliente
       FROM vehiculo v
       LEFT JOIN cliente c ON v.id_cliente = c.id_cliente
       WHERE v.id_taller = $1
       ORDER BY v.id_vehiculo DESC`,
      [req.idTaller]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error obteniendo vehículos:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

app.get('/api/patente/:patente', async (req, res) => {
  try {
    const limpia = String(req.params.patente || '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .trim();

    if (!limpia) {
      return res.status(400).json({ error: 'Debe ingresar una patente válida' });
    }

    const vehiculoRes = await db.query(
      `SELECT
         v.id_vehiculo,
         v.patente,
         v.marca,
         v.modelo,
         v.anio,
         v.id_cliente,
         c.tipo_cliente,
         c.nombre_razon_social AS cliente_nombre,
         c.rut AS cliente_rut,
         c.telefono AS cliente_telefono,
         c.email AS cliente_email,
         c.direccion AS cliente_direccion
       FROM vehiculo v
       LEFT JOIN cliente c ON c.id_cliente = v.id_cliente
       WHERE UPPER(REGEXP_REPLACE(v.patente, '[^A-Za-z0-9]', '', 'g')) = $1
         AND v.id_taller = $2
       LIMIT 1`,
      [limpia, req.idTaller]
    );

    if (vehiculoRes.rows.length === 0) {
      return res.status(404).json({ error: 'Vehículo no encontrado para esa patente' });
    }

    const veh = vehiculoRes.rows[0];

    const ordenesRes = await db.query(
      `SELECT
         ot.id_ot,
         ot.fecha_ingreso,
         ot.fecha_cierre,
         ot.fecha_entrega,
         ot.estado,
         ot.diagnostico,
         ot.plazo_responsabilidad,
         ot.total_estimado,
         m.nombre AS mecanico_nombre
       FROM orden_trabajo ot
       LEFT JOIN mecanico m ON m.id_mecanico = ot.id_mecanico
       WHERE ot.id_vehiculo = $1 AND ot.id_taller = $2
       ORDER BY ot.id_ot DESC`,
      [veh.id_vehiculo, req.idTaller]
    );

    const cotizacionesRes = await db.query(
      `SELECT
         id_cotizacion,
         fecha_emision,
         detalle,
         total,
         estado
       FROM cotizacion
       WHERE id_vehiculo = $1 AND id_taller = $2
       ORDER BY id_cotizacion DESC`,
      [veh.id_vehiculo, req.idTaller]
    );

    res.json({
      vehiculo: {
        id_vehiculo: veh.id_vehiculo,
        patente: veh.patente,
        marca: veh.marca,
        modelo: veh.modelo,
        anio: veh.anio
      },
      cliente: veh.id_cliente
        ? {
            id_cliente: veh.id_cliente,
            tipo_cliente: veh.tipo_cliente,
            nombre: veh.cliente_nombre,
            rut: veh.cliente_rut,
            telefono: veh.cliente_telefono,
            email: veh.cliente_email,
            direccion: veh.cliente_direccion
          }
        : null,
      ordenes: ordenesRes.rows,
      cotizaciones: cotizacionesRes.rows
    });
  } catch (error) {
    console.error('Error buscando patente:', error);
    res.status(500).json({ error: 'Error interno al consultar la patente' });
  }
});

app.post('/api/vehiculos', async (req, res) => {
  try {
    const { patente, marca, modelo, anio, id_cliente } = req.body;
    const result = await db.query(
      `INSERT INTO vehiculo (patente, marca, modelo, anio, id_cliente, id_taller)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [patente.toUpperCase(), marca, modelo, anio || null, id_cliente || null, req.idTaller]
    );
    res.status(201).json({ mensaje: 'Vehículo guardado exitosamente', data: result.rows[0] });
  } catch (error) {
    console.error('Error guardando vehículo:', error);
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Ya existe un vehículo con esa patente' });
    }
    res.status(500).json({ error: 'Error al guardar en BD' });
  }
});

app.put('/api/vehiculos/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { patente, marca, modelo, anio, id_cliente } = req.body;
    const result = await db.query(
      `UPDATE vehiculo
       SET patente = $1, marca = $2, modelo = $3, anio = $4, id_cliente = $5
       WHERE id_vehiculo = $6 AND id_taller = $7
       RETURNING *`,
      [patente.toUpperCase(), marca, modelo, anio || null, id_cliente || null, id, req.idTaller]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Vehículo no encontrado' });
    }
    res.json({ mensaje: 'Vehículo actualizado correctamente', data: result.rows[0] });
  } catch (error) {
    console.error('Error actualizando vehículo:', error);
    res.status(500).json({ error: 'Error interno al actualizar la BD' });
  }
});

app.delete('/api/vehiculos/:id', soloAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      'DELETE FROM vehiculo WHERE id_vehiculo = $1 AND id_taller = $2 RETURNING id_vehiculo',
      [id, req.idTaller]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Vehículo no encontrado' });
    }
    res.json({ mensaje: 'Vehículo eliminado correctamente' });
  } catch (error) {
    console.error('Error eliminando vehículo:', error);
    res.status(500).json({ error: 'Error interno al eliminar vehículo' });
  }
});

// ==========================================
// ÓRDENES DE TRABAJO
// ==========================================
app.get('/api/ordenes', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT
         o.id_ot AS id_orden,
         o.fecha_ingreso,
         o.fecha_cierre,
         o.fecha_entrega,
         o.diagnostico AS descripcion_falla,
         o.plazo_responsabilidad,
         o.estado,
         o.total_estimado,
         o.id_vehiculo,
         o.id_mecanico,
         m.nombre AS nombre_mecanico,
         v.patente,
         c.nombre_razon_social AS nombre_cliente
       FROM orden_trabajo o
       JOIN vehiculo v ON o.id_vehiculo = v.id_vehiculo
       LEFT JOIN cliente c ON v.id_cliente = c.id_cliente
       LEFT JOIN mecanico m ON o.id_mecanico = m.id_mecanico
       WHERE o.id_taller = $1
       ORDER BY o.id_ot DESC`,
      [req.idTaller]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error obteniendo órdenes:', error);
    res.status(500).json({ error: 'Error obteniendo órdenes' });
  }
});

app.post('/api/ordenes', async (req, res) => {
  try {
    const {
      id_vehiculo,
      id_mecanico,
      creado_por,
      descripcion_falla,
      diagnostico,
      plazo_responsabilidad,
      total_estimado,
      estado
    } = req.body;

    const result = await db.query(
      `INSERT INTO orden_trabajo (
         id_vehiculo, id_mecanico, creado_por, diagnostico,
         plazo_responsabilidad, total_estimado, estado, id_taller
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *, id_ot AS id_orden`,
      [
        id_vehiculo,
        id_mecanico || null,
        creado_por || req.usuario.id_usuario || null,
        descripcion_falla || diagnostico || '',
        plazo_responsabilidad || null,
        total_estimado || 0,
        estado || 'Pendiente',
        req.idTaller
      ]
    );
    res.status(201).json({ mensaje: 'Orden creada exitosamente', data: result.rows[0] });
  } catch (error) {
    console.error('Error al guardar orden:', error);
    res.status(500).json({ error: 'Error al guardar orden' });
  }
});

app.put('/api/ordenes/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      descripcion_falla,
      diagnostico,
      estado,
      total_estimado,
      id_mecanico,
      fecha_cierre,
      fecha_entrega,
      plazo_responsabilidad
    } = req.body;

    const result = await db.query(
      `UPDATE orden_trabajo
       SET diagnostico = $1,
           estado = $2,
           total_estimado = $3,
           id_mecanico = $4,
           fecha_cierre = COALESCE($5, fecha_cierre),
           fecha_entrega = COALESCE($6, fecha_entrega),
           plazo_responsabilidad = COALESCE($7, plazo_responsabilidad)
       WHERE id_ot = $8 AND id_taller = $9
       RETURNING *, id_ot AS id_orden`,
      [
        descripcion_falla ?? diagnostico ?? '',
        estado,
        total_estimado ?? 0,
        id_mecanico || null,
        fecha_cierre || null,
        fecha_entrega || null,
        plazo_responsabilidad || null,
        id,
        req.idTaller
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Orden de trabajo no encontrada' });
    }
    res.json({ mensaje: 'Orden de trabajo actualizada correctamente', data: result.rows[0] });
  } catch (error) {
    console.error('Error actualizando orden:', error);
    res.status(500).json({ error: 'Error interno al actualizar la orden' });
  }
});

app.delete('/api/ordenes/:id', soloAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      'DELETE FROM orden_trabajo WHERE id_ot = $1 AND id_taller = $2 RETURNING id_ot',
      [id, req.idTaller]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Orden de trabajo no encontrada' });
    }
    res.json({ mensaje: 'Orden eliminada correctamente' });
  } catch (error) {
    console.error('Error eliminando orden:', error);
    res.status(500).json({ error: 'Error interno al eliminar la orden' });
  }
});

// ==========================================
// CONSULTA POR PATENTE
// ==========================================
app.get('/api/consulta/:patente', async (req, res) => {
  try {
    const { patente } = req.params;
    const vehiculoRes = await db.query(
      `SELECT v.*, c.nombre_razon_social AS nombre_cliente, c.rut, c.telefono, c.email
       FROM vehiculo v
       LEFT JOIN cliente c ON v.id_cliente = c.id_cliente
       WHERE UPPER(v.patente) = UPPER($1) AND v.id_taller = $2`,
      [patente, req.idTaller]
    );

    if (vehiculoRes.rows.length === 0) {
      return res.status(404).json({ error: 'Vehículo no encontrado' });
    }

    const vehiculo = vehiculoRes.rows[0];
    const ordenesRes = await db.query(
      `SELECT id_ot AS id_orden, fecha_ingreso, diagnostico AS descripcion_falla, estado, total_estimado
       FROM orden_trabajo
       WHERE id_vehiculo = $1 AND id_taller = $2
       ORDER BY id_ot DESC`,
      [vehiculo.id_vehiculo, req.idTaller]
    );

    res.json({ vehiculo, historial: ordenesRes.rows });
  } catch (error) {
    console.error('Error en consulta por patente:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// ==========================================
// COTIZACIONES
// ==========================================
app.get('/api/cotizaciones', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT
         coti.*,
         COALESCE(v.patente, 'S/P') AS patente,
         COALESCE(c.nombre_razon_social, coti.vehiculo_temporal, 'Cliente de Paso') AS nombre_cliente,
         c.email
       FROM cotizacion coti
       LEFT JOIN vehiculo v ON coti.id_vehiculo = v.id_vehiculo
       LEFT JOIN cliente c ON v.id_cliente = c.id_cliente
       WHERE coti.id_taller = $1
       ORDER BY coti.id_cotizacion DESC`,
      [req.idTaller]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error obteniendo cotizaciones:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

app.post('/api/cotizaciones', async (req, res) => {
  try {
    const { id_vehiculo, vehiculo_temporal, detalle, total, estado } = req.body;
    const result = await db.query(
      `INSERT INTO cotizacion (id_vehiculo, vehiculo_temporal, detalle, total, estado, id_taller)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [id_vehiculo || null, vehiculo_temporal || null, detalle, total || 0, estado || 'Borrador', req.idTaller]
    );
    res.status(201).json({ mensaje: 'Cotización creada exitosamente', data: result.rows[0] });
  } catch (error) {
    console.error('Error guardando cotización:', error);
    res.status(500).json({ error: 'Error interno al guardar en BD' });
  }
});

app.put('/api/cotizaciones/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { detalle, total, estado } = req.body;
    const result = await db.query(
      `UPDATE cotizacion
       SET detalle = $1, total = $2, estado = $3
       WHERE id_cotizacion = $4 AND id_taller = $5
       RETURNING *`,
      [detalle, total, estado, id, req.idTaller]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Cotización no encontrada' });
    }
    res.json({ mensaje: 'Cotización actualizada correctamente', data: result.rows[0] });
  } catch (error) {
    console.error('Error actualizando cotización:', error);
    res.status(500).json({ error: 'Error interno al actualizar BD' });
  }
});

app.delete('/api/cotizaciones/:id', soloAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      'DELETE FROM cotizacion WHERE id_cotizacion = $1 AND id_taller = $2 RETURNING id_cotizacion',
      [id, req.idTaller]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Cotización no encontrada' });
    }
    res.json({ mensaje: 'Cotización eliminada correctamente' });
  } catch (error) {
    console.error('Error eliminando cotización:', error);
    res.status(500).json({ error: 'Error interno al eliminar cotización' });
  }
});

// ==========================================
// ENVÍO DE CORREOS POR API HTTPS (Resend)
// ==========================================
const correoConfigurado = () =>
  Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

const enviarCorreoApi = async ({ to, subject, html, pdfBuffer, filename }) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: `AutoAdmin Taller <${process.env.EMAIL_FROM}>`,
        to: [to],
        subject,
        html,
        ...(pdfBuffer
          ? { attachments: [{ filename, content: pdfBuffer.toString('base64') }] }
          : {})
      })
    });

    if (!r.ok) {
      throw new Error(`Resend respondió ${r.status}: ${await r.text()}`);
    }
  } finally {
    clearTimeout(timer);
  }
};

app.post('/api/cotizaciones/:id/enviar', limiteCorreos, async (req, res) => {
  try {
    const { id } = req.params;
    if (!/^\d+$/.test(id)) {
      return res.status(400).json({ error: 'ID de cotización inválido' });
    }

    const cotRes = await db.query(
      `SELECT coti.*,
              COALESCE(v.patente, 'S/P') AS patente,
              COALESCE(c.nombre_razon_social, coti.vehiculo_temporal, 'Cliente') AS nombre_cliente,
              c.email,
              c.rut,
              c.telefono,
              c.direccion
       FROM cotizacion coti
       LEFT JOIN vehiculo v ON coti.id_vehiculo = v.id_vehiculo
       LEFT JOIN cliente c ON v.id_cliente = c.id_cliente
       WHERE coti.id_cotizacion = $1 AND coti.id_taller = $2`,
      [id, req.idTaller]
    );

    if (cotRes.rows.length === 0) {
      return res.status(404).json({ error: 'Cotización no encontrada' });
    }

    const cot = cotRes.rows[0];
    const { detalle, total, nombre_cliente, email } = cot;
    if (!email) {
      return res.status(400).json({ error: 'El cliente no tiene un email registrado' });
    }

    const montoTotal = Number(total) || 0;
    const neto = Math.round(montoTotal / 1.19);
    const iva = montoTotal - neto;

    let pdfBuffer = null;

    if (correoConfigurado()) {
      try {
        pdfBuffer = await generarPdfCotizacion({
          id,
          fecha: cot.fecha_emision,
          estado: cot.estado,
          patente: cot.patente,
          detalle,
          total: montoTotal,
          cliente: {
            nombre: nombre_cliente,
            rut: cot.rut,
            telefono: cot.telefono,
            email,
            direccion: cot.direccion
          },
          logoPath: path.join(__dirname, 'public', 'logo-taller.jpeg')
        });
      } catch (pdfError) {
        console.error('No se pudo generar el PDF de la cotización:', pdfError);
      }

      await enviarCorreoApi({
        to: email,
        subject: `Cotización de Servicio #${id} - AutoAdmin`,
        pdfBuffer,
        filename: `Cotizacion-${id}.pdf`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
            <h2 style="color: #2563eb;">AutoAdmin - Taller Mecánico</h2>
            <p>Hola <strong>${escapeHtml(nombre_cliente)}</strong>,</p>
            <p>Adjuntamos el detalle de su cotización solicitada${pdfBuffer ? ' (también va en el PDF adjunto)' : ''}:</p>
            <div style="background-color: #f8fafc; padding: 15px; border-radius: 8px; border: 1px solid #e2e8f0;">
              <p><strong>Detalle del servicio:</strong> ${escapeHtml(detalle)}</p>
              <p><strong>Valor Neto:</strong> $${neto.toLocaleString('es-CL')}</p>
              <p><strong>IVA (19%):</strong> $${iva.toLocaleString('es-CL')}</p>
              <h3 style="color: #0f172a;">Total a Pagar: $${montoTotal.toLocaleString('es-CL')}</h3>
            </div>
          </div>
        `
      });
    } else {
      console.log(`Correo simulado a ${email} (faltan RESEND_API_KEY / EMAIL_FROM)`);
    }

    res.json({
      mensaje: 'Cotización enviada exitosamente al correo del cliente',
      destinatario: email,
      pdfAdjunto: pdfBuffer !== null
    });
  } catch (error) {
    console.error('Error enviando correo:', error.message);
    res.status(500).json({ error: 'Error interno al enviar el correo' });
  }
});

// ==========================================
// ALERTA SEMANAL DE INVENTARIO POR CORREO
// ==========================================
const enviarCorreoStockCritico = async (soloSiHayCriticos = true, idTaller = null) => {
  const destino = process.env.ADMIN_EMAIL || process.env.EMAIL_FROM;
  if (!correoConfigurado() || !destino) {
    throw new Error('Faltan variables de entorno RESEND_API_KEY, EMAIL_FROM o ADMIN_EMAIL');
  }

  const result = idTaller
    ? await db.query(
        `SELECT codigo, nombre, stock_actual, stock_minimo, ubicacion
         FROM repuesto
         WHERE stock_actual <= stock_minimo AND id_taller = $1
         ORDER BY stock_actual ASC`,
        [idTaller]
      )
    : await db.query(
        `SELECT codigo, nombre, stock_actual, stock_minimo, ubicacion
         FROM repuesto
         WHERE stock_actual <= stock_minimo
         ORDER BY id_taller ASC, stock_actual ASC`
      );

  const criticos = result.rows;
  if (soloSiHayCriticos && criticos.length === 0) {
    console.log('Cron Stock: Sin repuestos críticos, no se envía correo.');
    return { enviado: false, cantidad: 0 };
  }

  const fechaHoy = new Date().toLocaleDateString('es-CL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const filasHtml =
    criticos.length > 0
      ? criticos
          .map(
            (item) => `
        <tr>
          <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-family: monospace;">${escapeHtml(item.codigo)}</td>
          <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-weight: 600;">${escapeHtml(item.nombre)}</td>
          <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${escapeHtml(item.ubicacion || 'Sin ubicación')}</td>
          <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; color: #dc2626; font-weight: 700; text-align: center;">${Number(item.stock_actual)}</td>
          <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: center;">${Number(item.stock_minimo)}</td>
        </tr>
      `
          )
          .join('')
      : `<tr><td colspan="5" style="padding: 16px; text-align: center; color: #047857;">Todo el inventario está sobre el stock mínimo.</td></tr>`;

  await enviarCorreoApi({
    to: destino,
    subject: `Alerta Semanal de Inventario - ${criticos.length} repuesto(s) crítico(s)`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 640px; margin: 0 auto; color: #1e293b;">
        <div style="background-color: #0f172a; color: white; padding: 20px 24px; border-radius: 10px 10px 0 0;">
          <h2 style="margin: 0; font-size: 20px;">AutoAdmin · Reporte Semanal de Stock</h2>
          <p style="margin: 6px 0 0 0; font-size: 13px; color: #94a3b8; text-transform: capitalize;">${fechaHoy}</p>
        </div>
        <div style="padding: 24px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 10px 10px;">
          <p style="margin-top: 0;">Se detectaron <strong>${criticos.length}</strong> repuestos en o bajo su stock mínimo:</p>
          <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin: 16px 0;">
            <thead>
              <tr style="background-color: #f8fafc; text-align: left; color: #475569;">
                <th style="padding: 10px; border-bottom: 2px solid #cbd5e1;">SKU</th>
                <th style="padding: 10px; border-bottom: 2px solid #cbd5e1;">Repuesto</th>
                <th style="padding: 10px; border-bottom: 2px solid #cbd5e1;">Ubicación</th>
                <th style="padding: 10px; border-bottom: 2px solid #cbd5e1; text-align: center;">Actual</th>
                <th style="padding: 10px; border-bottom: 2px solid #cbd5e1; text-align: center;">Mínimo</th>
              </tr>
            </thead>
            <tbody>${filasHtml}</tbody>
          </table>
        </div>
      </div>
    `
  });

  console.log(`Correo de alerta semanal enviado a ${destino} (${criticos.length} críticos).`);
  return { enviado: true, cantidad: criticos.length };
};

cron.schedule(
  '0 8 * * 1',
  async () => {
    try {
      await enviarCorreoStockCritico(true);
    } catch (error) {
      console.error('Error en cron semanal de inventario:', error.message);
    }
  },
  { timezone: 'America/Santiago' }
);

app.post('/api/notificaciones/correo-stock', soloAdmin, limiteCorreos, async (req, res) => {
  try {
    const resultado = await enviarCorreoStockCritico(false, req.idTaller);
    res.json({
      mensaje: 'Correo de alerta de inventario enviado correctamente',
      ...resultado
    });
  } catch (error) {
    console.error('Error enviando correo de stock:', error);
    res.status(500).json({ error: error.message || 'Error al enviar el correo' });
  }
});

// ==========================================
// IA / CHATBOT (protegido por verificarToken)
// ==========================================
app.use('/api/chatbot', limiteChatbot, chatbotRoutes);
app.use('/api', chatbotRoutes);

// ==========================================
// FRONTEND (build de React servido por Express)
// ==========================================
const publicDir = path.join(__dirname, 'public');
app.use(express.static(publicDir));
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
  res.sendFile(path.join(publicDir, 'index.html'), (err) => {
    if (err) next();
  });
});

// ==========================================
// MOVIMIENTO MECÁNICO
// ==========================================
app.get('/api/trabajadores/historial-ordenes', soloAdmin, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT
         m.id_mecanico,
         m.nombre AS mecanico,
         m.rut,
         m.cargo,
         m.activo,
         ot.id_ot,
         ot.fecha_ingreso,
         ot.fecha_cierre,
         ot.fecha_entrega,
         ot.estado,
         ot.diagnostico,
         ot.total_estimado,
         COALESCE(om.rol_asignado, 'Principal') AS rol_asignado,
         v.patente,
         v.marca,
         v.modelo,
         v.anio,
         COALESCE(c.nombre_razon_social, 'Sin cliente') AS cliente
       FROM mecanico m
       LEFT JOIN orden_trabajo ot ON ot.id_mecanico = m.id_mecanico AND ot.id_taller = m.id_taller
       LEFT JOIN ot_mecanico om ON om.id_ot = ot.id_ot AND om.id_mecanico = m.id_mecanico
       LEFT JOIN vehiculo v ON v.id_vehiculo = ot.id_vehiculo
       LEFT JOIN cliente c ON c.id_cliente = v.id_cliente
       WHERE m.id_taller = $1
       ORDER BY m.nombre ASC, ot.id_ot DESC NULLS LAST`,
      [req.idTaller]
    );

    const agrupado = new Map();

    for (const row of result.rows) {
      if (!agrupado.has(row.id_mecanico)) {
        agrupado.set(row.id_mecanico, {
          id_mecanico: row.id_mecanico,
          mecanico: row.mecanico,
          rut: row.rut,
          cargo: row.cargo,
          activo: row.activo,
          ordenes: []
        });
      }

      if (row.id_ot) {
        agrupado.get(row.id_mecanico).ordenes.push({
          id_ot: row.id_ot,
          patente: row.patente || '-',
          vehiculo: [row.marca, row.modelo, row.anio].filter(Boolean).join(' ') || '-',
          cliente: row.cliente,
          estado: row.estado,
          rol_asignado: row.rol_asignado,
          fecha_ingreso: row.fecha_ingreso,
          fecha_cierre: row.fecha_cierre,
          fecha_entrega: row.fecha_entrega,
          diagnostico: row.diagnostico || '-',
          total_estimado: Number(row.total_estimado) || 0
        });
      }
    }

    res.json(Array.from(agrupado.values()));
  } catch (error) {
    console.error('Error obteniendo historial de órdenes por mecánico:', error);
    res.status(500).json({ error: 'Error interno al cargar el historial de mecánicos' });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor corriendo en puerto ${PORT}`);
});