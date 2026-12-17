// AutoAdmin · Suscripciones, límites por plan y pago SIMULADO (Express + PostgreSQL, CommonJS)
const express = require('express')

// AJUSTAR a los nombres reales de tus tablas (te ayuda: node verificar_suscripciones.js).
// colTaller: columna que une cada fila con su taller (null si tu base atiende a un solo taller).
// colActivo: null si la tabla de usuarios no tiene esa columna.
const CONFIG = {
  usuarios: { tabla: 'usuario', colTaller: 'id_taller', colActivo: null },
  ordenes: { tabla: 'orden_trabajo', colTaller: 'id_taller', colFecha: 'fecha_ingreso' },
  diasPrueba: 14,
  tasaIva: 0.19
}

const ident = (n) => {
  if (!/^[a-z_][a-z0-9_]*$/i.test(n)) throw new Error(`Identificador inválido: ${n}`)
  return n
}
const envolver = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
const tieneAcceso = (s) => !!s && ['prueba', 'activa', 'cancelada'].includes(s.estado) && s.dias_restantes >= 0
const rechazoInactiva = (s) => ({
  codigo: 'SUSCRIPCION_INACTIVA',
  error: s?.es_prueba
    ? 'Tu prueba gratuita terminó. Elige un plan para continuar.'
    : 'Tu suscripción no está vigente. Renueva o elige un plan para continuar.'
})

// Precios con IVA incluido. En anual, "descuento" es lo que se ahorra frente a 12 meses sueltos.
function calcularCobro(plan, modalidad) {
  const anual = modalidad === 'anual'
  const total = anual ? plan.precio_anual : plan.precio_mensual
  const descuento = anual ? plan.precio_mensual * 12 - plan.precio_anual : 0
  const neto = Math.round(total / (1 + CONFIG.tasaIva))
  return { total, neto, iva: total - neto, descuento }
}

/**
 * pool: instancia de pg.Pool
 * tallerDe(req): id del taller de quien consulta (por defecto req.user.taller_id). Si no se puede saber,
 * se responde 401: nunca se mezclan talleres. Con un solo taller: tallerDe: () => 1
 * puedeAdministrar(req): quién puede contratar o cancelar (por defecto cualquiera autenticado)
 */
function crearSuscripciones(pool, { tallerDe = (req) => req.user?.taller_id ?? req.user?.id_taller, puedeAdministrar = () => true } = {}) {
  const resolverTaller = (req) => {
    try {
      return tallerDe(req) ?? null
    } catch {
      return null
    }
  }
  const sinSesion = (res) => res.status(401).json({ error: 'Sesión no válida.' })

  async function conTransaccion(fn) {
    const cliente = await pool.connect()
    try {
      await cliente.query('BEGIN')
      const resultado = await fn(cliente)
      await cliente.query('COMMIT')
      return resultado
    } catch (e) {
      await cliente.query('ROLLBACK')
      throw e
    } finally {
      cliente.release()
    }
  }

  // Prueba de 14 días con el plan Profesional. Una sola por taller (lo garantiza un índice único).
  // planPreferido / modalidad: lo que la persona eligió al registrarse (se valida contra las tablas).
  async function crearPrueba(tallerId, db = pool, { planPreferido, modalidad } = {}) {
    const { rows } = await db.query(`SELECT id FROM planes WHERE codigo = 'profesional'`)
    if (!rows[0]) throw new Error('Falta el plan profesional en la tabla planes')
    await db.query(
      `INSERT INTO suscripciones
         (taller_id, plan_id, estado, es_prueba, fecha_vencimiento, plan_preferido, modalidad_preferida)
       VALUES ($1, $2, 'prueba', TRUE, CURRENT_DATE + $3::int,
               (SELECT codigo FROM planes WHERE codigo = $4),
               (SELECT codigo FROM modalidades_pago WHERE codigo = $5))
       ON CONFLICT DO NOTHING`,
      [tallerId, rows[0].id, CONFIG.diasPrueba, planPreferido ?? null, modalidad ?? null]
    )
  }

  async function leerSuscripcion(tallerId, db) {
    const { rows } = await db.query(
      `SELECT s.*, s.fecha_inicio::text AS fecha_inicio, s.fecha_vencimiento::text AS fecha_vencimiento,
              (s.fecha_vencimiento - CURRENT_DATE) AS dias_restantes,
              p.codigo AS plan_codigo, p.nombre AS plan_nombre,
              p.max_usuarios, p.max_ot_mes, p.funcionalidades
       FROM suscripciones s JOIN planes p ON p.id = s.plan_id
       WHERE s.taller_id = $1 AND s.estado <> 'reemplazada'
       ORDER BY s.id DESC LIMIT 1`,
      [tallerId]
    )
    return rows[0] || null
  }

  // Suscripción vigente del taller. Sin cron: lo vencido se marca al consultar.
  // Un taller sin suscripción (por ejemplo, uno creado antes de esta función) recibe su prueba.
  async function obtenerSuscripcion(tallerId, db = pool) {
    await db.query(
      `UPDATE suscripciones SET estado = 'vencida'
       WHERE taller_id = $1 AND estado IN ('prueba', 'activa') AND fecha_vencimiento < CURRENT_DATE`,
      [tallerId]
    )
    let s = await leerSuscripcion(tallerId, db)
    if (!s) {
      await crearPrueba(tallerId, db)
      s = await leerSuscripcion(tallerId, db)
    }
    return s
  }

  // Usuarios del taller y OT del mes calendario en curso (el contador "se reinicia" solo cada mes)
  async function usoDelTaller(tallerId, db = pool) {
    const u = CONFIG.usuarios
    const o = CONFIG.ordenes
    const filtroActivo = u.colActivo ? `AND ${ident(u.colActivo)} = TRUE` : ''
    const fecha = ident(o.colFecha)
    const deTaller = (col) => (col ? `${ident(col)} = $1` : '$1::int IS NOT NULL')
    const [usr, ot] = await Promise.all([
      db.query(
        `SELECT COUNT(*)::int AS n FROM ${ident(u.tabla)} WHERE ${deTaller(u.colTaller)} ${filtroActivo}`,
        [tallerId]
      ),
      db.query(
        `SELECT COUNT(*)::int AS n FROM ${ident(o.tabla)}
         WHERE ${deTaller(o.colTaller)}
           AND ${fecha} >= date_trunc('month', CURRENT_DATE)
           AND ${fecha} <  date_trunc('month', CURRENT_DATE) + INTERVAL '1 month'`,
        [tallerId]
      )
    ])
    return { usuarios: usr.rows[0].n, ordenesMes: ot.rows[0].n }
  }

  /* ---------- Middlewares ---------- */

  const rechazoExclusiva = (funcion) => ({
    codigo: 'FUNCION_EXCLUSIVA',
    funcion,
    planRequerido: 'profesional',
    error: 'Esta función es exclusiva del plan Profesional. Mejora tu plan para usarla.'
  })

  const LIMITES = {
    usuarios: {
      max: 'max_usuarios', uso: 'usuarios', codigo: 'LIMITE_USUARIOS',
      texto: (m) => `Tu plan permite hasta ${m} usuarios. Mejora tu plan para agregar más.`
    },
    ot: {
      max: 'max_ot_mes', uso: 'ordenesMes', codigo: 'LIMITE_OT_MES',
      texto: (m) => `Alcanzaste las ${m} órdenes de trabajo de este mes. Mejora tu plan para seguir creando.`
    }
  }

  // null si hay cupo; si no, el cuerpo del rechazo (403)
  async function excedeLimite(s, tallerId, tipo) {
    const l = LIMITES[tipo]
    const max = s[l.max]
    if (max === null) return null
    const uso = (await usoDelTaller(tallerId))[l.uso]
    return uso >= max ? { codigo: l.codigo, limite: max, uso, error: l.texto(max) } : null
  }

  // Bloquea la API si la prueba o el plan están vencidos (402) y deja la suscripción en req.suscripcion
  const requerirSuscripcion = envolver(async (req, res, next) => {
    const tallerId = resolverTaller(req)
    if (tallerId === null) return sinSesion(res)
    const s = await obtenerSuscripcion(tallerId)
    if (!tieneAcceso(s)) return res.status(402).json(rechazoInactiva(s))
    req.suscripcion = s
    next()
  })

  // Funciones exclusivas (por ejemplo 'ia', 'reportes'): 403 con mensaje para mejorar el plan
  const requerirFuncion = (funcion) =>
    envolver(async (req, res, next) => {
      const tallerId = resolverTaller(req)
      if (tallerId === null) return sinSesion(res)
      const s = req.suscripcion || (await obtenerSuscripcion(tallerId))
      if (!tieneAcceso(s)) return res.status(402).json(rechazoInactiva(s))
      if (!s.funcionalidades.includes(funcion)) return res.status(403).json(rechazoExclusiva(funcion))
      req.suscripcion = s
      next()
    })

  const limitador = (tipo) =>
    envolver(async (req, res, next) => {
      const tallerId = resolverTaller(req)
      if (tallerId === null) return sinSesion(res)
      const s = req.suscripcion || (await obtenerSuscripcion(tallerId))
      if (!tieneAcceso(s)) return res.status(402).json(rechazoInactiva(s))
      const rechazo = await excedeLimite(s, tallerId, tipo)
      if (rechazo) return res.status(403).json(rechazo)
      req.suscripcion = s
      next()
    })
  const validarLimiteUsuarios = limitador('usuarios')
  const validarLimiteOT = limitador('ot')

  // UN solo middleware para toda la API (app.use('/api', guardiaGlobal({...}))). Los prefijos van
  // sin '/api'. libres: sin restricción; exclusivas: prefijo -> función; limites: crear usuarios/OT.
  const guardiaGlobal = ({ libres = [], exclusivas = {}, limites = [] } = {}) => {
    const coincide = (ruta, prefijo) => ruta === prefijo || ruta.startsWith(prefijo + '/')
    return envolver(async (req, res, next) => {
      const ruta = req.path
      if (req.method === 'OPTIONS' || libres.some((p) => coincide(ruta, p))) return next()
      const tallerId = resolverTaller(req)
      if (tallerId === null) return sinSesion(res)
      const s = await obtenerSuscripcion(tallerId)
      if (!tieneAcceso(s)) return res.status(402).json(rechazoInactiva(s))
      for (const [prefijo, funcion] of Object.entries(exclusivas)) {
        if (coincide(ruta, prefijo) && !s.funcionalidades.includes(funcion)) {
          return res.status(403).json(rechazoExclusiva(funcion))
        }
      }
      for (const l of limites) {
        if (req.method === l.metodo && coincide(ruta, l.ruta)) {
          const rechazo = await excedeLimite(s, tallerId, l.tipo)
          if (rechazo) return res.status(403).json(rechazo)
        }
      }
      req.suscripcion = s
      next()
    })
  }

  /* ---------- Rutas (montar en /api/suscripcion, ya autenticadas) ---------- */
  const router = express.Router()

  router.get('/', envolver(async (req, res) => {
    const tallerId = resolverTaller(req)
    if (tallerId === null) return sinSesion(res)
    const suscripcion = await obtenerSuscripcion(tallerId)
    const [uso, planes, pagos] = await Promise.all([
      usoDelTaller(tallerId),
      pool.query(
        `SELECT codigo, nombre, precio_mensual, precio_anual, max_usuarios, max_ot_mes, funcionalidades
         FROM planes WHERE activo ORDER BY precio_mensual`
      ),
      pool.query(
        `SELECT id, modalidad, monto_total, descuento, metodo, simulado, estado, pagado_en
         FROM pagos WHERE taller_id = $1 ORDER BY pagado_en DESC LIMIT 20`,
        [tallerId]
      )
    ])
    res.json({ suscripcion, acceso: tieneAcceso(suscripcion), uso, planes: planes.rows, pagos: pagos.rows })
  }))

  // Contratar, cambiar de plan y renovar (pago SIMULADO). Si es el mismo plan y sigue activo, se
  // renueva sumando el periodo al vencimiento; si cambia de plan, el nuevo periodo parte hoy.
  router.post('/contratar', envolver(async (req, res) => {
    if (!puedeAdministrar(req)) return res.status(403).json({ error: 'No tienes permiso para administrar la suscripción.' })
    const { plan: codigo, modalidad } = req.body || {}
    if (!['mensual', 'anual'].includes(modalidad)) return res.status(400).json({ error: 'Modalidad de pago inválida.' })
    const tallerId = resolverTaller(req)
    if (tallerId === null) return sinSesion(res)

    const r = await conTransaccion(async (db) => {
      const { rows: [plan] } = await db.query(`SELECT * FROM planes WHERE codigo = $1 AND activo`, [codigo])
      if (!plan) return { status: 400, cuerpo: { error: 'Plan no encontrado.' } }

      const actual = await obtenerSuscripcion(tallerId, db)
      const uso = await usoDelTaller(tallerId, db)
      if (plan.max_usuarios !== null && uso.usuarios > plan.max_usuarios) {
        return {
          status: 409,
          cuerpo: {
            codigo: 'EXCEDE_LIMITE_USUARIOS',
            error: `El plan ${plan.nombre} permite ${plan.max_usuarios} usuarios y tu taller tiene ${uso.usuarios}. Desactiva usuarios antes de cambiar.`
          }
        }
      }

      const renueva = actual.estado === 'activa' && actual.plan_id === plan.id && actual.dias_restantes >= 0
      if (['prueba', 'activa', 'cancelada'].includes(actual.estado)) {
        await db.query(`UPDATE suscripciones SET estado = 'reemplazada' WHERE id = $1`, [actual.id])
      }

      const cobro = calcularCobro(plan, modalidad)
      const { rows: [nueva] } = await db.query(
        `INSERT INTO suscripciones (taller_id, plan_id, modalidad, estado, precio_pactado, fecha_vencimiento)
         VALUES ($1, $2, $3, 'activa', $4,
                 (COALESCE($5::date, CURRENT_DATE) + ($6::int * INTERVAL '1 month'))::date)
         RETURNING id`,
        [tallerId, plan.id, modalidad, cobro.total, renueva ? actual.fecha_vencimiento : null, modalidad === 'anual' ? 12 : 1]
      )
      await db.query(
        `INSERT INTO pagos (suscripcion_id, taller_id, modalidad, monto_neto, iva, descuento, monto_total)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [nueva.id, tallerId, modalidad, cobro.neto, cobro.iva, cobro.descuento, cobro.total]
      )
      return {
        status: 200,
        cuerpo: { ok: true, simulado: true, cobro, suscripcion: await obtenerSuscripcion(tallerId, db) }
      }
    })
    res.status(r.status).json(r.cuerpo)
  }))

  // Cancelar: no se renueva, pero el taller conserva el acceso hasta la fecha de vencimiento
  router.post('/cancelar', envolver(async (req, res) => {
    if (!puedeAdministrar(req)) return res.status(403).json({ error: 'No tienes permiso para administrar la suscripción.' })
    const tallerId = resolverTaller(req)
    if (tallerId === null) return sinSesion(res)
    const r = await pool.query(
      `UPDATE suscripciones SET estado = 'cancelada', cancelada_en = NOW()
       WHERE taller_id = $1 AND estado = 'activa'`,
      [tallerId]
    )
    if (!r.rowCount) return res.status(409).json({ error: 'No hay una suscripción activa para cancelar.' })
    res.json({ ok: true, suscripcion: await obtenerSuscripcion(tallerId) })
  }))

  return {
    router, crearPrueba, obtenerSuscripcion, usoDelTaller,
    requerirSuscripcion, requerirFuncion, validarLimiteUsuarios, validarLimiteOT, guardiaGlobal
  }
}

module.exports = crearSuscripciones
module.exports.calcularCobro = calcularCobro
