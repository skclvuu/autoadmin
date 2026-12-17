import { useState, useEffect } from 'react'

// ---------- Utilidades de formato ----------
const dosDigitos = (n) => String(n).padStart(2, '0')
const aFechaIso = (d) => `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`
const desdeIso = (iso) => {
  const [y, m, d] = String(iso).split('-').map(Number)
  return new Date(y, m - 1, d)
}
const dinero = (n) => `$${Math.round(Number(n) || 0).toLocaleString('es-CL')}`
const numero = (n) => (Number(n) || 0).toLocaleString('es-CL')
const fechaCorta = (iso) => (iso ? desdeIso(iso).toLocaleDateString('es-CL') : '—')

const etiquetaPeriodo = (iso, agrupar) => {
  const d = desdeIso(iso)
  if (agrupar === 'mes') return d.toLocaleDateString('es-CL', { month: 'short', year: '2-digit' })
  const base = d.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })
  return agrupar === 'semana' ? `Sem. ${base}` : base
}

// ---------- Períodos predefinidos ----------
const lunesDe = (fecha) => {
  const d = new Date(fecha)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}

const PRESETS = [
  {
    id: 'semana',
    label: 'Esta semana',
    calcular: () => ({ desde: aFechaIso(lunesDe(new Date())), hasta: aFechaIso(new Date()), agrupar: 'dia' })
  },
  {
    id: 'semana_pasada',
    label: 'Semana pasada',
    calcular: () => {
      const lunes = lunesDe(new Date())
      lunes.setDate(lunes.getDate() - 7)
      const domingo = new Date(lunes)
      domingo.setDate(lunes.getDate() + 6)
      return { desde: aFechaIso(lunes), hasta: aFechaIso(domingo), agrupar: 'dia' }
    }
  },
  {
    id: 'mes',
    label: 'Este mes',
    calcular: () => {
      const hoy = new Date()
      return { desde: aFechaIso(new Date(hoy.getFullYear(), hoy.getMonth(), 1)), hasta: aFechaIso(hoy), agrupar: 'semana' }
    }
  },
  {
    id: 'mes_anterior',
    label: 'Mes anterior',
    calcular: () => {
      const hoy = new Date()
      return {
        desde: aFechaIso(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1)),
        hasta: aFechaIso(new Date(hoy.getFullYear(), hoy.getMonth(), 0)),
        agrupar: 'semana'
      }
    }
  },
  {
    id: 'anio',
    label: 'Este año',
    calcular: () => {
      const hoy = new Date()
      return { desde: aFechaIso(new Date(hoy.getFullYear(), 0, 1)), hasta: aFechaIso(hoy), agrupar: 'mes' }
    }
  }
]

const TITULOS = {
  ordenes: 'Órdenes de trabajo',
  inventario: 'Inventario y trazabilidad',
  clientes: 'Clientes',
  productos: 'Productos y repuestos'
}

// ---------- Exportar a CSV (se abre bien en Excel) ----------
function descargarCSV(nombreArchivo, columnas, filas) {
  const celda = (valor) => {
    let texto = valor === null || valor === undefined ? '' : String(valor)
    // Evita que Excel interprete textos como fórmulas (=, +, -, @)
    if (typeof valor === 'string' && /^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`
    return /[";\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto
  }
  const lineas = [
    columnas.map((c) => celda(c.titulo)).join(';'),
    ...filas.map((f) => columnas.map((c) => celda(c.valor(f))).join(';'))
  ]
  const blob = new Blob([`\uFEFF${lineas.join('\r\n')}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombreArchivo
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// ---------- Componentes pequeños ----------
const estiloTarjeta = {
  backgroundColor: 'var(--bg-card)',
  border: '1px solid var(--border-color)',
  borderRadius: '12px',
  padding: '20px',
  boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
}

function Indicador({ titulo, valor, detalle }) {
  return (
    <div style={estiloTarjeta}>
      <div style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: '600' }}>{titulo}</div>
      <div className="tarjeta-numero" style={{ fontSize: '28px', fontWeight: '700', margin: '6px 0 2px 0', color: 'var(--text-main)' }}>
        {valor}
      </div>
      {detalle && <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{detalle}</div>}
    </div>
  )
}

function Bloque({ titulo, nota, onExportar, deshabilitarExportar, children }) {
  return (
    <div style={{ ...estiloTarjeta, marginTop: '20px' }}>
      <div className="header-flex" style={{ marginBottom: '14px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '17px', color: 'var(--text-main)' }}>{titulo}</h3>
          {nota && <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>{nota}</div>}
        </div>
        {onExportar && (
          <button
            type="button"
            onClick={onExportar}
            disabled={deshabilitarExportar}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: '1px solid var(--border-color)',
              backgroundColor: 'transparent',
              color: 'var(--text-main)',
              fontSize: '13px',
              fontWeight: '600',
              cursor: deshabilitarExportar ? 'not-allowed' : 'pointer',
              opacity: deshabilitarExportar ? 0.5 : 1
            }}
          >
            Descargar CSV
          </button>
        )}
      </div>
      {children}
    </div>
  )
}

function Tabla({ columnas, filas, vacio = 'Sin datos en el período seleccionado.' }) {
  if (!filas || filas.length === 0) {
    return <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '14px' }}>{vacio}</p>
  }
  return (
    <div className="table-responsive">
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
        <thead>
          <tr style={{ textAlign: 'left', color: 'var(--text-muted)', borderBottom: '1px solid var(--border-color)' }}>
            {columnas.map((c) => (
              <th key={c.titulo} style={{ padding: '0 8px 10px 8px', fontWeight: '600', textAlign: c.derecha ? 'right' : 'left', whiteSpace: 'nowrap' }}>
                {c.titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila, i) => (
            <tr key={i} style={{ borderBottom: '1px solid var(--border-color)' }}>
              {columnas.map((c) => (
                <td key={c.titulo} style={{ padding: '10px 8px', textAlign: c.derecha ? 'right' : 'left', color: 'var(--text-main)' }}>
                  {c.mostrar ? c.mostrar(fila) : c.valor(fila)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// Gráfico de barras agrupadas (sin librerías): datos = [{ etiqueta, valores: { clave: n } }]
function GraficoBarras({ datos, series, formato = numero }) {
  if (!datos || datos.length === 0) {
    return <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '14px' }}>Sin datos en el período seleccionado.</p>
  }
  const maximo = Math.max(1, ...datos.flatMap((d) => series.map((s) => Number(d.valores[s.clave]) || 0)))
  const ALTO = 160

  return (
    <div>
      <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', marginBottom: '12px', fontSize: '13px', color: 'var(--text-muted)' }}>
        {series.map((s) => (
          <span key={s.clave} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '12px', height: '12px', borderRadius: '3px', backgroundColor: s.color }} />
            {s.nombre}
          </span>
        ))}
      </div>
      <div style={{ overflowX: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px', minWidth: 'min-content', paddingBottom: '4px' }}>
          {datos.map((d) => (
            <div key={d.etiqueta} style={{ flex: '1 0 52px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: '4px', height: `${ALTO}px` }}>
                {series.map((s) => {
                  const valor = Number(d.valores[s.clave]) || 0
                  return (
                    <div
                      key={s.clave}
                      title={`${d.etiqueta} · ${s.nombre}: ${formato(valor)}`}
                      style={{
                        width: '18px',
                        height: `${Math.max(valor > 0 ? 3 : 0, (valor / maximo) * ALTO)}px`,
                        backgroundColor: s.color,
                        borderRadius: '4px 4px 0 0'
                      }}
                    />
                  )
                })}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', textAlign: 'center', whiteSpace: 'nowrap' }}>{d.etiqueta}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function BarraRelativa({ valor, maximo }) {
  const pct = maximo > 0 ? Math.round((valor / maximo) * 100) : 0
  return (
    <div style={{ minWidth: '90px', height: '8px', borderRadius: '4px', backgroundColor: 'rgba(148,163,184,0.2)' }}>
      <div style={{ width: `${pct}%`, height: '100%', borderRadius: '4px', backgroundColor: '#2563eb' }} />
    </div>
  )
}

// ---------- Pantalla principal ----------
export default function Reportes({ seccionActiva = 'ordenes' }) {
  const seccion = TITULOS[seccionActiva] ? seccionActiva : 'ordenes'

  const [periodo, setPeriodo] = useState(() => ({ ...PRESETS.find((p) => p.id === 'mes').calcular(), preset: 'mes' }))
  const [respuesta, setRespuesta] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (periodo.desde > periodo.hasta) {
      setRespuesta(null)
      setCargando(false)
      setError('La fecha inicial no puede ser posterior a la final.')
      return undefined
    }

    const control = new AbortController()
    setCargando(true)
    setError('')

    const params = new URLSearchParams({ desde: periodo.desde, hasta: periodo.hasta, agrupar: periodo.agrupar })
    fetch(`/api/reportes/${seccion}?${params}`, { signal: control.signal })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data.error || 'No se pudo cargar el reporte')
        setRespuesta({ seccion, ...data })
        setCargando(false)
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setRespuesta(null)
        setError(err.message || 'No se pudo cargar el reporte')
        setCargando(false)
      })

    return () => control.abort()
  }, [seccion, periodo.desde, periodo.hasta, periodo.agrupar])

  const datos = respuesta && respuesta.seccion === seccion ? respuesta : null
  const usaAgrupacion = seccion === 'inventario'
  const sufijoArchivo = `${periodo.desde}_a_${periodo.hasta}`

  const elegirPreset = (preset) => setPeriodo({ ...preset.calcular(), preset: preset.id })
  const cambiarFecha = (campo, valor) => setPeriodo((prev) => ({ ...prev, [campo]: valor, preset: 'personalizado' }))

  const estiloInput = {
    padding: '8px 10px',
    borderRadius: '8px',
    border: '1px solid var(--border-color)',
    backgroundColor: 'transparent',
    color: 'var(--text-main)',
    fontSize: '14px'
  }

  const controles = (
    <div style={{ ...estiloTarjeta, marginBottom: '20px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '14px' }}>
        {PRESETS.map((p) => {
          const activo = periodo.preset === p.id
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => elegirPreset(p)}
              style={{
                padding: '6px 14px',
                borderRadius: '999px',
                fontSize: '13px',
                fontWeight: '600',
                cursor: 'pointer',
                border: activo ? '1px solid #2563eb' : '1px solid var(--border-color)',
                backgroundColor: activo ? '#2563eb' : 'transparent',
                color: activo ? '#ffffff' : 'var(--text-main)'
              }}
            >
              {p.label}
            </button>
          )
        })}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'flex-end' }}>
        <label style={{ fontSize: '13px', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          Desde
          <input type="date" value={periodo.desde} onChange={(e) => cambiarFecha('desde', e.target.value)} style={estiloInput} />
        </label>
        <label style={{ fontSize: '13px', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          Hasta
          <input type="date" value={periodo.hasta} onChange={(e) => cambiarFecha('hasta', e.target.value)} style={estiloInput} />
        </label>
        {usaAgrupacion && (
          <label style={{ fontSize: '13px', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            Agrupar por
            <select
              value={periodo.agrupar}
              onChange={(e) => setPeriodo((prev) => ({ ...prev, agrupar: e.target.value }))}
              style={estiloInput}
            >
              <option value="dia">Día</option>
              <option value="semana">Semana</option>
              <option value="mes">Mes</option>
            </select>
          </label>
        )}
      </div>
    </div>
  )

  // ---------- Contenido por reporte ----------
  const renderOrdenes = () => {
    const { por_estado: porEstado, por_mecanico: porMecanico, listado, truncado } = datos
    // Si el servidor aún es una versión antigua, no trae kpi: se muestra «—» en vez de romper la pantalla
    const kpi = datos.kpi || {}
    const total = porEstado.reduce((a, e) => a + e.cantidad, 0)
    const columnasEstado = [
      { titulo: 'Estado', valor: (f) => f.estado },
      { titulo: 'Órdenes', valor: (f) => f.cantidad, derecha: true },
      { titulo: '% del total', valor: (f) => (total ? Math.round((f.cantidad / total) * 100) : 0), mostrar: (f) => `${total ? Math.round((f.cantidad / total) * 100) : 0}%`, derecha: true }
    ]

    const columnasMecanico = [
      { titulo: 'Mecánico', valor: (f) => f.mecanico },
      { titulo: 'Órdenes asignadas', valor: (f) => f.asignadas, derecha: true },
      { titulo: 'Terminadas', valor: (f) => f.terminadas, derecha: true }
    ]
    const porTipo = datos.por_tipo || []
    const columnasTipo = [
      { titulo: 'Tipo de servicio', valor: (f) => ({ rapida: 'Rápida', completa: 'Completa' }[f.tipo] || 'Sin clasificar') },
      { titulo: 'Terminadas', valor: (f) => f.terminadas, derecha: true },
      { titulo: 'Facturado', valor: (f) => Math.round(f.facturado), mostrar: (f) => dinero(f.facturado), derecha: true },
      { titulo: 'Promedio por orden', valor: (f) => Math.round(f.facturado / f.terminadas), mostrar: (f) => dinero(f.facturado / f.terminadas), derecha: true }
    ]

    const columnasListado = [
      { titulo: 'Tipo', valor: (f) => ({ rapida: 'Rápida', completa: 'Completa' }[f.tipo_servicio] || 'Sin clasificar') },
      { titulo: 'OT', valor: (f) => f.id_ot, mostrar: (f) => `#${f.id_ot}` },
      { titulo: 'Ingreso', valor: (f) => f.fecha_ingreso, mostrar: (f) => fechaCorta(f.fecha_ingreso) },
      { titulo: 'Cierre', valor: (f) => f.fecha_cierre || '', mostrar: (f) => fechaCorta(f.fecha_cierre) },
      { titulo: 'Patente', valor: (f) => f.patente },
      { titulo: 'Cliente', valor: (f) => f.cliente || '' },
      { titulo: 'Mecánicos', valor: (f) => f.mecanicos },
      { titulo: 'Estado', valor: (f) => f.estado },
      { titulo: 'Mano de obra', valor: (f) => Math.round(f.mano_obra), mostrar: (f) => dinero(f.mano_obra), derecha: true },
      { titulo: 'Total', valor: (f) => Math.round(f.total), mostrar: (f) => dinero(f.total), derecha: true }
    ]

    return (
      <>
        <div className="grid-3">
          <Indicador titulo="Órdenes ingresadas" valor={numero(total)} detalle="En el período" />
          <Indicador titulo="Órdenes terminadas" valor={kpi.ordenes_terminadas === undefined ? '—' : numero(kpi.ordenes_terminadas)} detalle="Cerradas en el período" />
          <Indicador
            titulo="Días promedio de cierre"
            valor={kpi.dias_promedio_cierre === null || kpi.dias_promedio_cierre === undefined ? '—' : String(kpi.dias_promedio_cierre).replace('.', ',')}
            detalle="De ingreso a término"
          />
        </div>

        <Bloque
          titulo="Rápida vs. completa"
          nota="Órdenes terminadas en el período, sin IVA"
          onExportar={() => descargarCSV(`ordenes_por_tipo_${sufijoArchivo}.csv`, columnasTipo, porTipo)}
          deshabilitarExportar={porTipo.length === 0}
        >
          <Tabla columnas={columnasTipo} filas={porTipo} />
        </Bloque>

        <Bloque
          titulo="Órdenes por estado"
          nota="Estado actual de las órdenes que ingresaron en el período"
          onExportar={() => descargarCSV(`ordenes_por_estado_${sufijoArchivo}.csv`, columnasEstado, porEstado)}
          deshabilitarExportar={porEstado.length === 0}
        >
          <Tabla columnas={columnasEstado} filas={porEstado} />
        </Bloque>

        <Bloque
          titulo="Trabajo por mecánico"
          nota="Una orden con varios mecánicos cuenta para cada uno"
          onExportar={() => descargarCSV(`ordenes_por_mecanico_${sufijoArchivo}.csv`, columnasMecanico, porMecanico)}
          deshabilitarExportar={porMecanico.length === 0}
        >
          <Tabla columnas={columnasMecanico} filas={porMecanico} vacio="Ninguna orden con mecánico asignado en el período." />
        </Bloque>

        <Bloque
          titulo="Listado de órdenes"
          nota={truncado ? 'Se muestran las 500 más recientes; acota el período para ver el resto.' : undefined}
          onExportar={() => descargarCSV(`ordenes_${sufijoArchivo}.csv`, columnasListado, listado)}
          deshabilitarExportar={listado.length === 0}
        >
          <Tabla columnas={columnasListado} filas={listado} />
        </Bloque>
      </>
    )
  }

  const renderInventario = () => {
    const { stock_bajo: stockBajo, serie, movimientos, truncado } = datos
    const entradas = serie.reduce((a, s) => a + s.entradas, 0)
    const salidas = serie.reduce((a, s) => a + s.salidas, 0)

    const columnasBajo = [
      { titulo: 'Código', valor: (f) => f.codigo },
      { titulo: 'Repuesto', valor: (f) => f.nombre },
      { titulo: 'Categoría', valor: (f) => f.categoria },
      { titulo: 'Stock actual', valor: (f) => f.stock_actual, derecha: true },
      { titulo: 'Stock mínimo', valor: (f) => f.stock_minimo, derecha: true }
    ]
    const columnasMov = [
      { titulo: 'Fecha', valor: (f) => f.fecha },
      { titulo: 'Repuesto', valor: (f) => `${f.repuesto} (${f.codigo})` },
      { titulo: 'Categoría', valor: (f) => f.categoria },
      { titulo: 'Tipo', valor: (f) => f.tipo },
      { titulo: 'Cantidad', valor: (f) => f.cantidad, derecha: true },
      { titulo: 'Stock', valor: (f) => `${f.anterior ?? '—'} → ${f.nuevo ?? '—'}` },
      { titulo: 'OT', valor: (f) => (f.id_ot ? `#${f.id_ot}` : '') },
      { titulo: 'Patente', valor: (f) => f.patente || '' },
      { titulo: 'Cliente', valor: (f) => f.cliente || '' },
      { titulo: 'Responsable', valor: (f) => f.responsable },
      { titulo: 'Motivo', valor: (f) => f.motivo || '' }
    ]
    const datosGrafico = serie.map((s) => ({
      etiqueta: etiquetaPeriodo(s.periodo, periodo.agrupar),
      valores: { entradas: s.entradas, salidas: s.salidas }
    }))

    return (
      <>
        <div className="grid-4">
          <Indicador titulo="Repuestos con stock bajo" valor={numero(stockBajo.length)} detalle="Stock actual ≤ stock mínimo" />
          <Indicador titulo="Unidades que entraron" valor={numero(entradas)} detalle="En el período" />
          <Indicador titulo="Unidades que salieron" valor={numero(salidas)} detalle="En el período" />
          <Indicador titulo="Movimientos registrados" valor={numero(movimientos.length)} detalle={truncado ? 'Hay más de 500' : 'En el período'} />
        </div>

        <Bloque titulo="Entradas y salidas por período">
          <GraficoBarras
            datos={datosGrafico}
            series={[
              { clave: 'entradas', nombre: 'Entradas', color: '#059669' },
              { clave: 'salidas', nombre: 'Salidas', color: '#dc2626' }
            ]}
          />
        </Bloque>

        <Bloque
          titulo="Stock bajo o agotado"
          nota="Estado actual del inventario (no depende del período)"
          onExportar={() => descargarCSV(`stock_bajo_${aFechaIso(new Date())}.csv`, columnasBajo, stockBajo)}
          deshabilitarExportar={stockBajo.length === 0}
        >
          <Tabla columnas={columnasBajo} filas={stockBajo} vacio="Todos los repuestos están sobre su stock mínimo." />
        </Bloque>

        <Bloque
          titulo="Trazabilidad de movimientos"
          nota={truncado
            ? 'Repuesto → orden de trabajo → vehículo → cliente. Se muestran los 500 más recientes.'
            : 'Repuesto → orden de trabajo → vehículo → cliente'}
          onExportar={() => descargarCSV(`trazabilidad_inventario_${sufijoArchivo}.csv`, columnasMov, movimientos)}
          deshabilitarExportar={movimientos.length === 0}
        >
          <Tabla columnas={columnasMov} filas={movimientos} />
        </Bloque>
      </>
    )
  }

  const renderClientes = () => {
    const { clientes } = datos
    const totalOrdenes = clientes.reduce((a, c) => a + c.ordenes, 0)
    const totalMonto = clientes.reduce((a, c) => a + c.monto, 0)
    const columnas = [
      { titulo: 'Cliente', valor: (f) => f.cliente },
      { titulo: 'RUT', valor: (f) => f.rut || '' },
      { titulo: 'Órdenes', valor: (f) => f.ordenes, derecha: true },
      { titulo: 'Terminadas', valor: (f) => f.terminadas, derecha: true },
      { titulo: 'Vehículos', valor: (f) => f.vehiculos, derecha: true },
      { titulo: 'Facturado (OT terminadas)', valor: (f) => Math.round(f.monto), mostrar: (f) => dinero(f.monto), derecha: true },
      { titulo: 'Última visita', valor: (f) => f.ultima_visita, mostrar: (f) => fechaCorta(f.ultima_visita) },
      { titulo: 'Cotizaciones sin respuesta', valor: (f) => f.cotizaciones_pendientes, derecha: true }
    ]

    return (
      <>
        <div className="grid-3">
          <Indicador titulo="Clientes atendidos" valor={numero(clientes.length)} detalle="Con al menos una orden en el período" />
          <Indicador titulo="Órdenes de esos clientes" valor={numero(totalOrdenes)} />
          <Indicador titulo="Facturado" valor={dinero(totalMonto)} detalle="OT terminadas, sin IVA" />
        </div>
        <Bloque
          titulo="Clientes por actividad"
          nota="Ordenados por cantidad de órdenes. «Cotizaciones sin respuesta» cuenta las emitidas que aún no se aprueban ni rechazan (no depende del período)."
          onExportar={() => descargarCSV(`clientes_${sufijoArchivo}.csv`, columnas, clientes)}
          deshabilitarExportar={clientes.length === 0}
        >
          <Tabla columnas={columnas} filas={clientes} />
        </Bloque>
      </>
    )
  }

  const renderProductos = () => {
    const { por_categoria: porCategoria, top_repuestos: top } = datos
    const maxMonto = Math.max(0, ...porCategoria.map((c) => c.monto))
    const totalUnidades = porCategoria.reduce((a, c) => a + c.unidades, 0)
    const totalMonto = porCategoria.reduce((a, c) => a + c.monto, 0)

    const columnasCategoria = [
      { titulo: 'Categoría', valor: (f) => f.categoria },
      { titulo: 'Unidades', valor: (f) => f.unidades, derecha: true },
      { titulo: 'Órdenes', valor: (f) => f.ordenes, derecha: true },
      { titulo: 'Monto', valor: (f) => Math.round(f.monto), mostrar: (f) => dinero(f.monto), derecha: true },
      { titulo: '', valor: () => '', mostrar: (f) => <BarraRelativa valor={f.monto} maximo={maxMonto} /> }
    ]
    const columnasCsvCategoria = columnasCategoria.filter((c) => c.titulo)
    const columnasTop = [
      { titulo: 'Código', valor: (f) => f.codigo },
      { titulo: 'Repuesto', valor: (f) => f.nombre },
      { titulo: 'Categoría', valor: (f) => f.categoria },
      { titulo: 'Unidades usadas', valor: (f) => f.unidades, derecha: true },
      { titulo: 'Órdenes', valor: (f) => f.ordenes, derecha: true },
      { titulo: 'Monto', valor: (f) => Math.round(f.monto), mostrar: (f) => dinero(f.monto), derecha: true },
      { titulo: 'Stock actual', valor: (f) => f.stock_actual, derecha: true }
    ]

    return (
      <>
        <div className="grid-3">
          <Indicador titulo="Unidades usadas en OT" valor={numero(totalUnidades)} detalle="Órdenes ingresadas en el período" />
          <Indicador titulo="Monto en repuestos" valor={dinero(totalMonto)} detalle="Cantidad × precio cobrado en la OT" />
          <Indicador titulo="Categorías con uso" valor={numero(porCategoria.length)} />
        </div>

        <Bloque
          titulo="Uso por categoría"
          onExportar={() => descargarCSV(`productos_por_categoria_${sufijoArchivo}.csv`, columnasCsvCategoria, porCategoria)}
          deshabilitarExportar={porCategoria.length === 0}
        >
          <Tabla columnas={columnasCategoria} filas={porCategoria} vacio="No se usaron repuestos en órdenes del período." />
        </Bloque>

        <Bloque
          titulo="Repuestos más usados"
          nota="Los 20 con más unidades"
          onExportar={() => descargarCSV(`repuestos_mas_usados_${sufijoArchivo}.csv`, columnasTop, top)}
          deshabilitarExportar={top.length === 0}
        >
          <Tabla columnas={columnasTop} filas={top} vacio="No se usaron repuestos en órdenes del período." />
        </Bloque>
      </>
    )
  }

  const renderers = {
    ordenes: renderOrdenes,
    inventario: renderInventario,
    clientes: renderClientes,
    productos: renderProductos
  }

  return (
    <>
      <p style={{ color: 'var(--text-muted)', margin: '0 0 24px 0' }}>
        {TITULOS[seccion]} · {fechaCorta(periodo.desde)} al {fechaCorta(periodo.hasta)}
      </p>

      {controles}

      {error && (
        <div style={{ ...estiloTarjeta, borderColor: '#fca5a5', color: '#b91c1c', marginBottom: '20px' }}>{error}</div>
      )}

      {cargando && !datos && <p style={{ color: 'var(--text-muted)' }}>Cargando reporte...</p>}

      {datos && (
        <div style={{ opacity: cargando ? 0.55 : 1, transition: 'opacity 0.15s ease' }}>{renderers[seccion]()}</div>
      )}
    </>
  )
}
