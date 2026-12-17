// Revisa tu base de datos y te dice qué poner en CONFIG de suscripciones.js
// Uso (desde la carpeta del backend, con tu .env):  node verificar_suscripciones.js
try { require('dotenv').config() } catch { /* sin dotenv */ }
const { Pool } = require('pg')

// Si tu conexión vive en otro archivo, reemplaza esta línea por: const pool = require('./db')
const pool = new Pool(process.env.DATABASE_URL ? { connectionString: process.env.DATABASE_URL } : {})

;(async () => {
  const q = (sql, p) => pool.query(sql, p).then((r) => r.rows)
  const tablas = await q(`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1`)
  const nombres = tablas.map((t) => t.table_name)
  const columnas = async (t) => (await q(`SELECT column_name FROM information_schema.columns WHERE table_name = $1 ORDER BY ordinal_position`, [t])).map((c) => c.column_name)

  console.log('\n1) Tablas de suscripción (las crea migracion_suscripciones.sql)')
  for (const t of ['planes', 'modalidades_pago', 'suscripciones', 'pagos']) console.log(`   ${nombres.includes(t) ? 'OK      ' : 'FALTA   '} ${t}`)
  if (nombres.includes('planes')) {
    const planes = await q(`SELECT codigo, precio_mensual, max_usuarios, max_ot_mes FROM planes ORDER BY precio_mensual`)
    console.log('   planes cargados:', planes.map((p) => `${p.codigo} ($${p.precio_mensual}, usuarios ${p.max_usuarios ?? '∞'}, OT/mes ${p.max_ot_mes ?? '∞'})`).join(' | ') || 'ninguno')
  }

  console.log('\n2) ¿Alguna tabla tiene taller_id? (si no, deja colTaller: null en CONFIG)')
  const conTaller = await q(`SELECT DISTINCT table_name FROM information_schema.columns WHERE column_name = 'taller_id' AND table_schema = 'public'`)
  console.log('   ', conTaller.map((t) => t.table_name).filter((t) => !['suscripciones', 'pagos'].includes(t)).join(', ') || 'ninguna: se usa un solo taller')

  console.log('\n3) Candidatas para CONFIG')
  for (const [titulo, patron] of [['usuarios', /usuario|trabajador|empleado/i], ['órdenes de trabajo', /orden/i]]) {
    for (const t of nombres.filter((n) => patron.test(n))) console.log(`   ${titulo}: tabla "${t}" columnas: ${(await columnas(t)).join(', ')}`)
  }
  console.log('\n   En CONFIG pon: usuarios.tabla, usuarios.colActivo (o null),\n   ordenes.tabla y ordenes.colFecha (la fecha en que se crea la OT).\n')
  await pool.end()
})().catch((e) => { console.error('Error:', e.message); process.exit(1) })
