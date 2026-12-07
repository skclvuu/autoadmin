import { useState, useEffect } from 'react'

// Lista de respaldo; la lista oficial viene del servidor (GET /api/inventario/categorias)
const CATEGORIAS_RESPALDO = [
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
]

export default function Inventario({ seccionActiva = 'gestion' }) {
  const [repuestos, setRepuestos] = useState([])
  const [movimientos, setMovimientos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [cargandoMovimientos, setCargandoMovimientos] = useState(false)

  // Acordeón "Ingresar Nuevo Repuesto" colapsado por defecto
  const [mostrarFormulario, setMostrarFormulario] = useState(false)

  const [formulario, setFormulario] = useState({
    sku: '',
    nombre: '',
    ubicacion: '',
    categoria: '',
    stock: '',
    min: '',
    precio: ''
  })

  const [editandoSku, setEditandoSku] = useState(null)
  const [datosEditados, setDatosEditados] = useState({
    sku: '',
    nombre: '',
    ubicacion: '',
    categoria: '',
    stock: '',
    min: '',
    precio: ''
  })

  const [categorias, setCategorias] = useState(CATEGORIAS_RESPALDO)
  const [filtroCategoria, setFiltroCategoria] = useState('Todas')

  const [busqueda, setBusqueda] = useState('')
  const [soloAgotados, setSoloAgotados] = useState(false)
  const [paginaActual, setPaginaActual] = useState(1)
  const repuestosPorPagina = 20

  // Filtros de Historial de movimientos
  const [filtrosMov, setFiltrosMov] = useState({
    tipo: 'Todos',
    sku: '',
    desde: '',
    hasta: ''
  })
  const [filtrosAplicados, setFiltrosAplicados] = useState({
    tipo: 'Todos',
    sku: '',
    desde: '',
    hasta: ''
  })
  const [paginaMov, setPaginaMov] = useState(1)
  const movimientosPorPagina = 15

  const cargarDatos = async () => {
    try {
      const res = await fetch('/api/inventario')
      if (res.ok) {
        const data = await res.json()
        setRepuestos(Array.isArray(data) ? data : [])
      }
      setCargando(false)
    } catch (error) {
      console.error('Error conectando al backend:', error)
      setCargando(false)
    }
  }

  const cargarMovimientos = async () => {
    setCargandoMovimientos(true)
    try {
      const res = await fetch('/api/inventario/movimientos')
      if (res.ok) {
        const data = await res.json()
        setMovimientos(Array.isArray(data) ? data : [])
      } else {
        setMovimientos([])
      }
    } catch {
      setMovimientos([])
    } finally {
      setCargandoMovimientos(false)
    }
  }

  useEffect(() => {
    cargarDatos()
  }, [])

  useEffect(() => {
    setPaginaActual(1)
    setPaginaMov(1)
    setEditandoSku(null)
    if (seccionActiva === 'movimientos') {
      cargarMovimientos()
    }
  }, [seccionActiva])

  useEffect(() => {
    const cargarCategorias = async () => {
      try {
        const res = await fetch('/api/inventario/categorias')
        if (!res.ok) return
        const data = await res.json()
        if (Array.isArray(data) && data.length > 0) setCategorias(data)
      } catch (error) {
        console.error('No se pudieron cargar las categorías:', error)
      }
    }
    cargarCategorias()
  }, [])

  const manejarCambio = (e) => {
    setFormulario({ ...formulario, [e.target.name]: e.target.value })
  }

  const manejarCambioEdicion = (e) => {
    setDatosEditados({ ...datosEditados, [e.target.name]: e.target.value })
  }

  const guardarRepuesto = async (e) => {
    e.preventDefault()
    try {
      const respuesta = await fetch('/api/inventario', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formulario)
      })
      const data = await respuesta.json().catch(() => ({}))
      if (respuesta.ok) {
        setFormulario({
          sku: '',
          nombre: '',
          ubicacion: '',
          categoria: '',
          stock: '',
          min: '',
          precio: ''
        })
        setMostrarFormulario(false)
        cargarDatos()
      } else {
        alert(data.error || 'No se pudo guardar el repuesto')
      }
    } catch (error) {
      console.error('Error en POST:', error)
      alert('Error de conexión al guardar repuesto')
    }
  }

  const iniciarEdicion = (repuesto) => {
    const skuActual = repuesto.sku || repuesto.codigo
    setEditandoSku(skuActual)
    setDatosEditados({
      sku: skuActual || '',
      nombre: repuesto.nombre || '',
      ubicacion: repuesto.ubicacion || repuesto.ubi || '',
      categoria: categorias.includes(repuesto.categoria) ? repuesto.categoria : 'Otros',
      stock: repuesto.stock ?? 0,
      min: repuesto.min ?? 0,
      precio: repuesto.precio ? String(Math.round(Number(repuesto.precio))) : '0'
    })
  }

  const guardarEdicion = async (skuOriginal) => {
    try {
      const respuesta = await fetch(`/api/inventario/${encodeURIComponent(skuOriginal)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: datosEditados.nombre,
          stock_actual: Number(datosEditados.stock),
          stock_minimo: Number(datosEditados.min),
          ubicacion: datosEditados.ubicacion,
          ubi: datosEditados.ubicacion,
          categoria: datosEditados.categoria
        })
      })
      const data = await respuesta.json().catch(() => ({}))
      if (respuesta.ok) {
        setEditandoSku(null)
        cargarDatos()
      } else {
        alert(data.error || 'No se pudo actualizar el repuesto')
      }
    } catch (error) {
      console.error('Error al actualizar:', error)
      alert('Error de conexión al actualizar')
    }
  }

  const ajustarStockRapido = async (repuesto, delta) => {
    const sku = repuesto.sku || repuesto.codigo
    const stockActual = Number(repuesto.stock) || 0
    const cambio = Number(delta)
    if (!sku || !Number.isFinite(cambio) || cambio === 0) return
    if (stockActual + cambio < 0) return

    try {
      const res = await fetch(`/api/inventario/${encodeURIComponent(sku)}/stock`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delta: cambio })
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        alert(data.error || 'No se pudo guardar el cambio de stock')
        return
      }

      if (data.item) {
        setRepuestos((prev) =>
          prev.map((item) => ((item.sku || item.codigo) === sku ? data.item : item))
        )
      } else {
        await cargarDatos()
      }
    } catch (error) {
      console.error('Error al ajustar stock:', error)
      alert('Error de conexión al guardar el stock')
    }
  }

  const formatearFecha = (fecha) => {
    if (!fecha) return '-'
    const d = new Date(fecha)
    return Number.isNaN(d.getTime()) ? String(fecha) : d.toLocaleDateString('es-CL')
  }

  const esCritico = (item) => Number(item.stock) <= Number(item.min)
  const esAgotado = (item) => Number(item.stock) === 0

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

  // --- VISTA: HISTORIAL DE MOVIMIENTOS ---
  if (seccionActiva === 'movimientos') {
    const aplicarFiltrosMov = (e) => {
      e.preventDefault()
      setFiltrosAplicados({ ...filtrosMov })
      setPaginaMov(1)
    }

    const limpiarFiltrosMov = () => {
      const vacios = { tipo: 'Todos', sku: '', desde: '', hasta: '' }
      setFiltrosMov(vacios)
      setFiltrosAplicados(vacios)
      setPaginaMov(1)
    }

    const movimientosFiltrados = movimientos.filter((m) => {
      const tipoMatch =
        filtrosAplicados.tipo === 'Todos' ||
        String(m.tipo || '').toLowerCase() === filtrosAplicados.tipo.toLowerCase()

      const skuBuscado = filtrosAplicados.sku.trim().toLowerCase()
      const skuMatch =
        !skuBuscado ||
        String(m.sku || m.codigo || m.id_repuesto || '').toLowerCase().includes(skuBuscado) ||
        String(m.repuesto || m.nombre_repuesto || m.nombre || '').toLowerCase().includes(skuBuscado)

      const fechaMov = m.fecha ? new Date(m.fecha) : null
      const desdeDate = filtrosAplicados.desde ? new Date(`${filtrosAplicados.desde}T00:00:00`) : null
      const hastaDate = filtrosAplicados.hasta ? new Date(`${filtrosAplicados.hasta}T23:59:59`) : null

      const desdeMatch = !desdeDate || (fechaMov && !Number.isNaN(fechaMov.getTime()) && fechaMov >= desdeDate)
      const hastaMatch = !hastaDate || (fechaMov && !Number.isNaN(fechaMov.getTime()) && fechaMov <= hastaDate)

      return tipoMatch && skuMatch && desdeMatch && hastaMatch
    })

    const totalPaginasMov = Math.max(1, Math.ceil(movimientosFiltrados.length / movimientosPorPagina))
    const paginaSeguraMov = Math.min(paginaMov, totalPaginasMov)
    const movimientosPaginados = movimientosFiltrados.slice(
      (paginaSeguraMov - 1) * movimientosPorPagina,
      paginaSeguraMov * movimientosPorPagina
    )

    return (
      <>
        <p style={{ color: 'var(--text-muted)', margin: '0 0 28px 0' }}>
          Control de existencias y alertas de reposición
        </p>

        <div
          style={{
            backgroundColor: 'var(--bg-card)',
            padding: '24px',
            borderRadius: '12px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
            border: '1px solid var(--border-color)'
          }}
        >
          <h3 style={{ margin: '0 0 20px 0', fontSize: '18px', color: 'var(--text-main)' }}>
            Historial de movimientos
          </h3>

          <form onSubmit={aplicarFiltrosMov} style={{ marginBottom: '24px' }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                gap: '16px',
                marginBottom: '16px'
              }}
            >
              <div>
                <label style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-main)' }}>Tipo</label>
                <select
                  value={filtrosMov.tipo}
                  onChange={(e) => setFiltrosMov({ ...filtrosMov, tipo: e.target.value })}
                  style={inputStyle}
                >
                  <option value="Todos">Todos</option>
                  <option value="Entrada">Entrada</option>
                  <option value="Salida">Salida</option>
                  <option value="Ajuste">Ajuste</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-main)' }}>SKU</label>
                <input
                  type="text"
                  value={filtrosMov.sku}
                  onChange={(e) => setFiltrosMov({ ...filtrosMov, sku: e.target.value })}
                  placeholder="Buscar código"
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-main)' }}>Desde</label>
                <input
                  type="date"
                  value={filtrosMov.desde}
                  onChange={(e) => setFiltrosMov({ ...filtrosMov, desde: e.target.value })}
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-main)' }}>Hasta</label>
                <input
                  type="date"
                  value={filtrosMov.hasta}
                  onChange={(e) => setFiltrosMov({ ...filtrosMov, hasta: e.target.value })}
                  style={inputStyle}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="submit"
                style={{
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  border: 'none',
                  padding: '9px 18px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                Aplicar filtros
              </button>
              <button
                type="button"
                onClick={limpiarFiltrosMov}
                style={{
                  backgroundColor: 'transparent',
                  color: 'var(--text-main)',
                  border: '1px solid var(--border-color)',
                  padding: '9px 18px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                Limpiar filtros
              </button>
            </div>
          </form>

          <div className="table-responsive">
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '13px' }}>
                  <th style={{ padding: '12px 8px', fontWeight: '600' }}>Fecha</th>
                  <th style={{ padding: '12px 8px', fontWeight: '600' }}>Repuesto</th>
                  <th style={{ padding: '12px 8px', fontWeight: '600' }}>Tipo</th>
                  <th style={{ padding: '12px 8px', fontWeight: '600' }}>Cantidad</th>
                  <th style={{ padding: '12px 8px', fontWeight: '600' }}>Anterior</th>
                  <th style={{ padding: '12px 8px', fontWeight: '600' }}>Nuevo</th>
                  <th style={{ padding: '12px 8px', fontWeight: '600' }}>Motivo</th>
                  <th style={{ padding: '12px 8px', fontWeight: '600' }}>Responsable</th>
                </tr>
              </thead>
              <tbody>
                {cargandoMovimientos ? (
                  <tr>
                    <td colSpan="8" style={{ padding: '32px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '14px' }}>
                      Cargando movimientos...
                    </td>
                  </tr>
                ) : movimientosPaginados.length > 0 ? (
                  movimientosPaginados.map((mov, idx) => (
                    <tr key={mov.id_movimiento || idx} style={{ borderBottom: '1px solid var(--border-color)', fontSize: '14px' }}>
                      <td style={{ padding: '12px 8px', whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>
                        {formatearFecha(mov.fecha)}
                      </td>
                      <td style={{ padding: '12px 8px', fontWeight: '500' }}>
                        {mov.repuesto || mov.nombre_repuesto || mov.nombre || '-'}
                      </td>
                      <td style={{ padding: '12px 8px' }}>{mov.tipo || '-'}</td>
                      <td style={{ padding: '12px 8px', fontWeight: '600' }}>{mov.cantidad ?? '-'}</td>
                      <td style={{ padding: '12px 8px', color: 'var(--text-muted)' }}>{mov.anterior ?? '-'}</td>
                      <td style={{ padding: '12px 8px', fontWeight: '600' }}>{mov.nuevo ?? '-'}</td>
                      <td style={{ padding: '12px 8px', color: 'var(--text-muted)' }}>{mov.motivo || '-'}</td>
                      <td style={{ padding: '12px 8px', color: 'var(--text-muted)' }}>{mov.responsable || '-'}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="8" style={{ padding: '44px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '14px' }}>
                      No hay movimientos para los filtros seleccionados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
              marginTop: '20px',
              paddingTop: '14px',
              borderTop: '1px solid var(--border-color)',
              fontSize: '13px',
              color: 'var(--text-muted)'
            }}
          >
            <div>
              {movimientosFiltrados.length} {movimientosFiltrados.length === 1 ? 'movimiento' : 'movimientos'} · Página {paginaSeguraMov} de {totalPaginasMov}
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                disabled={paginaSeguraMov <= 1}
                onClick={() => setPaginaMov((p) => Math.max(1, p - 1))}
                style={{
                  padding: '6px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'transparent',
                  color: paginaSeguraMov <= 1 ? 'var(--text-muted)' : 'var(--text-main)',
                  cursor: paginaSeguraMov <= 1 ? 'not-allowed' : 'pointer',
                  opacity: paginaSeguraMov <= 1 ? 0.5 : 1
                }}
              >
                &lt; Anterior
              </button>
              <button
                type="button"
                disabled={paginaSeguraMov >= totalPaginasMov}
                onClick={() => setPaginaMov((p) => Math.min(totalPaginasMov, p + 1))}
                style={{
                  padding: '6px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'transparent',
                  color: paginaSeguraMov >= totalPaginasMov ? 'var(--text-muted)' : 'var(--text-main)',
                  cursor: paginaSeguraMov >= totalPaginasMov ? 'not-allowed' : 'pointer',
                  opacity: paginaSeguraMov >= totalPaginasMov ? 0.5 : 1
                }}
              >
                Siguiente &gt;
              </button>
            </div>
          </div>
        </div>
      </>
    )
  }

  // --- VISTA: ALERTAS DE STOCK ---
  if (seccionActiva === 'alertas') {
    const criticosTodos = repuestos.filter((item) => esCritico(item))
    const agotadosTodos = criticosTodos.filter((item) => esAgotado(item))

    const baseAlertas = soloAgotados ? agotadosTodos : criticosTodos
    const q = busqueda.trim().toLowerCase()

    const alertasFiltradas = baseAlertas.filter((item) => {
      if (!q) return true
      return (
        String(item.nombre || '').toLowerCase().includes(q) ||
        String(item.sku || item.codigo || '').toLowerCase().includes(q) ||
        String(item.ubicacion || '').toLowerCase().includes(q) ||
        String(item.categoria || '').toLowerCase().includes(q)
      )
    })

    const unidadesFaltantes = criticosTodos.reduce((acc, item) => {
      const objetivo = Number(item.min) + 1
      const faltan = Math.max(0, objetivo - Number(item.stock))
      return acc + faltan
    }, 0)

    return (
      <>
        <p style={{ color: 'var(--text-muted)', margin: '0 0 28px 0' }}>
          Control de existencias y alertas de reposición
        </p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '16px',
            marginBottom: '24px'
          }}
        >
          <div style={{ backgroundColor: 'var(--bg-card)', padding: '18px 20px', borderRadius: '12px', border: '1px solid var(--border-color)', borderLeft: '4px solid #dc2626' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: '600' }}>ALERTAS ACTIVAS</div>
            <div style={{ fontSize: '24px', fontWeight: '700', color: '#dc2626', marginTop: '4px' }}>
              {criticosTodos.length}
            </div>
          </div>

          <div style={{ backgroundColor: 'var(--bg-card)', padding: '18px 20px', borderRadius: '12px', border: '1px solid var(--border-color)', borderLeft: '4px solid #991b1b' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: '600' }}>SIN STOCK (0)</div>
            <div style={{ fontSize: '24px', fontWeight: '700', color: '#991b1b', marginTop: '4px' }}>
              {agotadosTodos.length}
            </div>
          </div>

          <div style={{ backgroundColor: 'var(--bg-card)', padding: '18px 20px', borderRadius: '12px', border: '1px solid var(--border-color)', borderLeft: '4px solid #2563eb' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: '600' }}>REPOSICIÓN SUGERIDA</div>
            <div style={{ fontSize: '24px', fontWeight: '700', color: 'var(--text-main)', marginTop: '4px' }}>
              +{unidadesFaltantes} <span style={{ fontSize: '13px', fontWeight: '500', color: 'var(--text-muted)' }}>uds.</span>
            </div>
          </div>
        </div>

        <div style={{ backgroundColor: 'var(--bg-card)', padding: '24px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', border: '1px solid var(--border-color)' }}>
          <div className="header-flex" style={{ marginBottom: '20px', gap: '12px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setSoloAgotados(false)}
                style={{
                  padding: '7px 14px',
                  borderRadius: '999px',
                  border: !soloAgotados ? '1px solid #dc2626' : '1px solid var(--border-color)',
                  backgroundColor: !soloAgotados ? '#dc2626' : 'transparent',
                  color: !soloAgotados ? '#ffffff' : 'var(--text-main)',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                Bajo mínimo ({criticosTodos.length})
              </button>
              <button
                type="button"
                onClick={() => setSoloAgotados(true)}
                style={{
                  padding: '7px 14px',
                  borderRadius: '999px',
                  border: soloAgotados ? '1px solid #991b1b' : '1px solid var(--border-color)',
                  backgroundColor: soloAgotados ? '#991b1b' : 'transparent',
                  color: soloAgotados ? '#ffffff' : 'var(--text-main)',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                Agotados ({agotadosTodos.length})
              </button>
            </div>

            <div className="search-box">
              <input
                type="text"
                placeholder="Buscar repuesto o SKU..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                style={{ ...inputStyle, marginTop: 0 }}
              />
            </div>
          </div>

          {cargando ? (
            <p style={{ color: 'var(--text-muted)' }}>Verificando alertas de stock...</p>
          ) : alertasFiltradas.length > 0 ? (
            <div className="table-responsive">
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '14px' }}>
                    <th style={{ padding: '12px 8px', fontWeight: '600' }}>SKU</th>
                    <th style={{ padding: '12px 8px', fontWeight: '600' }}>Repuesto</th>
                    <th style={{ padding: '12px 8px', fontWeight: '600' }}>Ubicación</th>
                    <th style={{ padding: '12px 8px', fontWeight: '600' }}>Stock</th>
                    <th style={{ padding: '12px 8px', fontWeight: '600' }}>Mínimo</th>
                    <th style={{ padding: '12px 8px', fontWeight: '600' }}>Estado</th>
                    <th style={{ padding: '12px 8px', fontWeight: '600' }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {alertasFiltradas.map((item, idx) => {
                    const agotado = esAgotado(item)
                    return (
                      <tr key={item.id_repuesto || item.sku || idx} style={{ borderBottom: '1px solid var(--border-color)', fontSize: '14px' }}>
                        <td style={{ padding: '14px 8px', color: 'var(--text-muted)' }}>{item.sku || item.codigo || '-'}</td>
                        <td style={{ padding: '14px 8px', fontWeight: '500' }}>{item.nombre}</td>
                        <td style={{ padding: '14px 8px', color: 'var(--text-muted)' }}>{item.ubicacion || item.ubi || '-'}</td>
                        <td style={{ padding: '14px 8px' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <button
                              type="button"
                              onClick={() => ajustarStockRapido(item, -1)}
                              style={{ width: '24px', height: '24px', borderRadius: '5px', border: 'none', backgroundColor: '#ef4444', color: '#fff', fontWeight: '700', cursor: 'pointer' }}
                            >
                              -
                            </button>
                            <span style={{ minWidth: '34px', textAlign: 'center', fontWeight: '700', padding: '3px 8px', border: '1px solid var(--border-color)', borderRadius: '5px' }}>
                              {item.stock}
                            </span>
                            <button
                              type="button"
                              onClick={() => ajustarStockRapido(item, 1)}
                              style={{ width: '24px', height: '24px', borderRadius: '5px', border: 'none', backgroundColor: '#2563eb', color: '#fff', fontWeight: '700', cursor: 'pointer' }}
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td style={{ padding: '14px 8px' }}>{item.min}</td>
                        <td style={{ padding: '14px 8px' }}>
                          <span
                            style={{
                              backgroundColor: agotado ? '#fee2e2' : '#fef3c7',
                              color: agotado ? '#991b1b' : '#b45309',
                              padding: '4px 10px',
                              borderRadius: '20px',
                              fontSize: '11px',
                              fontWeight: '700',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {agotado ? 'AGOTADO' : 'CRÍTICO'}
                          </span>
                        </td>
                        <td style={{ padding: '14px 8px' }}>
                          <button
                            type="button"
                            onClick={() => ajustarStockRapido(item, Math.max(1, Number(item.min) + 1 - Number(item.stock)))}
                            style={{ backgroundColor: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-main)', padding: '5px 12px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer', fontWeight: '500' }}
                          >
                            Reponer
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-muted)', padding: '20px', borderRadius: '8px', border: '1px dashed var(--border-color)', textAlign: 'center' }}>
              No hay repuestos en alerta de stock en este momento.
            </p>
          )}
        </div>
      </>
    )
  }

  // --- VISTA POR DEFECTO: GESTIÓN DE REPUESTOS ---
  const categoriaDe = (item) => item.categoria || item.cat || 'Otros'
  const conteoPorCategoria = repuestos.reduce((acc, item) => {
    const c = categoriaDe(item)
    acc[c] = (acc[c] || 0) + 1
    return acc
  }, {})
  const repuestosFiltrados = repuestos.filter((item) =>
    (filtroCategoria === 'Todas' || categoriaDe(item) === filtroCategoria) &&
    (
      String(item.nombre || '').toLowerCase().includes(busqueda.toLowerCase()) ||
      String(item.sku || item.codigo || '').toLowerCase().includes(busqueda.toLowerCase()) ||
      String(item.ubicacion || item.ubi || '').toLowerCase().includes(busqueda.toLowerCase()) ||
      String(item.categoria || '').toLowerCase().includes(busqueda.toLowerCase())
    )
  )
  const totalPaginas = Math.ceil(repuestosFiltrados.length / repuestosPorPagina)
  const repuestosPaginados = repuestosFiltrados.slice(
    (paginaActual - 1) * repuestosPorPagina,
    paginaActual * repuestosPorPagina
  )

  return (
    <>
      <p style={{ color: 'var(--text-muted)', margin: '0 0 24px 0', fontSize: '14px' }}>
        Control de existencias y alertas de reposición
      </p>

      {/* Acordeón colapsable: Ingresar Nuevo Repuesto */}
      <div
        style={{
          backgroundColor: 'var(--bg-card)',
          borderRadius: '12px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
          border: '1px solid var(--border-color)',
          marginBottom: '24px',
          overflow: 'hidden'
        }}
      >
        <button
          type="button"
          onClick={() => setMostrarFormulario((prev) => !prev)}
          style={{
            width: '100%',
            padding: '18px 24px',
            backgroundColor: 'transparent',
            border: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            cursor: 'pointer',
            color: 'var(--text-main)'
          }}
        >
          <span style={{ fontSize: '16px', fontWeight: '700' }}>Ingresar Nuevo Repuesto</span>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {mostrarFormulario ? '▼' : '▶'}
          </span>
        </button>

        {mostrarFormulario && (
          <div style={{ padding: '0 24px 24px 24px', borderTop: '1px solid var(--border-color)', paddingTop: '20px' }}>
            <form onSubmit={guardarRepuesto}>
              <div className="grid-3" style={{ marginBottom: '20px' }}>
                <div>
                  <label style={{ fontSize: '13px', fontWeight: '600' }}>SKU</label>
                  <input
                    type="text"
                    name="sku"
                    value={formulario.sku}
                    onChange={manejarCambio}
                    required
                    placeholder="Ej: REP-006"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '13px', fontWeight: '600' }}>Repuesto</label>
                  <input
                    type="text"
                    name="nombre"
                    value={formulario.nombre}
                    onChange={manejarCambio}
                    required
                    placeholder="Ej: Filtro de Aceite"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '13px', fontWeight: '600' }}>Ubicación</label>
                  <input
                    type="text"
                    name="ubicacion"
                    value={formulario.ubicacion}
                    onChange={manejarCambio}
                    placeholder="Ej: Pasillo 2 - Estante A1"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '13px', fontWeight: '600' }}>Categoría</label>
                  <select
                    name="categoria"
                    value={formulario.categoria}
                    onChange={manejarCambio}
                    required
                    style={inputStyle}
                  >
                    <option value="">Seleccione una categoría...</option>
                    {categorias.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '13px', fontWeight: '600' }}>Stock Actual</label>
                  <input
                    type="number"
                    name="stock"
                    value={formulario.stock}
                    onChange={manejarCambio}
                    required
                    placeholder="Ej: 15"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '13px', fontWeight: '600' }}>Stock Mínimo</label>
                  <input
                    type="number"
                    name="min"
                    value={formulario.min}
                    onChange={manejarCambio}
                    required
                    placeholder="Ej: 5"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '13px', fontWeight: '600' }}>Precio Unitario</label>
                  <input
                    type="number"
                    name="precio"
                    value={formulario.precio}
                    onChange={manejarCambio}
                    placeholder="Ej: 12000"
                    style={inputStyle}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="submit"
                  style={{ backgroundColor: '#2563eb', color: 'white', border: 'none', padding: '10px 22px', borderRadius: '6px', fontWeight: '600', cursor: 'pointer' }}
                >
                  Guardar Repuesto
                </button>
                <button
                  type="button"
                  onClick={() => setMostrarFormulario(false)}
                  style={{ backgroundColor: 'transparent', color: 'var(--text-muted)', border: '1px solid var(--border-color)', padding: '10px 18px', borderRadius: '6px', fontWeight: '500', cursor: 'pointer' }}
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Tarjeta principal: Stock Actual en Bodega */}
      <div
        style={{
          backgroundColor: 'var(--bg-card)',
          padding: '24px',
          borderRadius: '12px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
          border: '1px solid var(--border-color)'
        }}
      >
        <div className="header-flex" style={{ marginBottom: '20px', gap: '12px', flexWrap: 'wrap' }}>
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '700', color: 'var(--text-main)' }}>
            Stock Actual en Bodega
          </h3>
          <div className="search-box">
            <input
              type="text"
              placeholder="Buscar por SKU, repuesto o ubicación..."
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value)
                setPaginaActual(1)
              }}
              style={{ ...inputStyle, marginTop: 0 }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '20px' }}>
          {['Todas', ...categorias].map((c) => {
            const activo = filtroCategoria === c
            const cantidad = c === 'Todas' ? repuestos.length : conteoPorCategoria[c] || 0
            return (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setFiltroCategoria(c)
                  setPaginaActual(1)
                }}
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
                {c} <span style={{ opacity: 0.75, marginLeft: '4px' }}>{cantidad}</span>
              </button>
            )
          })}
        </div>

        {cargando ? (
          <p style={{ color: 'var(--text-muted)' }}>Cargando inventario...</p>
        ) : (
          <>
            <div className="table-responsive">
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', marginBottom: '20px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '13px' }}>
                    <th style={{ padding: '12px 10px', fontWeight: '700' }}>SKU</th>
                    <th style={{ padding: '12px 10px', fontWeight: '700' }}>Repuesto</th>
                    <th style={{ padding: '12px 10px', fontWeight: '700' }}>Categoría</th>
                    <th style={{ padding: '12px 10px', fontWeight: '700' }}>Ubicación</th>
                    <th style={{ padding: '12px 10px', fontWeight: '700' }}>Stock</th>
                    <th style={{ padding: '12px 10px', fontWeight: '700' }}>Mínimo</th>
                    <th style={{ padding: '12px 10px', fontWeight: '700' }}>Estado</th>
                    <th style={{ padding: '12px 10px', fontWeight: '700', width: '130px' }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {repuestosPaginados.length > 0 ? (
                    repuestosPaginados.map((item, idx) => {
                      const bajoStock = esCritico(item)
                      const skuTexto = item.sku || item.codigo || '-'
                      const enEdicion = editandoSku === skuTexto
                      const ubicacionTexto = item.ubicacion || item.ubi || '-'

                      return (
                        <tr key={item.id_repuesto || skuTexto || idx} style={{ borderBottom: '1px solid var(--border-color)', fontSize: '14px' }}>
                          <td style={{ padding: '16px 10px', color: 'var(--text-muted)', fontWeight: '500', whiteSpace: 'nowrap' }}>
                            {skuTexto}
                          </td>

                          <td style={{ padding: '16px 10px', fontWeight: '500', color: 'var(--text-main)' }}>
                            {enEdicion ? (
                              <input
                                type="text"
                                name="nombre"
                                value={datosEditados.nombre}
                                onChange={manejarCambioEdicion}
                                style={editInputStyle}
                              />
                            ) : (
                              item.nombre
                            )}
                          </td>

                          <td style={{ padding: '16px 10px', color: 'var(--text-muted)' }}>
                            {enEdicion ? (
                              <select
                                name="categoria"
                                value={datosEditados.categoria}
                                onChange={manejarCambioEdicion}
                                style={editInputStyle}
                              >
                                {categorias.map((c) => (
                                  <option key={c} value={c}>{c}</option>
                                ))}
                              </select>
                            ) : (
                              categoriaDe(item)
                            )}
                          </td>

                          <td style={{ padding: '16px 10px', color: 'var(--text-muted)' }}>
                            {enEdicion ? (
                              <input
                                type="text"
                                name="ubicacion"
                                value={datosEditados.ubicacion}
                                onChange={manejarCambioEdicion}
                                style={editInputStyle}
                              />
                            ) : (
                              ubicacionTexto
                            )}
                          </td>

                          <td style={{ padding: '16px 10px', whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                              <button
                                type="button"
                                onClick={() => ajustarStockRapido(item, -1)}
                                title="Restar 1 unidad"
                                style={{
                                  width: '24px',
                                  height: '24px',
                                  borderRadius: '4px',
                                  border: 'none',
                                  backgroundColor: '#ef4444',
                                  color: '#ffffff',
                                  fontWeight: '700',
                                  fontSize: '14px',
                                  lineHeight: 1,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center'
                                }}
                              >
                                -
                              </button>

                              {enEdicion ? (
                                <input
                                  type="number"
                                  name="stock"
                                  value={datosEditados.stock}
                                  onChange={manejarCambioEdicion}
                                  style={{ ...editInputStyle, width: '58px', textAlign: 'center' }}
                                />
                              ) : (
                                <span
                                  style={{
                                    minWidth: '34px',
                                    padding: '3px 8px',
                                    borderRadius: '5px',
                                    border: '1px solid var(--border-color)',
                                    textAlign: 'center',
                                    fontWeight: '700',
                                    fontSize: '13px',
                                    color: 'var(--text-main)'
                                  }}
                                >
                                  {item.stock}
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={() => ajustarStockRapido(item, 1)}
                                title="Sumar 1 unidad"
                                style={{
                                  width: '24px',
                                  height: '24px',
                                  borderRadius: '4px',
                                  border: 'none',
                                  backgroundColor: '#2563eb',
                                  color: '#ffffff',
                                  fontWeight: '700',
                                  fontSize: '14px',
                                  lineHeight: 1,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center'
                                }}
                              >
                                +
                              </button>
                            </div>
                          </td>

                          <td style={{ padding: '16px 10px', color: 'var(--text-main)', fontWeight: '500' }}>
                            {enEdicion ? (
                              <input
                                type="number"
                                name="min"
                                value={datosEditados.min}
                                onChange={manejarCambioEdicion}
                                style={{ ...editInputStyle, width: '64px' }}
                              />
                            ) : (
                              item.min
                            )}
                          </td>

                          <td style={{ padding: '16px 10px' }}>
                            <span
                              style={{
                                backgroundColor: bajoStock ? '#fee2e2' : '#dcfce7',
                                color: bajoStock ? '#dc2626' : '#16a34a',
                                padding: '4px 10px',
                                borderRadius: '999px',
                                fontSize: '11px',
                                fontWeight: '700',
                                letterSpacing: '0.02em',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {bajoStock ? 'CRÍTICO' : 'OK'}
                            </span>
                          </td>

                          <td style={{ padding: '16px 10px' }}>
                            {enEdicion ? (
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <button
                                  type="button"
                                  onClick={() => guardarEdicion(skuTexto)}
                                  style={{ padding: '6px 10px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: '700' }}
                                >
                                  Guardar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditandoSku(null)}
                                  style={{ padding: '6px 10px', backgroundColor: '#6b7280', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: '700' }}
                                >
                                  Cancelar
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => iniciarEdicion(item)}
                                style={{
                                  backgroundColor: 'transparent',
                                  border: '1px solid var(--border-color)',
                                  color: 'var(--text-main)',
                                  padding: '6px 14px',
                                  borderRadius: '6px',
                                  fontSize: '12px',
                                  cursor: 'pointer',
                                  fontWeight: '500'
                                }}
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
                      <td colSpan="8" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                        No se encontraron repuestos.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {totalPaginas > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {Array.from({ length: totalPaginas }, (_, i) => i + 1).map((num) => (
                  <button
                    key={num}
                    type="button"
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
        )}
      </div>
    </>
  )
}