require('dotenv').config();
const chatbotRoutes = require('./routes/chatbotRoutes');
const express = require('express');
const {
  helmet, corsConfig, limiteGeneral, limiteLogin,
  limiteCorreos, limiteChatbot, verificarToken, soloRoles
} = require('./middlewares/seguridad');
const db = require('./db'); // Conexión a PostgreSQL (Pool de pg o wrapper con .query)
const path = require('path');
const cron = require('node-cron');
const authRoutes = require('./routes/authRoutes');
const bcrypt = require('bcrypt');
const { generarPdfCotizacion, parsearDetalle } = require('./pdfCotizacion');
const app = express();
const PORT = process.env.PORT || 3000;

if (!process.env.JWT_SECRET) {
  console.error('Falta JWT_SECRET en el archivo .env');
  process.exit(1);
}

const ROLES_ADMIN = ['Administrador', 'Admin'];
const soloAdmin = soloRoles(...ROLES_ADMIN);

// Suscripciones: prueba gratuita, planes, límites y funciones exclusivas (ver ./suscripciones.js)
const suscripciones = require('./suscripciones')(db, { tallerDe: (req) => req.idTaller });

// Id del taller recién registrado, a partir de la respuesta del registro (usuario o token)
function idTallerDeRespuesta(cuerpo) {
  if (cuerpo?.user?.id_taller) return cuerpo.user.id_taller;
  try {
    const carga = String(cuerpo?.token || '').split('.')[1];
    return JSON.parse(Buffer.from(carga, 'base64url').toString()).id_taller || null;
  } catch {
    return null;
  }
}

const escapeHtml = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

let tieneColumnaPrecioUnitarioCache = null;
async function tieneColumnaPrecioUnitario(client) {
  if (tieneColumnaPrecioUnitarioCache !== null) return tieneColumnaPrecioUnitarioCache;
  try {
    const r = await client.query(
      `SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'repuesto' AND column_name = 'precio_unitario'
       LIMIT 1`
    );
    tieneColumnaPrecioUnitarioCache = r.rows.length > 0;
  } catch {
    tieneColumnaPrecioUnitarioCache = false;
  }
  return tieneColumnaPrecioUnitarioCache;
}

async function sincronizarMecanicosOt(client, idTaller, idOt, body) {
  const rawLista = Array.isArray(body.mecanicos)
    ? body.mecanicos
    : Array.isArray(body.ids_mecanicos)
      ? body.ids_mecanicos.map((id, idx) => ({
          id_mecanico: id,
          rol_asignado: idx === 0 ? 'Principal' : 'Apoyo'
        }))
      : body.id_mecanico
        ? [{ id_mecanico: body.id_mecanico, rol_asignado: 'Principal' }]
        : null;

  if (rawLista === null) return null;

  const mapa = new Map();
  for (const item of rawLista) {
    const idMec = Number(item?.id_mecanico ?? item);
    if (!Number.isInteger(idMec) || idMec <= 0) continue;
    const rol =
      String(item?.rol_asignado || (mapa.size === 0 ? 'Principal' : 'Apoyo')).trim() || 'Apoyo';
    if (!mapa.has(idMec)) {
      mapa.set(idMec, { id_mecanico: idMec, rol_asignado: rol });
    }
  }

  const asignaciones = Array.from(mapa.values());
  const ids = asignaciones.map((a) => a.id_mecanico);

  const validosRes = await client.query(
    'SELECT id_mecanico FROM mecanico WHERE id_taller = $1 AND id_mecanico = ANY($2::int[])',
    [idTaller, ids]
  );
  const setValidos = new Set(validosRes.rows.map((r) => Number(r.id_mecanico)));
  const filtradas = asignaciones.filter((a) => setValidos.has(a.id_mecanico));

  if (filtradas.length === 0) {
    await client.query('DELETE FROM ot_mecanico WHERE id_ot = $1', [idOt]);
    return [];
  }

  await client.query(
    'DELETE FROM ot_mecanico WHERE id_ot = $1 AND NOT (id_mecanico = ANY($2::int[]))',
    [idOt, filtradas.map((a) => a.id_mecanico)]
  );

  for (const asig of filtradas) {
    await client.query(
      `INSERT INTO ot_mecanico (id_ot, id_mecanico, fecha_asignacion, rol_asignado)
       VALUES ($1, $2, CURRENT_DATE, $3)
       ON CONFLICT (id_ot, id_mecanico)
       DO UPDATE SET rol_asignado = EXCLUDED.rol_asignado`,
      [idOt, asig.id_mecanico, asig.rol_asignado]
    );
  }

  return filtradas;
}

async function registrarMovimientoStock(client, {
  idRepuesto,
  tipo,
  cantidad,
  anterior,
  nuevo,
  motivo,
  idOt,
  idUsuario,
  idTaller
}) {
  await client.query(
    `INSERT INTO movimiento_inventario (
       id_repuesto, tipo, cantidad, anterior, nuevo, motivo, id_ot, id_usuario, id_taller
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [idRepuesto, tipo, cantidad, anterior, nuevo, motivo, idOt || null, idUsuario || null, idTaller]
  );
}

// --- Flujo de estados de la OT -----------------------------------------------
// Ingresada -> En Proceso -> Terminado   (Pendiente: la OT queda en espera y se retoma)
// Las cotizaciones (presupuesto, aprobación, rechazo) se gestionan en su propio módulo.
// Debe coincidir con TRANSICIONES_OT de OrdenesTrabajo.jsx.
const ESTADOS_OT = ['Ingresada', 'Pendiente', 'En Proceso', 'Terminado'];

const TRANSICIONES_OT = {
  'Ingresada': ['Pendiente', 'En Proceso'],
  'Pendiente': ['En Proceso'],
  'En Proceso': ['Terminado', 'Pendiente'],
  'Terminado': ['En Proceso']   // reapertura
};

// Devuelve el nombre canónico del estado (ignora mayúsculas/espacios) o null si no existe
function normalizarEstadoOt(valor) {
  const v = String(valor ?? '').trim().toLowerCase();
  return ESTADOS_OT.find((e) => e.toLowerCase() === v) || null;
}

// Devuelve un mensaje de error si el cambio de estado no está permitido; null si es válido
function validarCambioEstadoOt(actual, nuevo) {
  if (actual === nuevo) return null;

  const permitidos = TRANSICIONES_OT[actual];
  // Estado actual desconocido (datos antiguos, p. ej. "En diagnóstico"): no se bloquea
  if (permitidos && !permitidos.includes(nuevo)) {
    return `No se puede pasar de "${actual}" a "${nuevo}". Estados permitidos: ${permitidos.join(', ')}`;
  }
  return null;
}

// --- Patente chilena -----------------------------------------------------------
// Se guarda siempre como XX-XX-XX (AB-CD-12 o AB-12-34). Debe coincidir con Vehiculos.jsx.
const limpiarPatente = (valor) => String(valor ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

// Devuelve la patente con formato, o null si no es una patente chilena válida
function normalizarPatente(valor) {
  const limpia = limpiarPatente(valor);
  if (!/^([A-Z]{4}[0-9]{2}|[A-Z]{2}[0-9]{4})$/.test(limpia)) return null;
  return `${limpia.slice(0, 2)}-${limpia.slice(2, 4)}-${limpia.slice(4, 6)}`;
}

const ERROR_PATENTE_INVALIDA =
  'Patente inválida. Formato chileno: AB-CD-12 (4 letras y 2 números) o AB-12-34 (2 letras y 4 números)';

// --- RUT chileno ---------------------------------------------------------------
// Se guarda siempre como 12.345.678-5 (cuerpo de 7 u 8 dígitos + dígito verificador, módulo 11).
// Debe coincidir con las funciones de Clientes.jsx y Trabajadores.jsx.
const limpiarRut = (valor) => String(valor ?? '').toUpperCase().replace(/[^0-9K]/g, '');

function calcularDvRut(cuerpo) {
  let suma = 0;
  let factor = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const resto = 11 - (suma % 11);
  if (resto === 11) return '0';
  if (resto === 10) return 'K';
  return String(resto);
}

// Devuelve el RUT con formato, o null si no es válido
function normalizarRut(valor) {
  const limpio = limpiarRut(valor);
  if (limpio.length < 8 || limpio.length > 9) return null;
  const cuerpo = limpio.slice(0, -1);
  const dv = limpio.slice(-1);
  if (!/^[0-9]+$/.test(cuerpo) || calcularDvRut(cuerpo) !== dv) return null;
  return `${cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}-${dv}`;
}

const ERROR_RUT_INVALIDO = 'RUT inválido. Revisa el número y el dígito verificador (ej: 12.345.678-5)';

// --- Categorías de inventario ---------------------------------------------------
// Lista fija. Si agregas o cambias una, actualiza también el CHECK de la tabla (ver SQL de migración).
const CATEGORIAS_REPUESTO = [
  'Lubricantes y fluidos',
  'Filtros',
  'Frenos',
  'Motor',
  'Suspensión y dirección',
  'Eléctrico y baterías',
  'Neumáticos',
  'Carrocería',
  'Herramientas e insumos',
  'Otros'
];

// undefined = no se envió (o es el valor antiguo "N/A"); null = envió algo que no está en la lista
function normalizarCategoria(valor) {
  if (valor === undefined || valor === null) return undefined;
  const texto = String(valor).trim();
  if (texto === '' || texto.toUpperCase() === 'N/A') return undefined;
  return CATEGORIAS_REPUESTO.find((c) => c.toLowerCase() === texto.toLowerCase()) || null;
}

const ERROR_CATEGORIA_INVALIDA = `Categoría inválida. Opciones: ${CATEGORIAS_REPUESTO.join(', ')}`;

// --- Presupuesto de la OT ----------------------------------------------------
// El servidor es la fuente de verdad: total_estimado = mano_obra + SUM(cantidad * precio_unitario).
const aEnteroNoNegativo = (valor) => {
  const n = Math.round(Number(String(valor ?? '').replace(/[^\d.-]/g, '')));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

// Recalcula total_estimado de una OT a partir de sus repuestos y su mano_obra.
// totalReferencia (opcional): para clientes antiguos que solo envían un total; en ese caso
// la mano de obra se deduce como (total - repuestos), nunca negativa.
async function recalcularTotalOt(client, idTaller, idOt, { totalReferencia = null } = {}) {
  const subRes = await client.query(
    'SELECT COALESCE(SUM(cantidad * precio_unitario), 0) AS subtotal FROM ot_repuesto WHERE id_ot = $1',
    [idOt]
  );
  const subtotal = Number(subRes.rows[0]?.subtotal) || 0;

  if (totalReferencia !== null && totalReferencia !== undefined && totalReferencia !== '') {
    const manoDeducida = Math.max(0, Math.round((Number(totalReferencia) || 0) - subtotal));
    await client.query(
      'UPDATE orden_trabajo SET mano_obra = $1 WHERE id_ot = $2 AND id_taller = $3',
      [manoDeducida, idOt, idTaller]
    );
  }

  const res = await client.query(
    `UPDATE orden_trabajo
     SET total_estimado = COALESCE(mano_obra, 0) + $1
     WHERE id_ot = $2 AND id_taller = $3
     RETURNING mano_obra, total_estimado`,
    [subtotal, idOt, idTaller]
  );
  return res.rows[0] || null;
}

async function sincronizarRepuestosOt(client, idTaller, idOt, idUsuario, body, { devolverTodo = false } = {}) {
  const tienePrecioCol = await tieneColumnaPrecioUnitario(client);

  const actualesRes = await client.query(
    `SELECT otr.id_repuesto, otr.cantidad, otr.precio_unitario, r.codigo, r.nombre, r.stock_actual, r.stock_minimo
     FROM ot_repuesto otr
     JOIN repuesto r ON r.id_repuesto = otr.id_repuesto
     WHERE otr.id_ot = $1 AND r.id_taller = $2`,
    [idOt, idTaller]
  );

  const mapaActual = new Map();
  for (const row of actualesRes.rows) {
    mapaActual.set(Number(row.id_repuesto), {
      id_repuesto: Number(row.id_repuesto),
      cantidad: Number(row.cantidad) || 0,
      precio_unitario: Number(row.precio_unitario) || 0
    });
  }

  if (devolverTodo) {
    for (const [, prev] of mapaActual.entries()) {
      const repRes = await client.query(
        'SELECT id_repuesto, stock_actual, stock_minimo FROM repuesto WHERE id_repuesto = $1 AND id_taller = $2',
        [prev.id_repuesto, idTaller]
      );
      if (repRes.rows.length > 0 && prev.cantidad > 0) {
        const rep = repRes.rows[0];
        const anterior = Number(rep.stock_actual) || 0;
        const nuevo = anterior + prev.cantidad;
        await client.query(
          'UPDATE repuesto SET stock_actual = $1 WHERE id_repuesto = $2 AND id_taller = $3',
          [nuevo, prev.id_repuesto, idTaller]
        );
        await registrarMovimientoStock(client, {
          idRepuesto: prev.id_repuesto,
          tipo: 'Entrada',
          cantidad: prev.cantidad,
          anterior,
          nuevo,
          motivo: `Devolución eliminación OT #${idOt}`,
          idOt,
          idUsuario,
          idTaller
        });
      }
    }
    await client.query('DELETE FROM ot_repuesto WHERE id_ot = $1', [idOt]);
    return [];
  }

  if (!Array.isArray(body.repuestos)) {
    return actualesRes.rows;
  }

  const mapaDeseado = new Map();
  for (const item of body.repuestos) {
    const idRep = Number(item?.id_repuesto);
    const cant = Number(item?.cantidad);
    if (!Number.isInteger(idRep) || idRep <= 0) continue;
    if (!Number.isFinite(cant) || cant <= 0) continue;

    const precioPasado = item?.precio_unitario !== undefined && item?.precio_unitario !== ''
      ? Math.max(0, Math.round(Number(item.precio_unitario) || 0))
      : null;

    if (mapaDeseado.has(idRep)) {
      const prev = mapaDeseado.get(idRep);
      mapaDeseado.set(idRep, {
        ...prev,
        cantidad: prev.cantidad + Math.round(cant),
        precio_unitario: precioPasado !== null ? precioPasado : prev.precio_unitario
      });
    } else {
      mapaDeseado.set(idRep, {
        id_repuesto: idRep,
        cantidad: Math.round(cant),
        precio_unitario: precioPasado
      });
    }
  }

  const idsDeseados = Array.from(mapaDeseado.keys());
  const repsInfoMap = new Map();

  if (idsDeseados.length > 0) {
    const colsSelect = tienePrecioCol
      ? 'id_repuesto, codigo, nombre, stock_actual, stock_minimo, precio_unitario'
      : 'id_repuesto, codigo, nombre, stock_actual, stock_minimo';
    const repsRes = await client.query(
      `SELECT ${colsSelect}
       FROM repuesto
       WHERE id_taller = $1 AND id_repuesto = ANY($2::int[])`,
      [idTaller, idsDeseados]
    );
    for (const r of repsRes.rows) {
      repsInfoMap.set(Number(r.id_repuesto), {
        id_repuesto: Number(r.id_repuesto),
        codigo: r.codigo,
        nombre: r.nombre,
        stock_actual: Number(r.stock_actual) || 0,
        stock_minimo: Number(r.stock_minimo) || 0,
        precio_unitario: tienePrecioCol ? (Number(r.precio_unitario) || 0) : 0
      });
    }
  }

  // Validar disponibilidad antes de modificar stock
  for (const [idRep, deseado] of mapaDeseado.entries()) {
    const repInfo = repsInfoMap.get(idRep);
    if (!repInfo) {
      const err = new Error('Uno de los repuestos seleccionados no pertenece a este taller o no existe');
      err.statusCode = 400;
      throw err;
    }
    const cantActual = mapaActual.get(idRep)?.cantidad || 0;
    const deltaConsumo = deseado.cantidad - cantActual; // > 0 descuenta stock, < 0 devuelve stock
    if (deltaConsumo > 0 && repInfo.stock_actual < deltaConsumo) {
      const err = new Error(
        `Stock insuficiente para "${repInfo.nombre}" (disponible: ${repInfo.stock_actual}, solicitado adicional: ${deltaConsumo})`
      );
      err.statusCode = 400;
      throw err;
    }
  }

  // Devolver stock de repuestos eliminados de la OT
  for (const [idRep, prev] of mapaActual.entries()) {
    if (!mapaDeseado.has(idRep) && prev.cantidad > 0) {
      const repRes = await client.query(
        'SELECT id_repuesto, stock_actual, stock_minimo FROM repuesto WHERE id_repuesto = $1 AND id_taller = $2',
        [idRep, idTaller]
      );
      if (repRes.rows.length > 0) {
        const rep = repRes.rows[0];
        const anterior = Number(rep.stock_actual) || 0;
        const nuevo = anterior + prev.cantidad;
        await client.query(
          'UPDATE repuesto SET stock_actual = $1 WHERE id_repuesto = $2 AND id_taller = $3',
          [nuevo, idRep, idTaller]
        );
        await registrarMovimientoStock(client, {
          idRepuesto: idRep,
          tipo: 'Entrada',
          cantidad: prev.cantidad,
          anterior,
          nuevo,
          motivo: `Devolución quitado de OT #${idOt}`,
          idOt,
          idUsuario,
          idTaller
        });
      }
      await client.query('DELETE FROM ot_repuesto WHERE id_ot = $1 AND id_repuesto = $2', [idOt, idRep]);
    }
  }

  // Aplicar altas, aumentos o reducciones de cantidad
  for (const [idRep, deseado] of mapaDeseado.entries()) {
    const repInfo = repsInfoMap.get(idRep);
    const prev = mapaActual.get(idRep);
    const cantActual = prev?.cantidad || 0;
    const deltaConsumo = deseado.cantidad - cantActual;
    const precioFinal =
      deseado.precio_unitario !== null
        ? deseado.precio_unitario
        : (prev?.precio_unitario ?? repInfo.precio_unitario ?? 0);

    if (deltaConsumo > 0) {
      const anterior = repInfo.stock_actual;
      const nuevo = anterior - deltaConsumo;
      await client.query(
        'UPDATE repuesto SET stock_actual = $1 WHERE id_repuesto = $2 AND id_taller = $3',
        [nuevo, idRep, idTaller]
      );
      await registrarMovimientoStock(client, {
        idRepuesto: idRep,
        tipo: 'Salida',
        cantidad: deltaConsumo,
        anterior,
        nuevo,
        motivo: `Consumo OT #${idOt}`,
        idOt,
        idUsuario,
        idTaller
      });
      if (nuevo <= repInfo.stock_minimo) {
        await client.query(
          `INSERT INTO alerta_stock (id_repuesto, estado, id_taller)
           VALUES ($1, 'Activa', $2)`,
          [idRep, idTaller]
        );
      }
    } else if (deltaConsumo < 0) {
      const devuelto = Math.abs(deltaConsumo);
      const anterior = repInfo.stock_actual;
      const nuevo = anterior + devuelto;
      await client.query(
        'UPDATE repuesto SET stock_actual = $1 WHERE id_repuesto = $2 AND id_taller = $3',
        [nuevo, idRep, idTaller]
      );
      await registrarMovimientoStock(client, {
        idRepuesto: idRep,
        tipo: 'Entrada',
        cantidad: devuelto,
        anterior,
        nuevo,
        motivo: `Ajuste cantidad OT #${idOt}`,
        idOt,
        idUsuario,
        idTaller
      });
    }

    await client.query(
      `INSERT INTO ot_repuesto (id_ot, id_repuesto, cantidad, precio_unitario, id_taller)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id_ot, id_repuesto)
       DO UPDATE SET cantidad = EXCLUDED.cantidad, precio_unitario = EXCLUDED.precio_unitario`,
      [idOt, idRep, deseado.cantidad, precioFinal, idTaller]
    );
  }

  const finalRes = await client.query(
    `SELECT otr.id_repuesto, otr.cantidad, otr.precio_unitario, r.codigo, r.nombre
     FROM ot_repuesto otr
     JOIN repuesto r ON r.id_repuesto = otr.id_repuesto
     WHERE otr.id_ot = $1 AND r.id_taller = $2
     ORDER BY r.nombre ASC`,
    [idOt, idTaller]
  );
  return finalRes.rows;
}

// ==========================================
// SEGURIDAD Y MIDDLEWARES GLOBALES
// ==========================================
app.set('trust proxy', 1);
// frame-src blob: permite mostrar la vista previa del PDF
app.use(helmet({ contentSecurityPolicy: { directives: { 'frame-src': ["'self'", 'blob:'] } } }));
app.use(corsConfig);
// El logo del taller necesita un límite mayor (va antes del general)
app.use('/api/taller', express.json({ limit: '1mb' }));
app.use(express.json({ limit: '100kb' }));
app.use('/api', limiteGeneral);

// ==========================================
// RUTAS PÚBLICAS (sin token)
// ==========================================
app.use('/api/auth/login', limiteLogin);
// Al registrar un taller nuevo se crea su prueba de 14 días con el plan que eligió en el formulario
app.post('/api/auth/registro-taller', (req, res, next) => {
  const enviar = res.json.bind(res);
  res.json = async (cuerpo) => {
    res.json = enviar;
    try {
      const idTaller = res.statusCode < 400 ? idTallerDeRespuesta(cuerpo) : null;
      if (idTaller) {
        await suscripciones.crearPrueba(idTaller, db, {
          planPreferido: req.body?.plan,
          modalidad: req.body?.facturacion
        });
      }
    } catch (error) {
      console.error('No se pudo crear la prueba gratuita:', error.message);
    }
    return enviar(cuerpo);
  };
  next();
});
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
// SUSCRIPCIÓN: plan, prueba de 14 días, límites y funciones exclusivas
// ==========================================
// Consultar es para todos; contratar, cambiar de plan o cancelar es solo del administrador
app.use(
  '/api/suscripcion',
  (req, res, next) => (req.method === 'GET' ? next() : soloAdmin(req, res, next)),
  suscripciones.router
);
// Guardia para el resto de la API (los prefijos van sin /api)
app.use('/api', suscripciones.guardiaGlobal({
  libres: ['/suscripcion'],
  exclusivas: { '/reportes': 'reportes', '/chatbot': 'ia' },
  limites: [
    { metodo: 'POST', ruta: '/ordenes', tipo: 'ot' },
    { metodo: 'POST', ruta: /^\/cotizaciones\/\d+\/orden$/, tipo: 'ot' },
    { metodo: 'POST', ruta: '/trabajadores', tipo: 'usuarios' }
  ]
}));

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
    const rutNormalizado = rut && String(rut).trim() ? normalizarRut(rut) : null;
    if (rut && String(rut).trim() && !rutNormalizado) {
      return res.status(400).json({ error: ERROR_RUT_INVALIDO });
    }
    const estaActivo =
      typeof activo === 'boolean' ? activo : (estado || 'Activo') !== 'Inactivo';

    const datosMecanico = [
      nombre,
      rutNormalizado,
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
    const rutNormalizado = rut && String(rut).trim() ? normalizarRut(rut) : null;
    if (rut && String(rut).trim() && !rutNormalizado) {
      return res.status(400).json({ error: ERROR_RUT_INVALIDO });
    }
    const estaActivo =
      typeof activo === 'boolean' ? activo : (estado || 'Activo') !== 'Inactivo';

    const updateRes = await db.query(
      `UPDATE mecanico
       SET nombre = $1, rut = $2, cargo = $3, correo = $4, acceso = $5, activo = $6
       WHERE id_mecanico = $7 AND id_taller = $8
       RETURNING *`,
      [nombre, rutNormalizado, cargo || 'Mecánico', correo || null, acceso || 'Mecánico', estaActivo, id, req.idTaller]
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
        cat: item.categoria || 'Otros',
        categoria: item.categoria || 'Otros',
        ubi: item.ubicacion || 'Sin ubicación',
        stock,
        min,
        precio_unitario: Number(item.precio_unitario) || 0,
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

app.get('/api/inventario/categorias', (req, res) => {
  res.json(CATEGORIAS_REPUESTO);
});

app.post('/api/inventario', async (req, res) => {
  try {
    const { sku, nombre, stock, stock_actual, min, stock_minimo, ubi, ubicacion, categoria, cat } = req.body;
    const stockVal = stock ?? stock_actual ?? 0;
    const minVal = min ?? stock_minimo ?? 0;
    const ubiVal = ubi || ubicacion || 'Bodega General';

    const categoriaIngresada = normalizarCategoria(categoria ?? cat);
    if (categoriaIngresada === null) {
      return res.status(400).json({ error: ERROR_CATEGORIA_INVALIDA });
    }
    const categoriaVal = categoriaIngresada || 'Otros';

    const result = await db.query(
      `INSERT INTO repuesto (codigo, nombre, stock_actual, stock_minimo, ubicacion, categoria, id_taller)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [sku, nombre, stockVal, minVal, ubiVal, categoriaVal, req.idTaller]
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
    const { nombre, stock, stock_actual, min, stock_minimo, ubicacion, ubi, categoria, cat } = req.body;
    const stockVal = stock_actual ?? stock ?? 0;
    const minVal = stock_minimo ?? min ?? 0;
    const ubiVal = ubicacion || ubi || 'Bodega General';

    const categoriaIngresada = normalizarCategoria(categoria ?? cat);
    if (categoriaIngresada === null) {
      return res.status(400).json({ error: ERROR_CATEGORIA_INVALIDA });
    }

    const result = await db.query(
      `UPDATE repuesto
       SET nombre = $1, stock_actual = $2, stock_minimo = $3, ubicacion = $4,
           categoria = COALESCE($5, categoria)
       WHERE codigo = $6 AND id_taller = $7
       RETURNING *`,
      [nombre, stockVal, minVal, ubiVal, categoriaIngresada || null, sku, req.idTaller]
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

    await registrarMovimientoStock(db, {
      idRepuesto: rep.id_repuesto,
      tipo: cambio > 0 ? 'Entrada' : 'Salida',
      cantidad: Math.abs(cambio),
      anterior: Number(rep.stock_actual),
      nuevo: nuevoStock,
      motivo: cambio > 0 ? 'Ingreso / reposición' : 'Salida / descuento',
      idOt: null,
      idUsuario: req.usuario.id_usuario,
      idTaller: req.idTaller
    });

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
        cat: item.categoria || 'Otros',
        categoria: item.categoria || 'Otros',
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
    const rutNormalizado = normalizarRut(rut);
    if (!rutNormalizado) {
      return res.status(400).json({ error: ERROR_RUT_INVALIDO });
    }

    const result = await db.query(
      `INSERT INTO cliente (tipo_cliente, nombre_razon_social, rut, telefono, email, direccion, id_taller)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [tipo_cliente || 'Persona', nombreFinal, rutNormalizado, telefono || null, email || null, direccion || null, req.idTaller]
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
    const rutNormalizado = normalizarRut(rut);
    if (!rutNormalizado) {
      return res.status(400).json({ error: ERROR_RUT_INVALIDO });
    }

    const result = await db.query(
      `UPDATE cliente
       SET nombre_razon_social = $1, rut = $2, telefono = $3, email = $4, direccion = $5
       WHERE id_cliente = $6 AND id_taller = $7
       RETURNING *`,
      [nombreFinal, rutNormalizado, telefono || null, email || null, direccion || null, id, req.idTaller]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Cliente no encontrado' });
    }
    res.json({ mensaje: 'Cliente actualizado correctamente', data: result.rows[0] });
  } catch (error) {
    console.error('Error actualizando cliente:', error);
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Ya existe un cliente con ese RUT' });
    }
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
    const patenteNormalizada = normalizarPatente(patente);
    if (!patenteNormalizada) {
      return res.status(400).json({ error: ERROR_PATENTE_INVALIDA });
    }
    const result = await db.query(
      `INSERT INTO vehiculo (patente, marca, modelo, anio, id_cliente, id_taller)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [patenteNormalizada, marca, modelo, anio || null, id_cliente || null, req.idTaller]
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
    const patenteNormalizada = normalizarPatente(patente);
    if (!patenteNormalizada) {
      return res.status(400).json({ error: ERROR_PATENTE_INVALIDA });
    }
    const result = await db.query(
      `UPDATE vehiculo
       SET patente = $1, marca = $2, modelo = $3, anio = $4, id_cliente = $5
       WHERE id_vehiculo = $6 AND id_taller = $7
       RETURNING *`,
      [patenteNormalizada, marca, modelo, anio || null, id_cliente || null, id, req.idTaller]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Vehículo no encontrado' });
    }
    res.json({ mensaje: 'Vehículo actualizado correctamente', data: result.rows[0] });
  } catch (error) {
    console.error('Error actualizando vehículo:', error);
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Ya existe un vehículo con esa patente' });
    }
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
         o.mano_obra,
         o.diagnostico_tecnico,
         o.tipo_servicio,
         o.codigo_seguimiento,
         o.fecha_presupuesto,
         o.fecha_aprobacion,
         o.id_vehiculo,
         o.id_mecanico,
         m.nombre AS nombre_mecanico,
         v.patente,
         c.nombre_razon_social AS nombre_cliente,
         COALESCE(
           (
             SELECT json_agg(
               json_build_object(
                 'id_mecanico', om.id_mecanico,
                 'nombre', mec.nombre,
                 'rol_asignado', om.rol_asignado,
                 'fecha_asignacion', om.fecha_asignacion
               )
               ORDER BY CASE WHEN om.rol_asignado = 'Principal' THEN 0 ELSE 1 END, mec.nombre ASC
             )
             FROM ot_mecanico om
             JOIN mecanico mec ON mec.id_mecanico = om.id_mecanico AND mec.id_taller = o.id_taller
             WHERE om.id_ot = o.id_ot
           ),
           '[]'::json
         ) AS mecanicos,
         COALESCE(
           (
             SELECT json_agg(
               json_build_object(
                 'id_repuesto', otr.id_repuesto,
                 'codigo', rep.codigo,
                 'nombre', rep.nombre,
                 'cantidad', otr.cantidad,
                 'precio_unitario', otr.precio_unitario
               )
               ORDER BY rep.nombre ASC
             )
             FROM ot_repuesto otr
             JOIN repuesto rep ON rep.id_repuesto = otr.id_repuesto AND rep.id_taller = o.id_taller
             WHERE otr.id_ot = o.id_ot
           ),
           '[]'::json
         ) AS repuestos
       FROM orden_trabajo o
       JOIN vehiculo v ON o.id_vehiculo = v.id_vehiculo
       LEFT JOIN cliente c ON v.id_cliente = c.id_cliente
       LEFT JOIN mecanico m ON o.id_mecanico = m.id_mecanico
       WHERE o.id_taller = $1
       ORDER BY o.id_ot DESC`,
      [req.idTaller]
    );

    const ordenes = result.rows.map((row) => {
      const listaMecanicos = Array.isArray(row.mecanicos) ? row.mecanicos : [];
      const nombres = listaMecanicos.map((item) => item.nombre).filter(Boolean);
      const listaRepuestos = Array.isArray(row.repuestos) ? row.repuestos : [];
      return {
        ...row,
        mecanicos: listaMecanicos,
        nombres_mecanicos: nombres.length > 0 ? nombres.join(', ') : (row.nombre_mecanico || ''),
        repuestos: listaRepuestos
      };
    });

    res.json(ordenes);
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
      mecanicos,
      ids_mecanicos,
      repuestos,
      creado_por,
      descripcion_falla,
      diagnostico,
      plazo_responsabilidad,
      total_estimado,
      mano_obra,
      diagnostico_tecnico,
      tipo_servicio,
      estado
    } = req.body;

    if (!id_vehiculo) {
      return res.status(400).json({ error: 'Debe seleccionar un vehículo' });
    }

    // Toda OT nueva parte en "Ingresada" salvo que se indique un estado válido
    const estadoInicial = estado ? normalizarEstadoOt(estado) : 'Ingresada';
    if (!estadoInicial) {
      return res.status(400).json({ error: `Estado de orden no válido: "${estado}"` });
    }

    const listaCandidata = Array.isArray(mecanicos)
      ? mecanicos.map((item) => Number(item?.id_mecanico ?? item)).filter((n) => Number.isInteger(n) && n > 0)
      : Array.isArray(ids_mecanicos)
        ? ids_mecanicos.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0)
        : [];

    const mecanicoPrincipal = id_mecanico || listaCandidata[0] || null;

    const result = await db.query(
      `INSERT INTO orden_trabajo (
         id_vehiculo, id_mecanico, creado_por, diagnostico,
         plazo_responsabilidad, total_estimado, mano_obra, estado, id_taller, diagnostico_tecnico, tipo_servicio
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *, id_ot AS id_orden`,
      [
        id_vehiculo,
        mecanicoPrincipal,
        creado_por || req.usuario.id_usuario || null,
        descripcion_falla || diagnostico || '',
        plazo_responsabilidad || null,
        total_estimado || 0,
        aEnteroNoNegativo(mano_obra),
        estadoInicial,
        req.idTaller,
        diagnostico_tecnico ? String(diagnostico_tecnico) : null,
        ['rapida', 'completa'].includes(tipo_servicio) ? tipo_servicio : null
      ]
    );

    const ordenCreada = result.rows[0];
    let totalesOt = null;
    let asignadosMecanicos = [];
    let asignadosRepuestos = [];

    try {
      asignadosMecanicos = (await sincronizarMecanicosOt(db, req.idTaller, ordenCreada.id_ot, {
        ...req.body,
        id_mecanico: mecanicoPrincipal
      })) || [];

      asignadosRepuestos = (await sincronizarRepuestosOt(
        db,
        req.idTaller,
        ordenCreada.id_ot,
        req.usuario.id_usuario,
        { repuestos }
      )) || [];

      // El total lo fija el servidor: repuestos + mano de obra
      totalesOt = await recalcularTotalOt(db, req.idTaller, ordenCreada.id_ot, {
        totalReferencia: mano_obra === undefined ? total_estimado : null
      });
    } catch (syncError) {
      // Revertir stock/filas si falló la validación de repuestos y eliminar la OT recién creada
      await sincronizarRepuestosOt(
        db,
        req.idTaller,
        ordenCreada.id_ot,
        req.usuario.id_usuario,
        {},
        { devolverTodo: true }
      ).catch(() => {});
      await db.query('DELETE FROM ot_mecanico WHERE id_ot = $1', [ordenCreada.id_ot]).catch(() => {});
      await db.query('DELETE FROM orden_trabajo WHERE id_ot = $1 AND id_taller = $2', [
        ordenCreada.id_ot,
        req.idTaller
      ]).catch(() => {});

      if (syncError.statusCode) {
        return res.status(syncError.statusCode).json({ error: syncError.message });
      }
      throw syncError;
    }

    res.status(201).json({
      mensaje: 'Orden creada exitosamente',
      data: {
        ...ordenCreada,
        ...(totalesOt || {}),
        mecanicos: asignadosMecanicos,
        repuestos: asignadosRepuestos
      }
    });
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
      mano_obra,
      diagnostico_tecnico,
      id_mecanico,
      mecanicos,
      ids_mecanicos,
      repuestos,
      fecha_cierre,
      fecha_entrega,
      plazo_responsabilidad,
      tipo_servicio
    } = req.body;

    const existeRes = await db.query(
      'SELECT id_ot, estado, mano_obra, diagnostico_tecnico FROM orden_trabajo WHERE id_ot = $1 AND id_taller = $2',
      [id, req.idTaller]
    );
    if (existeRes.rows.length === 0) {
      return res.status(404).json({ error: 'Orden de trabajo no encontrada' });
    }

    // Se valida ANTES de sincronizar repuestos: esa función descuenta stock y no debe
    // ejecutarse si el cambio de estado es inválido.
    const ordenActual = existeRes.rows[0];
    const estadoActual = normalizarEstadoOt(ordenActual.estado) || ordenActual.estado;
    const estadoNuevo =
      estado === undefined || estado === null || estado === ''
        ? estadoActual
        : normalizarEstadoOt(estado);
    if (!estadoNuevo) {
      return res.status(400).json({ error: `Estado de orden no válido: "${estado}"` });
    }

    const errorFlujo = validarCambioEstadoOt(estadoActual, estadoNuevo);
    if (errorFlujo) {
      return res.status(400).json({ error: errorFlujo });
    }

    let asignadosRepuestos = [];
    if (Array.isArray(repuestos)) {
      try {
        asignadosRepuestos = (await sincronizarRepuestosOt(
          db,
          req.idTaller,
          Number(id),
          req.usuario.id_usuario,
          { repuestos }
        )) || [];
      } catch (repError) {
        if (repError.statusCode) {
          return res.status(repError.statusCode).json({ error: repError.message });
        }
        throw repError;
      }
    }

    const tieneListaMecanicos = Array.isArray(mecanicos) || Array.isArray(ids_mecanicos);
    const listaCandidata = Array.isArray(mecanicos)
      ? mecanicos.map((item) => Number(item?.id_mecanico ?? item)).filter((n) => Number.isInteger(n) && n > 0)
      : Array.isArray(ids_mecanicos)
        ? ids_mecanicos.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0)
        : [];

    const mecanicoPrincipal = tieneListaMecanicos
      ? (listaCandidata[0] || null)
      : (id_mecanico || null);

    const result = await db.query(
      `UPDATE orden_trabajo
       SET diagnostico = $1,
           estado = $2,
           mano_obra = COALESCE($3, mano_obra),
           id_mecanico = $4,
           fecha_cierre = CASE
             WHEN $11::text = 'Terminado' AND estado::text <> 'Terminado' THEN COALESCE($5, CURRENT_DATE)
             WHEN $11::text <> 'Terminado' AND estado::text = 'Terminado' THEN NULL
             ELSE COALESCE($5, fecha_cierre) END,
           fecha_entrega = COALESCE($6, fecha_entrega),
           plazo_responsabilidad = COALESCE($7, plazo_responsabilidad),
           diagnostico_tecnico = COALESCE($10, diagnostico_tecnico),
           tipo_servicio = COALESCE($12, tipo_servicio),
           fecha_presupuesto = CASE
             WHEN $11::text = 'Presupuesto emitido' AND estado::text <> 'Presupuesto emitido' THEN NOW()
             ELSE fecha_presupuesto END,
           fecha_aprobacion = CASE
             WHEN $11::text = 'Aprobado' AND estado::text <> 'Aprobado' THEN NOW()
             ELSE fecha_aprobacion END
       WHERE id_ot = $8 AND id_taller = $9
       RETURNING *, id_ot AS id_orden`,
      [
        descripcion_falla ?? diagnostico ?? '',
        estadoNuevo,
        mano_obra !== undefined && mano_obra !== '' ? aEnteroNoNegativo(mano_obra) : null,
        mecanicoPrincipal,
        fecha_cierre || null,
        fecha_entrega || null,
        plazo_responsabilidad || null,
        id,
        req.idTaller,
        diagnostico_tecnico !== undefined ? String(diagnostico_tecnico) : null,
        estadoNuevo,
        ['rapida', 'completa'].includes(tipo_servicio) ? tipo_servicio : null
      ]
    );

    const ordenActualizada = result.rows[0];

    // El total lo fija el servidor: repuestos (ya sincronizados) + mano de obra
    const totalesOt = await recalcularTotalOt(db, req.idTaller, ordenActualizada.id_ot, {
      totalReferencia: mano_obra === undefined ? total_estimado : null
    });
    const asignadosMecanicos = (await sincronizarMecanicosOt(db, req.idTaller, ordenActualizada.id_ot, {
      ...req.body,
      id_mecanico: mecanicoPrincipal
    })) || [];

    res.json({
      mensaje: 'Orden de trabajo actualizada correctamente',
      data: {
        ...ordenActualizada,
        ...(totalesOt || {}),
        mecanicos: asignadosMecanicos,
        repuestos: asignadosRepuestos
      }
    });
  } catch (error) {
    console.error('Error actualizando orden:', error);
    res.status(500).json({ error: 'Error interno al actualizar la orden' });
  }
});

app.patch('/api/ordenes/:id/repuestos', async (req, res) => {
  try {
    const idOt = Number(req.params.id);
    if (!Number.isInteger(idOt) || idOt <= 0) {
      return res.status(400).json({ error: 'ID de orden inválido' });
    }

    const ordenRes = await db.query(
      `SELECT o.id_ot, o.estado, v.patente
       FROM orden_trabajo o
       JOIN vehiculo v ON v.id_vehiculo = o.id_vehiculo
       WHERE o.id_ot = $1 AND o.id_taller = $2`,
      [idOt, req.idTaller]
    );

    if (ordenRes.rows.length === 0) {
      return res.status(404).json({ error: 'Orden de trabajo no encontrada' });
    }

    let listaObjetivo = Array.isArray(req.body.repuestos) ? req.body.repuestos : null;

    // Soporte para acción puntual: { accion: 'agregar' | 'quitar', id_repuesto, cantidad }
    if (!listaObjetivo && req.body.id_repuesto) {
      const idRep = Number(req.body.id_repuesto);
      const cant = Math.max(1, Math.round(Number(req.body.cantidad) || 1));
      const accion = String(req.body.accion || 'agregar').toLowerCase();

      const actualesRes = await db.query(
        'SELECT id_repuesto, cantidad, precio_unitario FROM ot_repuesto WHERE id_ot = $1',
        [idOt]
      );
      const mapa = new Map(
        actualesRes.rows.map((r) => [
          Number(r.id_repuesto),
          {
            id_repuesto: Number(r.id_repuesto),
            cantidad: Number(r.cantidad) || 0,
            precio_unitario: Number(r.precio_unitario) || 0
          }
        ])
      );

      if (accion === 'quitar' || accion === 'restar') {
        if (mapa.has(idRep)) {
          const prev = mapa.get(idRep);
          const nuevaCant = prev.cantidad - cant;
          if (nuevaCant <= 0) {
            mapa.delete(idRep);
          } else {
            mapa.set(idRep, { ...prev, cantidad: nuevaCant });
          }
        }
      } else {
        const prev = mapa.get(idRep);
        mapa.set(idRep, {
          id_repuesto: idRep,
          cantidad: (prev?.cantidad || 0) + cant,
          precio_unitario:
            req.body.precio_unitario !== undefined
              ? Math.max(0, Math.round(Number(req.body.precio_unitario) || 0))
              : prev?.precio_unitario
        });
      }

      listaObjetivo = Array.from(mapa.values());
    }

    if (!Array.isArray(listaObjetivo)) {
      return res.status(400).json({ error: 'Debe enviar repuestos o id_repuesto' });
    }

    const repuestosActualizados = await sincronizarRepuestosOt(
      db,
      req.idTaller,
      idOt,
      req.usuario.id_usuario,
      { repuestos: listaObjetivo }
    );

    const totalesOt = await recalcularTotalOt(db, req.idTaller, idOt);

    res.json({
      mensaje: `Repuestos actualizados en OT #${idOt}`,
      id_orden: idOt,
      repuestos: repuestosActualizados,
      mano_obra: totalesOt?.mano_obra,
      total_estimado: totalesOt?.total_estimado
    });
  } catch (error) {
    console.error('Error actualizando repuestos de la OT:', error);
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    res.status(500).json({ error: 'Error interno al actualizar repuestos de la orden' });
  }
});

app.delete('/api/ordenes/:id', soloAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const existeRes = await db.query(
      'SELECT id_ot FROM orden_trabajo WHERE id_ot = $1 AND id_taller = $2',
      [id, req.idTaller]
    );
    if (existeRes.rows.length === 0) {
      return res.status(404).json({ error: 'Orden de trabajo no encontrada' });
    }

    await sincronizarRepuestosOt(
      db,
      req.idTaller,
      Number(id),
      req.usuario.id_usuario,
      {},
      { devolverTodo: true }
    );

    await db.query(
      'DELETE FROM orden_trabajo WHERE id_ot = $1 AND id_taller = $2',
      [id, req.idTaller]
    );

    res.json({ mensaje: 'Orden eliminada correctamente y stock repuesto' });
  } catch (error) {
    console.error('Error eliminando orden:', error);
    res.status(500).json({ error: 'Error interno al eliminar la orden' });
  }
});

// ==========================================
// CONSULTA POR PATENTE
// ==========================================
// Gestionada desde routes/chatbotRoutes.js.
// Autenticacion JWT y permisos por rol conservados.

// ==========================================
// REPORTES (solo administrador)
// ==========================================
app.use('/api/reportes', soloAdmin, require('./routes/reportesRoutes'));

// ==========================================
// DATOS DEL TALLER (solo administrador)
// ==========================================
app.use('/api/taller', require('./routes/tallerRoutes')(soloAdmin, normalizarRut));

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
      `INSERT INTO cotizacion (id_vehiculo, vehiculo_temporal, detalle, total, estado, id_taller, datos_taller)
       VALUES ($1, $2, $3, $4, $5, $6,
         (SELECT to_jsonb(t) - 'logo' FROM taller_config t WHERE t.id_taller = $6))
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

    if (!['Borrador', 'Emitida', 'Aprobada', 'Rechazada'].includes(estado)) {
      return res.status(400).json({ error: 'Estado de cotización inválido' });
    }
    if (typeof detalle !== 'string' || !detalle.trim()) {
      return res.status(400).json({ error: 'El detalle de la cotización es obligatorio' });
    }
    const totalNum = Number(total);
    if (!Number.isFinite(totalNum) || totalNum < 0) {
      return res.status(400).json({ error: 'Total inválido' });
    }

    // El vehículo solo se cambia si viene en la petición (cambiar estado desde la tabla no lo toca)
    const cambiaVehiculo = Object.prototype.hasOwnProperty.call(req.body, 'id_vehiculo') && req.body.id_vehiculo;
    if (cambiaVehiculo) {
      const vehiculoRes = await db.query(
        'SELECT 1 FROM vehiculo WHERE id_vehiculo = $1 AND id_taller = $2',
        [req.body.id_vehiculo, req.idTaller]
      );
      if (vehiculoRes.rows.length === 0) {
        return res.status(400).json({ error: 'El vehículo seleccionado no existe' });
      }
    }

    const result = await db.query(
      `UPDATE cotizacion
       SET detalle = $1, total = $2, estado = $3,
           id_vehiculo = CASE WHEN $4::boolean THEN $5::int ELSE id_vehiculo END
       WHERE id_cotizacion = $6 AND id_taller = $7
       RETURNING *`,
      [detalle, totalNum, estado, !!cambiaVehiculo, cambiaVehiculo ? req.body.id_vehiculo : null, id, req.idTaller]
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

app.post('/api/cotizaciones/:id/orden', async (req, res) => {
  try {
    const { id } = req.params;
    if (!/^\d+$/.test(id)) {
      return res.status(400).json({ error: 'ID de cotización inválido' });
    }
    const cotRes = await db.query(
      'SELECT * FROM cotizacion WHERE id_cotizacion = $1 AND id_taller = $2',
      [id, req.idTaller]
    );
    const cot = cotRes.rows[0];
    if (!cot) return res.status(404).json({ error: 'Cotización no encontrada' });
    if (cot.id_ot) return res.status(400).json({ error: `Esta cotización ya tiene la orden #${cot.id_ot}` });
    if (cot.estado === 'Rechazada') {
      return res.status(400).json({ error: 'No se puede crear una orden de una cotización rechazada' });
    }
    if (!cot.id_vehiculo) {
      return res.status(400).json({ error: 'Primero registra el vehículo y asígnalo a la cotización (Editar)' });
    }

    // Los montos de la orden van sin IVA. Los repuestos solo se anotan: se agregan
    // desde el inventario para descontar stock y no cobrarlos dos veces.
    const neto = Math.round((Number(cot.total) || 0) / 1.19);
    const { servicio, nota, items } = parsearDetalle(cot.detalle, neto);
    const repuestos = items.find((i) => i.descripcion === 'Repuestos')?.subtotal || 0;
    const manoObra = Math.max(0, neto - repuestos);
    const notaTecnica = [
      `Creada desde la cotización #${cot.id_cotizacion}.`,
      repuestos ? `Repuestos cotizados: $${repuestos.toLocaleString('es-CL')} (agregar desde inventario).` : '',
      `Observaciones: ${nota}`
    ].filter(Boolean).join(' ');

    // Una sola sentencia: si algo falla no queda nada a medias, y no se duplica con doble clic
    const result = await db.query(
      `WITH c AS (
         SELECT id_vehiculo FROM cotizacion
         WHERE id_cotizacion = $1 AND id_taller = $2::int AND id_ot IS NULL
         FOR UPDATE
       ), o AS (
         INSERT INTO orden_trabajo
           (id_vehiculo, creado_por, diagnostico, mano_obra, total_estimado, estado, id_taller, diagnostico_tecnico)
         SELECT id_vehiculo, $3, $4, $5::int, $5::int, 'Ingresada', $2::int, $6 FROM c
         RETURNING id_ot
       )
       UPDATE cotizacion SET id_ot = o.id_ot, estado = 'Aprobada'
       FROM o WHERE id_cotizacion = $1
       RETURNING cotizacion.id_ot`,
      [id, req.idTaller, req.usuario.id_usuario || null, servicio, manoObra, notaTecnica]
    );
    if (!result.rows[0]) {
      return res.status(400).json({ error: 'Esta cotización ya tiene una orden' });
    }
    res.status(201).json({ id_ot: result.rows[0].id_ot });
  } catch (error) {
    console.error('Error creando orden desde cotización:', error);
    res.status(500).json({ error: 'No se pudo crear la orden' });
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

const enviarCorreoApi = async ({ to, subject, html, pdfBuffer, filename, fromName, replyTo }) => {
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
        from: `${String(fromName || 'AutoAdmin Taller').replace(/[<>",;:@\r\n]/g, ' ')} <${process.env.EMAIL_FROM}>`,
        ...(replyTo ? { reply_to: replyTo } : {}),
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

// Una sola fuente para la vista previa y el correo: así el PDF es el mismo
async function cargarCotizacion(id, idTaller) {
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
      [id, idTaller]
    );

  const cot = cotRes.rows[0];
  if (!cot) return null;

  const tallerRes = await db.query('SELECT * FROM taller_config WHERE id_taller = $1', [idTaller]);
  // Datos guardados al emitir; el logo es siempre el actual
  const taller = { ...tallerRes.rows[0], ...cot.datos_taller };

  return {
    cot,
    taller,
    datosPdf: {
      id,
      fecha: cot.fecha_emision,
      estado: cot.estado,
      patente: cot.patente,
      detalle: cot.detalle,
      total: Number(cot.total) || 0,
      cliente: {
        nombre: cot.nombre_cliente,
        rut: cot.rut,
        telefono: cot.telefono,
        email: cot.email,
        direccion: cot.direccion
      },
      taller
    }
  };
}

app.get('/api/cotizaciones/:id/pdf', async (req, res) => {
  try {
    const { id } = req.params;
    if (!/^\d+$/.test(id)) {
      return res.status(400).json({ error: 'ID de cotización inválido' });
    }
    const datos = await cargarCotizacion(id, req.idTaller);
    if (!datos) {
      return res.status(404).json({ error: 'Cotización no encontrada' });
    }
    res.type('application/pdf').send(await generarPdfCotizacion(datos.datosPdf));
  } catch (error) {
    console.error('Error generando vista previa:', error);
    res.status(500).json({ error: 'No se pudo generar la vista previa' });
  }
});

app.post('/api/cotizaciones/:id/enviar', limiteCorreos, async (req, res) => {
  try {
    const { id } = req.params;
    if (!/^\d+$/.test(id)) {
      return res.status(400).json({ error: 'ID de cotización inválido' });
    }

    const datos = await cargarCotizacion(id, req.idTaller);
    if (!datos) {
      return res.status(404).json({ error: 'Cotización no encontrada' });
    }

    const { cot, taller, datosPdf } = datos;
    const { detalle, total, nombre_cliente, email } = cot;
    if (!email) {
      return res.status(400).json({ error: 'El cliente no tiene un email registrado' });
    }

    const montoTotal = Number(total) || 0;
    const neto = Math.round(montoTotal / 1.19);
    const iva = montoTotal - neto;

    let pdfBuffer = null;
    const nombreTaller = taller.nombre || 'AutoAdmin';

    if (correoConfigurado()) {
      try {
        pdfBuffer = await generarPdfCotizacion(datosPdf);
      } catch (pdfError) {
        console.error('No se pudo generar el PDF de la cotización:', pdfError);
      }

      await enviarCorreoApi({
        to: email,
        fromName: nombreTaller,
        replyTo: taller.email,
        subject: `Cotización de Servicio #${id} - ${nombreTaller}`,
        pdfBuffer,
        filename: `Cotizacion-${id}.pdf`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
            <h2 style="color: #2563eb;">${escapeHtml(nombreTaller)}</h2>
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
         COALESCE(
           om.rol_asignado,
           CASE WHEN ot.id_mecanico = m.id_mecanico THEN 'Principal' ELSE 'Asignado' END
         ) AS rol_asignado,
         om.fecha_asignacion,
         v.patente,
         v.marca,
         v.modelo,
         v.anio,
         COALESCE(c.nombre_razon_social, 'Sin cliente') AS cliente
       FROM mecanico m
       LEFT JOIN ot_mecanico om ON om.id_mecanico = m.id_mecanico
       LEFT JOIN orden_trabajo ot
         ON ot.id_taller = m.id_taller
        AND (ot.id_ot = om.id_ot OR ot.id_mecanico = m.id_mecanico)
       LEFT JOIN vehiculo v ON v.id_vehiculo = ot.id_vehiculo AND v.id_taller = m.id_taller
       LEFT JOIN cliente c ON c.id_cliente = v.id_cliente AND c.id_taller = m.id_taller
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
          fecha_asignacion: row.fecha_asignacion || row.fecha_ingreso,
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