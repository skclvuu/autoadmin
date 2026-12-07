import { useState, useEffect, useRef } from 'react'
import VehiculoSelect from './VehiculoSelect'

// --- Patente chilena: se muestra y guarda como XX-XX-XX ----------------------
// Formatos válidos: 4 letras + 2 números (BC-DF-12) o 2 letras + 4 números (AB-12-34).
const limpiarPatente = (valor) => String(valor ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')

// Para escribir: va agregando los guiones solos mientras se tipea (máx. 6 caracteres)
const formatearPatente = (valor) =>
  (limpiarPatente(valor).slice(0, 6).match(/.{1,2}/g) || []).join('-')

// Para mostrar datos ya guardados: solo da formato si son exactamente 6 caracteres
const mostrarPatente = (valor) =>
  limpiarPatente(valor).length === 6 ? formatearPatente(valor) : String(valor ?? '')

const patenteValida = (valor) => /^([A-Z]{4}[0-9]{2}|[A-Z]{2}[0-9]{4})$/.test(limpiarPatente(valor))

const MENSAJE_PATENTE = 'Patente inválida. Formato chileno: AB-CD-12 (4 letras y 2 números) o AB-12-34 (2 letras y 4 números)'

// Compara patentes ignorando guiones, espacios y mayúsculas
const mismaPatente = (a, b) => !!a && !!b && limpiarPatente(a) === limpiarPatente(b)

function SelectorCliente({ clientes, value, onChange, placeholder = 'Seleccione un cliente...', compacto = false }) {
  const [abierto, setAbierto] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const contenedorRef = useRef(null)

  const formatear = (c) => `${c.nombre} - ${c.rut}`

  useEffect(() => {
    const encontrado = clientes.find((c) => String(c.id_cliente) === String(value))
    setBusqueda(encontrado ? formatear(encontrado) : '')
  }, [value, clientes])

  useEffect(() => {
    const manejarClickFuera = (e) => {
      if (contenedorRef.current && !contenedorRef.current.contains(e.target)) {
        setAbierto(false)
        const encontrado = clientes.find((c) => String(c.id_cliente) === String(value))
        setBusqueda(encontrado ? formatear(encontrado) : '')
      }
    }
    document.addEventListener('mousedown', manejarClickFuera)
    return () => document.removeEventListener('mousedown', manejarClickFuera)
  }, [value, clientes])

  const filtrados = clientes.filter((c) => {
    const texto = formatear(c).toLowerCase()
    return texto.includes(busqueda.toLowerCase())
  })

  const seleccionar = (cliente) => {
    setBusqueda(formatear(cliente))
    onChange(cliente.id_cliente)
    setAbierto(false)
  }

  return (
    <div ref={contenedorRef} style={{ position: 'relative', width: '100%' }}>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <input
          type="text"
          value={busqueda}
          placeholder={placeholder}
          onFocus={() => {
            setAbierto(true)
            setBusqueda('')
          }}
          onChange={(e) => {
            setBusqueda(e.target.value)
            setAbierto(true)
            if (e.target.value === '') onChange('')
          }}
          style={{
            width: '100%',
            padding: compacto ? '5px 28px 5px 8px' : '10px 32px 10px 12px',
            borderRadius: compacto ? '4px' : '6px',
            border: abierto
              ? '1.5px solid #0f172a'
              : compacto
                ? '1px solid #2563eb'
                : '1px solid var(--border-color)',
            marginTop: compacto ? '0' : '6px',
            fontSize: '14px',
            fontFamily: 'inherit',
            color: 'var(--text-main)',
            backgroundColor: 'var(--bg-card)',
            boxSizing: 'border-box',
            outline: 'none'
          }}
        />
        <span
          onClick={() => setAbierto((prev) => !prev)}
          style={{
            position: 'absolute',
            right: '10px',
            top: compacto ? '50%' : 'calc(50% + 3px)',
            transform: 'translateY(-50%)',
            fontSize: '10px',
            color: '#64748b',
            cursor: 'pointer',
            userSelect: 'none'
          }}
        >
          {abierto ? '▲' : '▼'}
        </span>
      </div>

      {abierto && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            boxShadow: '0 8px 20px rgba(15, 23, 42, 0.12)',
            maxHeight: '220px',
            overflowY: 'auto',
            zIndex: 50
          }}
        >
          {filtrados.length > 0 ? (
            filtrados.map((c) => {
              const seleccionado = String(c.id_cliente) === String(value)
              return (
                <div
                  key={c.id_cliente}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    seleccionar(c)
                  }}
                  style={{
                    padding: '10px 14px',
                    fontSize: '14px',
                    cursor: 'pointer',
                    color: 'var(--text-main)',
                    backgroundColor: seleccionado ? '#eff6ff' : 'transparent',
                    fontWeight: seleccionado ? '600' : '400',
                    transition: 'background-color 0.15s'
                  }}
                  onMouseEnter={(e) => {
                    if (!seleccionado) e.currentTarget.style.backgroundColor = '#f8fafc'
                  }}
                  onMouseLeave={(e) => {
                    if (!seleccionado) e.currentTarget.style.backgroundColor = 'transparent'
                  }}
                >
                  {formatear(c)}
                </div>
              )
            })
          ) : (
            <div style={{ padding: '12px 14px', fontSize: '13px', color: 'var(--text-muted)' }}>
              No se encontraron clientes
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function Vehiculos({ seccionActiva = 'registro', clienteInicialId = null, onClienteInicialUsado }) {
  const [vehiculos, setVehiculos] = useState([])
  const [clientes, setClientes] = useState([])
  const [ordenes, setOrdenes] = useState([])
  const [cargando, setCargando] = useState(true)
  const [vehiculoDetalle, setVehiculoDetalle] = useState(null)

  // Estados para la sección "Historial de reparaciones"
  const [vehiculoHistorialId, setVehiculoHistorialId] = useState('')
  const [busquedaHistorial, setBusquedaHistorial] = useState('')
  const [filtroEstadoHistorial, setFiltroEstadoHistorial] = useState('Todos')

  const [formulario, setFormulario] = useState({
    patente: '', marca: '', modelo: '', anio: '', id_cliente: clienteInicialId ?? ''
  })

  const [errorFormulario, setErrorFormulario] = useState('')
  const [editandoId, setEditandoId] = useState(null)
  const [datosEditados, setDatosEditados] = useState({
    patente: '', marca: '', modelo: '', anio: '', id_cliente: ''
  })

  const [busquedaPatente, setBusquedaPatente] = useState('')
  const [paginaActual, setPaginaActual] = useState(1)
  const vehiculosPorPagina = 20

  const cargarDatos = async () => {
    try {
      const [resVehiculos, resClientes, resOrdenes] = await Promise.all([
        fetch('/api/vehiculos'),
        fetch('/api/clientes'),
        fetch('/api/ordenes')
      ])

      const dataVehiculos = resVehiculos.ok ? await resVehiculos.json() : []
      const dataClientes = resClientes.ok ? await resClientes.json() : []
      const dataOrdenes = resOrdenes.ok ? await resOrdenes.json() : []

      setVehiculos(Array.isArray(dataVehiculos) ? dataVehiculos : [])
      setClientes(Array.isArray(dataClientes) ? dataClientes : [])
      setOrdenes(Array.isArray(dataOrdenes) ? dataOrdenes : [])
    } catch (error) {
      console.error('Error conectando al backend:', error)
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    cargarDatos()
  }, [])

  // Si llegamos desde Clientes con un cliente recién guardado, ya quedó preseleccionado
  // en el formulario; se avisa a App para que no lo reutilice en otras visitas.
  useEffect(() => {
    if (clienteInicialId) onClienteInicialUsado?.()
  }, [])

  const manejarCambio = (e) => {
    const { name, value } = e.target
    if (name === 'patente') setErrorFormulario('')
    setFormulario({ ...formulario, [name]: name === 'patente' ? formatearPatente(value) : value })
  }

  const manejarCambioEdicion = (e) => {
    const { name, value } = e.target
    setDatosEditados({ ...datosEditados, [name]: name === 'patente' ? formatearPatente(value) : value })
  }

  const manejarBusqueda = (e) => {
    setBusquedaPatente(e.target.value)
    setPaginaActual(1)
  }

  const guardarVehiculo = async (e) => {
    e.preventDefault()
    if (!formulario.id_cliente) {
      alert('Por favor, selecciona un cliente de la lista.')
      return
    }
    if (!patenteValida(formulario.patente)) {
      setErrorFormulario(MENSAJE_PATENTE)
      return
    }

    try {
      const respuesta = await fetch('/api/vehiculos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formulario)
      })
      if (respuesta.ok) {
        setErrorFormulario('')
        setFormulario({ patente: '', marca: '', modelo: '', anio: '', id_cliente: '' })
        cargarDatos()
      } else {
        const data = await respuesta.json().catch(() => ({}))
        setErrorFormulario(data.error || 'No se pudo guardar el vehículo')
      }
    } catch (error) {
      console.error('Error en POST:', error)
    }
  }

  const iniciarEdicion = (vehiculo) => {
    setEditandoId(vehiculo.id_vehiculo)
    setDatosEditados({
      patente: mostrarPatente(vehiculo.patente),
      marca: vehiculo.marca,
      modelo: vehiculo.modelo,
      anio: vehiculo.anio,
      id_cliente: vehiculo.id_cliente
    })
  }

  const cancelarEdicion = () => {
    setEditandoId(null)
  }

  const guardarEdicion = async (id) => {
    if (!datosEditados.id_cliente) {
      alert('Por favor, selecciona un cliente de la lista.')
      return
    }
    if (!patenteValida(datosEditados.patente)) {
      alert(MENSAJE_PATENTE)
      return
    }

    try {
      const respuesta = await fetch(`/api/vehiculos/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datosEditados)
      })
      if (respuesta.ok) {
        setEditandoId(null)
        cargarDatos()
      } else {
        const data = await respuesta.json().catch(() => ({}))
        alert(data.error || 'No se pudo actualizar el vehículo')
      }
    } catch (error) {
      console.error('Error al actualizar:', error)
    }
  }

  const consultaPatente = limpiarPatente(busquedaPatente)
  const vehiculosFiltrados = vehiculos.filter(vehiculo =>
    !consultaPatente || limpiarPatente(vehiculo.patente).includes(consultaPatente)
  )
  const totalPaginas = Math.ceil(vehiculosFiltrados.length / vehiculosPorPagina)
  const indiceUltimo = paginaActual * vehiculosPorPagina
  const indicePrimer = indiceUltimo - vehiculosPorPagina
  const vehiculosPaginados = vehiculosFiltrados.slice(indicePrimer, indiceUltimo)

  const cambiarPagina = (numeroPagina) => setPaginaActual(numeroPagina)

  const duenoDetalle = vehiculoDetalle
    ? clientes.find(c => String(c.id_cliente) === String(vehiculoDetalle.id_cliente))
    : null

  const ordenesDelVehiculo = vehiculoDetalle
    ? ordenes.filter(o =>
        String(o.id_vehiculo) === String(vehiculoDetalle.id_vehiculo) ||
        mismaPatente(o.patente, vehiculoDetalle.patente)
      )
    : []

  const formatearDinero = (monto) =>
    new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(Number(monto) || 0)

  const formatearFecha = (fecha) => {
    if (!fecha) return 'Sin fecha'
    const d = new Date(fecha)
    return Number.isNaN(d.getTime()) ? String(fecha) : d.toLocaleDateString('es-CL')
  }

  const obtenerColorEstado = (estado) => {
    switch (estado) {
      case 'Pendiente': return { bg: '#fee2e2', text: '#b91c1c' }
      case 'En Proceso': return { bg: '#fef3c7', text: '#b45309' }
      case 'Terminado': return { bg: '#d1fae5', text: '#047857' }
      default: return { bg: '#f1f5f9', text: '#475569' }
    }
  }

  const inputStyle = {
    width: '100%', padding: '10px 12px', borderRadius: '6px',
    border: '1px solid var(--border-color)', marginTop: '6px', fontSize: '14px',
    fontFamily: 'inherit', color: 'var(--text-main)', backgroundColor: 'transparent',
    boxSizing: 'border-box'
  }

  const editInputStyle = {
    ...inputStyle, padding: '4px 8px', marginTop: '0', border: '1px solid #2563eb'
  }

  // --- VISTA: HISTORIAL DE REPARACIONES ---
  if (seccionActiva === 'historial') {
    const vehiculoSeleccionado = vehiculos.find(
      v => String(v.id_vehiculo) === String(vehiculoHistorialId)
    )

    const duenoHistorial = vehiculoSeleccionado
      ? clientes.find(c => String(c.id_cliente) === String(vehiculoSeleccionado.id_cliente))
      : null

    const ordenesBase = vehiculoSeleccionado
      ? ordenes.filter(o =>
          String(o.id_vehiculo) === String(vehiculoSeleccionado.id_vehiculo) ||
          mismaPatente(o.patente, vehiculoSeleccionado.patente)
        )
      : ordenes

    const ordenesFiltradasHistorial = ordenesBase.filter(ot => {
      const coincideEstado =
        filtroEstadoHistorial === 'Todos' || ot.estado === filtroEstadoHistorial

      const textoBusqueda = busquedaHistorial.toLowerCase().trim()
      const coincideTexto =
        !textoBusqueda ||
        (ot.patente || '').toLowerCase().includes(textoBusqueda) ||
        (limpiarPatente(textoBusqueda) !== '' && limpiarPatente(ot.patente).includes(limpiarPatente(textoBusqueda))) ||
        (ot.nombre_cliente || '').toLowerCase().includes(textoBusqueda) ||
        (ot.descripcion_falla || '').toLowerCase().includes(textoBusqueda) ||
        (ot.nombre_mecanico || '').toLowerCase().includes(textoBusqueda) ||
        String(ot.id_orden || '').includes(textoBusqueda)

      return coincideEstado && coincideTexto
    })

    const totalInvertido = ordenesFiltradasHistorial.reduce(
      (acc, ot) => acc + (Number(ot.total_estimado) || 0),
      0
    )

    return (
      <>
        <p style={{ color: 'var(--text-muted)', margin: '0 0 32px 0' }}>
          Consulta de intervenciones, fallas y costos por vehículo
        </p>

        {/* Filtros de búsqueda */}
        <div style={{ backgroundColor: 'var(--bg-card)', padding: '24px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', border: '1px solid var(--border-color)', marginBottom: '24px' }}>
          <h3 style={{ margin: '0 0 20px 0', fontSize: '18px', color: 'var(--text-main)' }}>
            Filtrar Historial de Reparaciones
          </h3>

          <div className="grid-3">
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label style={{ fontSize: '14px', fontWeight: '500', color: 'var(--text-main)' }}>
                  Vehículo (Patente)
                </label>
                {vehiculoHistorialId && (
                  <button
                    type="button"
                    onClick={() => setVehiculoHistorialId('')}
                    style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: '12px', fontWeight: '600', cursor: 'pointer', padding: 0 }}
                  >
                    Todos ({vehiculos.length})
                  </button>
                )}
              </div>
              <VehiculoSelect
                name="vehiculo_historial"
                vehiculos={vehiculos}
                value={vehiculoHistorialId}
                onChange={(e) => setVehiculoHistorialId(e.target.value)}
                style={inputStyle}
                placeholder={`Escribir patente o buscar (${vehiculos.length} vehículos)...`}
                formato={(v) => `${mostrarPatente(v.patente)} — ${v.marca} ${v.modelo} (${v.nombre_cliente || 'Sin dueño'})`}
              />
            </div>

            <div>
              <label style={{ fontSize: '14px', fontWeight: '500', color: 'var(--text-main)' }}>
                Estado de Orden
              </label>
              <select
                value={filtroEstadoHistorial}
                onChange={(e) => setFiltroEstadoHistorial(e.target.value)}
                style={inputStyle}
              >
                <option value="Todos">Todos los estados</option>
                <option value="Pendiente">Pendiente</option>
                <option value="En Proceso">En Proceso</option>
                <option value="Terminado">Terminado</option>
              </select>
            </div>

            <div>
              <label style={{ fontSize: '14px', fontWeight: '500', color: 'var(--text-main)' }}>
                Buscar falla, mecánico o N° OT
              </label>
              <input
                type="text"
                value={busquedaHistorial}
                onChange={(e) => setBusquedaHistorial(e.target.value)}
                placeholder="Ej: frenos, #12, Juan..."
                style={inputStyle}
              />
            </div>
          </div>
        </div>

        {/* Ficha del vehículo cuando hay uno seleccionado */}
        {vehiculoSeleccionado && (
          <div style={{ backgroundColor: 'var(--bg-card)', padding: '20px 24px', borderRadius: '12px', border: '1px solid var(--border-color)', marginBottom: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
              <div>
                <span style={{ fontSize: '20px', fontWeight: '700', color: '#2563eb' }}>
                  {mostrarPatente(vehiculoSeleccionado.patente)}
                </span>
                <span style={{ marginLeft: '10px', fontSize: '15px', fontWeight: '600', color: 'var(--text-main)' }}>
                  {vehiculoSeleccionado.marca} {vehiculoSeleccionado.modelo} · Año {vehiculoSeleccionado.anio}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setVehiculoHistorialId('')}
                style={{ backgroundColor: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-muted)', padding: '6px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
              >
                Ver todos los vehículos
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', fontSize: '14px' }}>
              <div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '600', textTransform: 'uppercase' }}>Propietario</div>
                <div style={{ color: 'var(--text-main)', marginTop: '2px' }}>{duenoHistorial?.nombre || vehiculoSeleccionado.nombre_cliente || 'No asignado'}</div>
              </div>
              <div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '600', textTransform: 'uppercase' }}>RUT</div>
                <div style={{ color: 'var(--text-main)', marginTop: '2px' }}>{duenoHistorial?.rut || 'No registrado'}</div>
              </div>
              <div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '600', textTransform: 'uppercase' }}>Teléfono</div>
                <div style={{ color: 'var(--text-main)', marginTop: '2px' }}>{duenoHistorial?.telefono || 'No registrado'}</div>
              </div>
              <div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '600', textTransform: 'uppercase' }}>Total acumulado</div>
                <div style={{ color: '#2563eb', fontWeight: '700', marginTop: '2px' }}>{formatearDinero(totalInvertido)}</div>
              </div>
            </div>
          </div>
        )}

        {/* Tabla de reparaciones */}
        <div style={{ backgroundColor: 'var(--bg-card)', padding: '24px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', border: '1px solid var(--border-color)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
            <h3 style={{ margin: 0, fontSize: '18px', color: 'var(--text-main)' }}>
              {vehiculoSeleccionado
                ? `Reparaciones de ${mostrarPatente(vehiculoSeleccionado.patente)}`
                : 'Historial General de Reparaciones'}
            </h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '13px' }}>
              <span style={{ backgroundColor: '#eff6ff', color: '#1d4ed8', padding: '4px 10px', borderRadius: '999px', fontWeight: '600' }}>
                {ordenesFiltradasHistorial.length} {ordenesFiltradasHistorial.length === 1 ? 'registro' : 'registros'}
              </span>
              {!vehiculoSeleccionado && (
                <span style={{ color: 'var(--text-muted)', fontWeight: '600' }}>
                  Total: <strong style={{ color: 'var(--text-main)' }}>{formatearDinero(totalInvertido)}</strong>
                </span>
              )}
            </div>
          </div>

          {cargando ? (
            <p style={{ color: 'var(--text-muted)' }}>Cargando historial de reparaciones...</p>
          ) : ordenesFiltradasHistorial.length > 0 ? (
            <div className="table-responsive">
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '14px' }}>
                    <th style={{ padding: '0 8px 14px 8px', fontWeight: '600' }}>OT</th>
                    <th style={{ padding: '0 8px 14px 8px', fontWeight: '600' }}>Fecha</th>
                    <th style={{ padding: '0 8px 14px 8px', fontWeight: '600' }}>Patente / Cliente</th>
                    <th style={{ padding: '0 8px 14px 8px', fontWeight: '600' }}>Detalle de reparación</th>
                    <th style={{ padding: '0 8px 14px 8px', fontWeight: '600' }}>Mecánico</th>
                    <th style={{ padding: '0 8px 14px 8px', fontWeight: '600' }}>Estado</th>
                    <th style={{ padding: '0 8px 14px 8px', fontWeight: '600' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {ordenesFiltradasHistorial.map((ot) => {
                    const colores = obtenerColorEstado(ot.estado)
                    return (
                      <tr key={ot.id_orden} style={{ borderBottom: '1px solid var(--border-color)', fontSize: '14px' }}>
                        <td style={{ padding: '14px 8px', fontWeight: '700', color: '#2563eb' }}>
                          #{ot.id_orden}
                        </td>
                        <td style={{ padding: '14px 8px', whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>
                          {formatearFecha(ot.fecha_ingreso || ot.fecha)}
                        </td>
                        <td style={{ padding: '14px 8px' }}>
                          <div style={{ fontWeight: '600', color: 'var(--text-main)' }}>{mostrarPatente(ot.patente)}</div>
                          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{ot.nombre_cliente}</div>
                        </td>
                        <td style={{ padding: '14px 8px', color: 'var(--text-main)' }}>
                          {ot.descripcion_falla}
                        </td>
                        <td style={{ padding: '14px 8px', color: 'var(--text-muted)' }}>
                          {ot.nombre_mecanico || 'Sin asignar'}
                        </td>
                        <td style={{ padding: '14px 8px' }}>
                          <span style={{ backgroundColor: colores.bg, color: colores.text, padding: '4px 10px', borderRadius: '20px', fontSize: '12px', fontWeight: '600', whiteSpace: 'nowrap' }}>
                            {ot.estado}
                          </span>
                        </td>
                        <td style={{ padding: '14px 8px', fontWeight: '600', whiteSpace: 'nowrap', color: 'var(--text-main)' }}>
                          {formatearDinero(ot.total_estimado)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-muted)', padding: '20px', borderRadius: '8px', border: '1px dashed var(--border-color)', textAlign: 'center' }}>
              No se encontraron reparaciones con los filtros seleccionados.
            </p>
          )}
        </div>
      </>
    )
  }

  // --- VISTA POR DEFECTO: REGISTRO DE VEHÍCULOS ---
  return (
    <>
      <p style={{ color: 'var(--text-muted)', margin: '0 0 32px 0' }}>Gestión de parque automotriz y asignación de dueños</p>

      {/* Formulario Fijo */}
      <div style={{ backgroundColor: 'var(--bg-card)', padding: '24px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', border: '1px solid var(--border-color)', marginBottom: '32px' }}>
        <h3 style={{ margin: '0 0 24px 0', fontSize: '18px', color: 'var(--text-main)' }}>Registrar Nuevo Vehículo</h3>
        <form onSubmit={guardarVehiculo}>
          <div className="grid-3" style={{ marginBottom: '24px' }}>
            <div>
              <label style={{ fontSize: '14px', fontWeight: '500' }}>Patente</label>
              <input
                type="text"
                name="patente"
                value={formulario.patente}
                onChange={manejarCambio}
                required
                maxLength={8}
                autoComplete="off"
                spellCheck={false}
                placeholder="Ej: BC-DF-12"
                style={{ ...inputStyle, textTransform: 'uppercase', letterSpacing: '0.06em', borderColor: errorFormulario ? '#dc2626' : inputStyle.borderColor }}
              />
              {errorFormulario && (
                <p style={{ margin: '6px 0 0 0', fontSize: '12px', color: '#dc2626' }}>{errorFormulario}</p>
              )}
            </div>
            <div><label style={{ fontSize: '14px', fontWeight: '500' }}>Marca</label><input type="text" name="marca" value={formulario.marca} onChange={manejarCambio} required placeholder="Ej: Toyota" style={inputStyle} /></div>
            <div><label style={{ fontSize: '14px', fontWeight: '500' }}>Modelo</label><input type="text" name="modelo" value={formulario.modelo} onChange={manejarCambio} required placeholder="Ej: Yaris" style={inputStyle} /></div>
            <div><label style={{ fontSize: '14px', fontWeight: '500' }}>Año</label><input type="number" name="anio" value={formulario.anio} onChange={manejarCambio} required placeholder="Ej: 2020" style={inputStyle} /></div>

            <div className="span-2">
              <label style={{ fontSize: '14px', fontWeight: '500' }}>Dueño (Cliente)</label>
              <SelectorCliente
                clientes={clientes}
                value={formulario.id_cliente}
                onChange={(id) => setFormulario({ ...formulario, id_cliente: id })}
                placeholder="Seleccione cliente..."
              />
            </div>
          </div>
          <button type="submit" style={{ backgroundColor: '#2563eb', color: 'white', border: 'none', padding: '10px 24px', borderRadius: '6px', fontWeight: '500', cursor: 'pointer' }}>Guardar Vehículo</button>
        </form>
      </div>

      {/* Tabla Vehículos */}
      <div style={{ backgroundColor: 'var(--bg-card)', padding: '24px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', border: '1px solid var(--border-color)' }}>

        <div className="header-flex" style={{ marginBottom: '24px' }}>
          <h3 style={{ margin: 0, fontSize: '18px', color: 'var(--text-main)' }}>Registro de Vehículos</h3>
          <div className="search-box">
            <input type="text" placeholder="Buscar por patente..." value={busquedaPatente} onChange={manejarBusqueda} style={{ ...inputStyle, marginTop: 0, borderColor: '#38bdf8' }} />
          </div>
        </div>

        {cargando ? (
          <p style={{ color: 'var(--text-muted)' }}>Cargando vehículos...</p>
        ) : (
          <>
            <div className="table-responsive" style={{ overflow: 'visible' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', marginBottom: '24px' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '14px' }}>
                    <th style={{ padding: '0 8px 16px 8px', fontWeight: '600' }}>Patente</th>
                    <th style={{ padding: '0 8px 16px 8px', fontWeight: '600' }}>Marca</th>
                    <th style={{ padding: '0 8px 16px 8px', fontWeight: '600' }}>Modelo</th>
                    <th style={{ padding: '0 8px 16px 8px', fontWeight: '600' }}>Año</th>
                    <th style={{ padding: '0 8px 16px 8px', fontWeight: '600' }}>Dueño</th>
                    <th style={{ padding: '0 8px 16px 8px', fontWeight: '600', width: '190px' }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {vehiculosPaginados.length > 0 ? (
                    vehiculosPaginados.map((vehiculo) => (
                      <tr key={vehiculo.id_vehiculo} style={{ borderBottom: '1px solid var(--border-color)', fontSize: '14px' }}>
                        <td style={{ padding: '16px 8px', fontWeight: 'bold' }}>
                          {editandoId === vehiculo.id_vehiculo ? <input type="text" name="patente" value={datosEditados.patente} onChange={manejarCambioEdicion} maxLength={8} autoComplete="off" spellCheck={false} style={{ ...editInputStyle, textTransform: 'uppercase' }} /> : mostrarPatente(vehiculo.patente)}
                        </td>
                        <td style={{ padding: '16px 8px' }}>
                          {editandoId === vehiculo.id_vehiculo ? <input type="text" name="marca" value={datosEditados.marca} onChange={manejarCambioEdicion} style={editInputStyle} /> : vehiculo.marca}
                        </td>
                        <td style={{ padding: '16px 8px' }}>
                          {editandoId === vehiculo.id_vehiculo ? <input type="text" name="modelo" value={datosEditados.modelo} onChange={manejarCambioEdicion} style={editInputStyle} /> : vehiculo.modelo}
                        </td>
                        <td style={{ padding: '16px 8px' }}>
                          {editandoId === vehiculo.id_vehiculo ? <input type="number" name="anio" value={datosEditados.anio} onChange={manejarCambioEdicion} style={editInputStyle} /> : vehiculo.anio}
                        </td>
                        <td style={{ padding: '16px 8px', minWidth: '220px' }}>
                          {editandoId === vehiculo.id_vehiculo ? (
                            <SelectorCliente
                              clientes={clientes}
                              value={datosEditados.id_cliente}
                              onChange={(id) => setDatosEditados({ ...datosEditados, id_cliente: id })}
                              placeholder="Buscar cliente..."
                              compacto
                            />
                          ) : vehiculo.nombre_cliente}
                        </td>
                        <td style={{ padding: '16px 8px' }}>
                          {editandoId === vehiculo.id_vehiculo ? (
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <button onClick={() => guardarEdicion(vehiculo.id_vehiculo)} style={{ padding: '6px 10px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}>Guardar</button>
                              <button onClick={cancelarEdicion} style={{ padding: '6px 10px', backgroundColor: '#6b7280', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}>Cancelar</button>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <button
                                onClick={() => setVehiculoDetalle(vehiculo)}
                                style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', padding: '6px 10px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer', fontWeight: '600' }}
                              >
                                Detalles
                              </button>
                              <button
                                onClick={() => iniciarEdicion(vehiculo)}
                                style={{ backgroundColor: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-main)', padding: '6px 10px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer', fontWeight: '500' }}
                              >
                                Editar
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr><td colSpan="6" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>No se encontraron vehículos.</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            {totalPaginas > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {Array.from({ length: totalPaginas }, (_, i) => i + 1).map(num => (
                  <button key={num} onClick={() => cambiarPagina(num)} style={{ padding: '6px 12px', borderRadius: '6px', border: num === paginaActual ? 'none' : '1px solid var(--border-color)', backgroundColor: num === paginaActual ? '#2563eb' : 'transparent', color: num === paginaActual ? 'white' : 'var(--text-main)', cursor: 'pointer', fontWeight: '500' }}>
                    {num}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal de Detalles del Vehículo */}
      {vehiculoDetalle && (
        <div
          onClick={() => setVehiculoDetalle(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 1000
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: 'var(--bg-card)',
              borderRadius: '14px',
              border: '1px solid var(--border-color)',
              width: '100%',
              maxWidth: '620px',
              maxHeight: '85vh',
              overflowY: 'auto',
              padding: '24px',
              boxShadow: '0 20px 40px rgba(15, 23, 42, 0.25)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px', borderBottom: '1px solid var(--border-color)', paddingBottom: '14px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '20px', color: '#2563eb' }}>{mostrarPatente(vehiculoDetalle.patente)}</h3>
                <p style={{ margin: '4px 0 0 0', fontSize: '14px', color: 'var(--text-main)', fontWeight: '500' }}>
                  {vehiculoDetalle.marca} {vehiculoDetalle.modelo} · Año {vehiculoDetalle.anio}
                </p>
              </div>
              <button
                onClick={() => setVehiculoDetalle(null)}
                style={{ background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-muted)', borderRadius: '6px', padding: '4px 10px', cursor: 'pointer', fontSize: '13px', fontWeight: '600' }}
              >
                Cerrar
              </button>
            </div>

            {/* Datos del Dueño */}
            <div style={{ padding: '14px', borderRadius: '10px', border: '1px solid var(--border-color)', backgroundColor: 'rgba(148, 163, 184, 0.06)', marginBottom: '22px' }}>
              <div style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '8px' }}>
                Propietario
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px', fontSize: '14px' }}>
                <div><strong>Nombre:</strong> {duenoDetalle?.nombre || vehiculoDetalle.nombre_cliente || 'No asignado'}</div>
                <div><strong>RUT:</strong> {duenoDetalle?.rut || 'No registrado'}</div>
                <div><strong>Teléfono:</strong> {duenoDetalle?.telefono || 'No registrado'}</div>
                <div><strong>Email:</strong> {duenoDetalle?.email || 'No registrado'}</div>
              </div>
            </div>

            {/* Historial de Órdenes */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h4 style={{ margin: 0, fontSize: '15px', color: 'var(--text-main)' }}>Historial de Órdenes de Trabajo</h4>
                <span style={{ fontSize: '12px', fontWeight: '600', color: '#2563eb', backgroundColor: '#eff6ff', padding: '3px 10px', borderRadius: '999px' }}>
                  {ordenesDelVehiculo.length} {ordenesDelVehiculo.length === 1 ? 'orden' : 'órdenes'}
                </span>
              </div>

              {ordenesDelVehiculo.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {ordenesDelVehiculo.map((ot) => {
                    const colores = obtenerColorEstado(ot.estado)
                    return (
                      <div
                        key={ot.id_orden}
                        style={{
                          padding: '12px 14px',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontWeight: '700', color: '#2563eb', fontSize: '14px' }}>OT #{ot.id_orden}</span>
                          <span style={{ backgroundColor: colores.bg, color: colores.text, padding: '3px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: '600' }}>
                            {ot.estado}
                          </span>
                        </div>
                        <div style={{ fontSize: '13px', color: 'var(--text-main)' }}>{ot.descripcion_falla}</div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-muted)' }}>
                          <span>Mecánico: {ot.nombre_mecanico || 'Sin asignar'}</span>
                          <span style={{ fontWeight: '600', color: 'var(--text-main)' }}>{formatearDinero(ot.total_estimado)}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-muted)', padding: '14px', borderRadius: '8px', border: '1px dashed var(--border-color)', textAlign: 'center' }}>
                  Este vehículo aún no registra órdenes de trabajo.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}