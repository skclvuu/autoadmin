import { useState, useEffect } from 'react'
import VehiculoSelect from './VehiculoSelect'
import MecanicoSelect from './MecanicoSelect'

const ESTADOS_FILTRO = [
  { id: 'Todas', label: 'Todas' },
  { id: 'Ingresada', label: 'Ingresadas' },
  { id: 'Pendiente', label: 'Pendientes' },
  { id: 'En Proceso', label: 'En proceso' },
  { id: 'Terminado', label: 'Terminadas' }
]

export default function OrdenesTrabajo({ seccionActiva = 'gestionar' }) {
  const [ordenes, setOrdenes] = useState([])
  const [vehiculos, setVehiculos] = useState([])
  const [mecanicos, setMecanicos] = useState([])
  const [cargando, setCargando] = useState(true)

  const [formulario, setFormulario] = useState({
    id_vehiculo: '', id_mecanico: '', descripcion_falla: '', total_estimado: ''
  })

  const [editandoId, setEditandoId] = useState(null)
  const [datosEditados, setDatosEditados] = useState({
    estado: '', total_estimado: '', descripcion_falla: '', id_mecanico: ''
  })

  const [busqueda, setBusqueda] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('Todas')
  const [paginaActual, setPaginaActual] = useState(1)
  const ordenesPorPagina = 20

  const cargarDatos = async () => {
    try {
      const [resOrdenes, resVehiculos, resMecanicos] = await Promise.all([
        fetch('/api/ordenes'),
        fetch('/api/vehiculos'),
        fetch('/api/mecanicos')
      ])

      const dataOrdenes = await resOrdenes.json()
      setOrdenes(Array.isArray(dataOrdenes) ? dataOrdenes : [])

      const dataVehiculos = await resVehiculos.json()
      setVehiculos(Array.isArray(dataVehiculos) ? dataVehiculos : [])

      if (resMecanicos.ok) {
        const dataMecanicos = await resMecanicos.json()
        setMecanicos(Array.isArray(dataMecanicos) ? dataMecanicos : [])
      }

      setCargando(false)
    } catch (error) {
      console.error('Error conectando al backend:', error)
      setCargando(false)
    }
  }

  useEffect(() => {
    cargarDatos()
  }, [])

  useEffect(() => {
    setPaginaActual(1)
    setEditandoId(null)
  }, [seccionActiva])

  const manejarCambio = (e) => {
    const { name, value } = e.target
    const valorLimpio = name === 'total_estimado' ? value.replace(/\D/g, '') : value
    setFormulario({ ...formulario, [name]: valorLimpio })
  }

  const manejarCambioEdicion = (e) => {
    const { name, value } = e.target
    const valorLimpio = name === 'total_estimado' ? value.replace(/\D/g, '') : value
    setDatosEditados({ ...datosEditados, [name]: valorLimpio })
  }

  const guardarOrden = async (e) => {
    e.preventDefault()
    try {
      const respuesta = await fetch('/api/ordenes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formulario)
      })
      if (respuesta.ok) {
        setFormulario({ id_vehiculo: '', id_mecanico: '', descripcion_falla: '', total_estimado: '' })
        cargarDatos()
      }
    } catch (error) {
      console.error('Error en POST:', error)
    }
  }

  const iniciarEdicion = (orden) => {
    setEditandoId(orden.id_orden)
    setDatosEditados({
      estado: orden.estado,
      total_estimado: orden.total_estimado ? String(Math.round(Number(orden.total_estimado))) : '',
      descripcion_falla: orden.descripcion_falla,
      id_mecanico: orden.id_mecanico || ''
    })
  }

  const guardarEdicion = async (id) => {
    try {
      const respuesta = await fetch(`/api/ordenes/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datosEditados)
      })
      if (respuesta.ok) {
        setEditandoId(null)
        cargarDatos()
      }
    } catch (error) {
      console.error('Error al actualizar:', error)
    }
  }

  const normalizar = (texto) => String(texto || '').trim().toLowerCase()

  const ordenesBase = seccionActiva === 'gestionar'
    ? ordenes.filter((orden) => normalizar(orden.estado) !== 'terminado')
    : ordenes.filter((orden) => {
        if (filtroEstado === 'Todas') return true
        return normalizar(orden.estado) === normalizar(filtroEstado)
      })

  const ordenesFiltradas = ordenesBase.filter((orden) => {
    const q = normalizar(busqueda)
    if (!q) return true
    return (
      String(orden.id_orden || '').toLowerCase().includes(q) ||
      normalizar(orden.patente).includes(q) ||
      normalizar(orden.estado).includes(q) ||
      normalizar(orden.nombre_cliente).includes(q) ||
      normalizar(orden.nombre_mecanico).includes(q) ||
      normalizar(orden.descripcion_falla).includes(q)
    )
  })

  const totalPaginas = Math.ceil(ordenesFiltradas.length / ordenesPorPagina)
  const ordenesPaginadas = ordenesFiltradas.slice(
    (paginaActual - 1) * ordenesPorPagina,
    paginaActual * ordenesPorPagina
  )

  const formatearDinero = (monto) => {
    return new Intl.NumberFormat('es-CL', {
      style: 'currency',
      currency: 'CLP',
      maximumFractionDigits: 0
    }).format(Number(monto) || 0)
  }

  const formatearFecha = (fecha) => {
    if (!fecha) return '-'
    const d = new Date(fecha)
    return Number.isNaN(d.getTime()) ? String(fecha) : d.toLocaleDateString('es-CL')
  }

  const obtenerColorEstado = (estado) => {
    switch (normalizar(estado)) {
      case 'ingresada':
        return { bg: '#e0f2fe', text: '#0369a1' }
      case 'pendiente':
        return { bg: '#fee2e2', text: '#b91c1c' }
      case 'en proceso':
        return { bg: '#fef3c7', text: '#b45309' }
      case 'terminado':
        return { bg: '#d1fae5', text: '#047857' }
      default:
        return { bg: '#f1f5f9', text: '#475569' }
    }
  }

  const inputStyle = {
    width: '100%',
    padding: '10px 12px',
    borderRadius: '6px',
    border: '1px solid var(--border-color)',
    marginTop: '6px',
    fontSize: '14px',
    fontFamily: 'inherit',
    color: 'var(--text-main)',
    backgroundColor: 'transparent',
    boxSizing: 'border-box'
  }

  const editInputStyle = {
    ...inputStyle,
    padding: '4px 8px',
    marginTop: '0',
    border: '1px solid #2563eb'
  }

  const renderTablaOrdenes = () => {
    if (cargando) {
      return <p style={{ color: 'var(--text-muted)' }}>Cargando órdenes...</p>
    }

    return (
      <>
        <div className="table-responsive">
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', marginBottom: '24px' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '14px' }}>
                <th style={{ padding: '0 8px 16px 8px', fontWeight: '600' }}>N° Orden</th>
                {seccionActiva === 'todas' && (
                  <th style={{ padding: '0 8px 16px 8px', fontWeight: '600' }}>Fecha</th>
                )}
                <th style={{ padding: '0 8px 16px 8px', fontWeight: '600' }}>Vehículo / Cliente</th>
                <th style={{ padding: '0 8px 16px 8px', fontWeight: '600' }}>Mecánico</th>
                <th style={{ padding: '0 8px 16px 8px', fontWeight: '600', width: '25%' }}>Detalle Falla</th>
                <th style={{ padding: '0 8px 16px 8px', fontWeight: '600' }}>Total ($)</th>
                <th style={{ padding: '0 8px 16px 8px', fontWeight: '600' }}>Estado</th>
                <th style={{ padding: '0 8px 16px 8px', fontWeight: '600', width: '160px' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {ordenesPaginadas.length > 0 ? (
                ordenesPaginadas.map((orden) => {
                  const colores = obtenerColorEstado(orden.estado)
                  return (
                    <tr key={orden.id_orden} style={{ borderBottom: '1px solid var(--border-color)', fontSize: '14px' }}>
                      <td style={{ padding: '16px 8px', fontWeight: 'bold' }}>#{orden.id_orden}</td>
                      {seccionActiva === 'todas' && (
                        <td style={{ padding: '16px 8px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {formatearFecha(orden.fecha_ingreso || orden.fecha)}
                        </td>
                      )}
                      <td style={{ padding: '16px 8px' }}>
                        <div style={{ fontWeight: '500' }}>{orden.patente}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{orden.nombre_cliente}</div>
                      </td>
                      <td style={{ padding: '16px 8px' }}>
                        {editandoId === orden.id_orden ? (
                          <MecanicoSelect
                            name="id_mecanico"
                            mecanicos={mecanicos}
                            value={datosEditados.id_mecanico}
                            onChange={manejarCambioEdicion}
                            style={editInputStyle}
                            placeholder="Sin asignar"
                          />
                        ) : (orden.nombre_mecanico || 'Sin asignar')}
                      </td>
                      <td style={{ padding: '16px 8px' }}>
                        {editandoId === orden.id_orden ? (
                          <input
                            type="text"
                            name="descripcion_falla"
                            value={datosEditados.descripcion_falla}
                            onChange={manejarCambioEdicion}
                            style={editInputStyle}
                          />
                        ) : orden.descripcion_falla}
                      </td>
                      <td style={{ padding: '16px 8px', fontWeight: '500' }}>
                        {editandoId === orden.id_orden ? (
                          <input
                            type="text"
                            inputMode="numeric"
                            name="total_estimado"
                            value={datosEditados.total_estimado}
                            onChange={manejarCambioEdicion}
                            style={editInputStyle}
                          />
                        ) : formatearDinero(orden.total_estimado)}
                      </td>
                      <td style={{ padding: '16px 8px' }}>
                        {editandoId === orden.id_orden ? (
                          <select
                            name="estado"
                            value={datosEditados.estado}
                            onChange={manejarCambioEdicion}
                            style={editInputStyle}
                          >
                            <option value="Ingresada">Ingresada</option>
                            <option value="Pendiente">Pendiente</option>
                            <option value="En Proceso">En Proceso</option>
                            <option value="Terminado">Terminado</option>
                          </select>
                        ) : (
                          <span
                            style={{
                              backgroundColor: colores.bg,
                              color: colores.text,
                              padding: '4px 10px',
                              borderRadius: '20px',
                              fontSize: '12px',
                              fontWeight: '600',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {orden.estado}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '16px 8px' }}>
                        {editandoId === orden.id_orden ? (
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button
                              onClick={() => guardarEdicion(orden.id_orden)}
                              style={{ padding: '6px 10px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}
                            >
                              Guardar
                            </button>
                            <button
                              onClick={() => setEditandoId(null)}
                              style={{ padding: '6px 10px', backgroundColor: '#6b7280', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => iniciarEdicion(orden)}
                            style={{ backgroundColor: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-main)', padding: '6px 12px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer', fontWeight: '500' }}
                          >
                            Editar
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td colSpan={seccionActiva === 'todas' ? 8 : 7} style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No hay órdenes en esta categoría.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        {totalPaginas > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {Array.from({ length: totalPaginas }, (_, i) => i + 1).map((num) => (
              <button
                key={num}
                onClick={() => setPaginaActual(num)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: num === paginaActual ? 'none' : '1px solid var(--border-color)',
                  backgroundColor: num === paginaActual ? '#2563eb' : 'transparent',
                  color: num === paginaActual ? 'white' : 'var(--text-main)',
                  cursor: 'pointer',
                  fontWeight: '500'
                }}
              >
                {num}
              </button>
            ))}
          </div>
        )}
      </>
    )
  }

  // --- VISTA: TODAS LAS ÓRDENES (con filtros por estado) ---
  if (seccionActiva === 'todas') {
    return (
      <>
        <p style={{ color: 'var(--text-muted)', margin: '0 0 32px 0' }}>
          Consulta y seguimiento de todas las órdenes registradas en AutoAdmin
        </p>

        <div style={{ backgroundColor: 'var(--bg-card)', padding: '24px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', border: '1px solid var(--border-color)' }}>
          <div className="header-flex" style={{ marginBottom: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0, fontSize: '18px', color: 'var(--text-main)' }}>Órdenes registradas</h3>
              <span style={{ backgroundColor: '#eff6ff', color: '#1d4ed8', padding: '4px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: '600' }}>
                {ordenesFiltradas.length} {ordenesFiltradas.length === 1 ? 'resultado' : 'resultados'}
              </span>
            </div>

            <div className="search-box">
              <input
                type="text"
                placeholder="Buscar por número, patente, cliente o mecánico..."
                value={busqueda}
                onChange={(e) => {
                  setBusqueda(e.target.value)
                  setPaginaActual(1)
                }}
                style={{ ...inputStyle, marginTop: 0 }}
              />
            </div>
          </div>

          {/* Filtros por estado */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '24px', paddingBottom: '16px', borderBottom: '1px solid var(--border-color)' }}>
            {ESTADOS_FILTRO.map((est) => {
              const activo = filtroEstado === est.id
              const cantidad =
                est.id === 'Todas'
                  ? ordenes.length
                  : ordenes.filter((o) => normalizar(o.estado) === normalizar(est.id)).length

              return (
                <button
                  key={est.id}
                  type="button"
                  onClick={() => {
                    setFiltroEstado(est.id)
                    setPaginaActual(1)
                  }}
                  style={{
                    padding: '7px 14px',
                    borderRadius: '999px',
                    border: activo ? '1px solid #2563eb' : '1px solid var(--border-color)',
                    backgroundColor: activo ? '#2563eb' : 'transparent',
                    color: activo ? '#ffffff' : 'var(--text-main)',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <span>{est.label}</span>
                  <span
                    style={{
                      fontSize: '11px',
                      padding: '1px 7px',
                      borderRadius: '999px',
                      backgroundColor: activo ? 'rgba(255,255,255,0.2)' : 'rgba(148,163,184,0.18)',
                      color: activo ? '#ffffff' : 'var(--text-muted)'
                    }}
                  >
                    {cantidad}
                  </span>
                </button>
              )
            })}
          </div>

          {renderTablaOrdenes()}
        </div>
      </>
    )
  }

  // --- VISTA POR DEFECTO: GESTIONAR ÓRDENES ---
  return (
    <>
      <p style={{ color: 'var(--text-muted)', margin: '0 0 32px 0' }}>
        Control de reparaciones y estados de taller
      </p>

      {/* Formulario */}
      <div style={{ backgroundColor: 'var(--bg-card)', padding: '24px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', border: '1px solid var(--border-color)', marginBottom: '32px' }}>
        <h3 style={{ margin: '0 0 24px 0', fontSize: '18px', color: 'var(--text-main)' }}>Ingresar Orden de Trabajo</h3>
        <form onSubmit={guardarOrden}>
          <div className="grid-2" style={{ marginBottom: '24px' }}>
            <div>
              <label style={{ fontSize: '14px', fontWeight: '500' }}>Vehículo</label>
              <VehiculoSelect
                name="id_vehiculo"
                vehiculos={vehiculos}
                value={formulario.id_vehiculo}
                onChange={manejarCambio}
                required
                style={inputStyle}
                placeholder="Seleccione patente..."
                formato={(v) => `${v.patente} - ${v.marca} ${v.modelo}`}
              />
            </div>
            <div>
              <label style={{ fontSize: '14px', fontWeight: '500' }}>Mecánico Asignado</label>
              <MecanicoSelect
                name="id_mecanico"
                mecanicos={mecanicos}
                value={formulario.id_mecanico}
                onChange={manejarCambio}
                required
                style={inputStyle}
                placeholder="Buscar o seleccionar mecánico..."
              />
            </div>
            <div>
              <label style={{ fontSize: '14px', fontWeight: '500' }}>Falla Reportada</label>
              <input
                type="text"
                name="descripcion_falla"
                value={formulario.descripcion_falla}
                onChange={manejarCambio}
                required
                placeholder="Describa el problema..."
                style={inputStyle}
              />
            </div>
            <div>
              <label style={{ fontSize: '14px', fontWeight: '500' }}>Presupuesto Estimado</label>
              <input
                type="text"
                inputMode="numeric"
                name="total_estimado"
                value={formulario.total_estimado}
                onChange={manejarCambio}
                placeholder="Ej: 50000"
                style={inputStyle}
              />
            </div>
          </div>
          <button
            type="submit"
            style={{ backgroundColor: '#2563eb', color: 'white', border: 'none', padding: '10px 24px', borderRadius: '6px', fontWeight: '500', cursor: 'pointer' }}
          >
            Generar Orden
          </button>
        </form>
      </div>

      {/* Tabla de Órdenes Activas */}
      <div style={{ backgroundColor: 'var(--bg-card)', padding: '24px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', border: '1px solid var(--border-color)' }}>
        <div className="header-flex" style={{ marginBottom: '24px' }}>
          <h3 style={{ margin: 0, fontSize: '18px', color: 'var(--text-main)' }}>Órdenes Activas en Taller</h3>
          <div className="search-box">
            <input
              type="text"
              placeholder="Buscar patente, cliente o mecánico..."
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value)
                setPaginaActual(1)
              }}
              style={{ ...inputStyle, marginTop: 0 }}
            />
          </div>
        </div>

        {renderTablaOrdenes()}
      </div>
    </>
  )
}