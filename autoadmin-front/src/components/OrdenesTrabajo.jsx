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

const ROLES_MECANICO = ['Principal', 'Apoyo', 'Diagnóstico', 'Eléctrico']

// --- Flujo de la OT ---------------------------------------------------------
// Ingresada -> En Proceso -> Terminado   (Pendiente: la OT queda en espera y se retoma)
// Debe coincidir con TRANSICIONES_OT de server.js (el servidor es quien valida).
// Las cotizaciones (presupuesto, aprobación, rechazo) se gestionan en su propio módulo.
const ESTADOS_OT = ['Ingresada', 'Pendiente', 'En Proceso', 'Terminado']

const TRANSICIONES_OT = {
  'Ingresada': ['Pendiente', 'En Proceso'],
  'Pendiente': ['En Proceso'],
  'En Proceso': ['Terminado', 'Pendiente'],
  'Terminado': ['En Proceso']
}

// Acciones rápidas de la tabla: el siguiente paso lógico de cada estado, en un clic.
const ACCIONES_RAPIDAS = {
  'Ingresada': [{ a: 'En Proceso', label: 'Iniciar reparación', tono: 'primario' }],
  'Pendiente': [{ a: 'En Proceso', label: 'Iniciar reparación', tono: 'primario' }],
  'En Proceso': [{ a: 'Terminado', label: 'Marcar terminada', tono: 'ok' }],
  'Terminado': []
}

const TONOS_ACCION = {
  primario: '#2563eb',
  ok: '#059669'
}

const PASOS_FLUJO = [
  { id: 'Ingresada', label: 'Ingreso' },
  { id: 'En Proceso', label: 'Reparación' },
  { id: 'Terminado', label: 'Entrega' }
]

const canonizarEstado = (estado) => {
  const v = String(estado || '').trim().toLowerCase()
  return ESTADOS_OT.find((e) => e.toLowerCase() === v) || null
}

// Estados que se pueden elegir desde el estado actual (el actual siempre se incluye)
const estadosDisponibles = (actual) => {
  const clave = canonizarEstado(actual)
  if (!clave) return actual ? [actual, ...ESTADOS_OT] : ESTADOS_OT
  return [clave, ...(TRANSICIONES_OT[clave] || [])]
}

const getIdMec = (m) => m?.id_mecanico ?? m?.id_usuario ?? m?.id

// El personal de recepción no hace reparaciones: no se puede asignar a una OT.
// El listado de /api/mecanicos trae también a recepción (columna "Acceso"/"Cargo"),
// así que se excluye por cualquiera de esos campos.
const CAMPOS_ROL_PERSONAL = ['acceso', 'rol', 'rol_usuario', 'tipo_acceso', 'tipo_usuario', 'perfil', 'cargo']
const esRecepcionista = (m) =>
  CAMPOS_ROL_PERSONAL.some((campo) =>
    String(m?.[campo] ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .includes('recep')
  )

const normalizarMecanicosOrden = (orden) => {
  if (Array.isArray(orden?.mecanicos) && orden.mecanicos.length > 0) {
    return orden.mecanicos
      .map((item, idx) => {
        const id = Number(getIdMec(item))
        if (!Number.isInteger(id) || id <= 0) return null
        return {
          id_mecanico: id,
          rol_asignado: item.rol_asignado || (idx === 0 ? 'Principal' : 'Apoyo')
        }
      })
      .filter(Boolean)
  }

  if (orden?.id_mecanico) {
    const id = Number(orden.id_mecanico)
    if (Number.isInteger(id) && id > 0) {
      return [{ id_mecanico: id, rol_asignado: 'Principal' }]
    }
  }

  return []
}

const normalizarRepuestosOrden = (orden) => {
  if (!Array.isArray(orden?.repuestos)) return []
  return orden.repuestos
    .map((r) => {
      const idRep = Number(r?.id_repuesto)
      const cant = Number(r?.cantidad) || 0
      if (!Number.isInteger(idRep) || idRep <= 0 || cant <= 0) return null
      return {
        id_repuesto: idRep,
        cantidad: cant,
        precio_unitario: Number(r?.precio_unitario) || 0,
        nombre: r?.nombre || '',
        codigo: r?.codigo || ''
      }
    })
    .filter(Boolean)
}

// --- Cálculo de presupuesto -------------------------------------------------
// Total de la OT = subtotal de repuestos + mano de obra.
// Se recalcula siempre desde los datos actuales; nunca se tipea a mano.
const aEntero = (valor) => {
  const n = parseInt(String(valor ?? '').replace(/\D/g, ''), 10)
  return Number.isFinite(n) ? n : 0
}

const calcularSubtotalRepuestos = (repuestos) => {
  if (!Array.isArray(repuestos)) return 0
  return repuestos.reduce(
    (acc, r) => acc + (Number(r?.cantidad) || 0) * (Number(r?.precio_unitario) || 0),
    0
  )
}

const calcularTotalOT = (repuestos, manoObra) =>
  calcularSubtotalRepuestos(repuestos) + aEntero(manoObra)

// Para OTs antiguas que solo tienen total_estimado: la mano de obra se deduce
// como lo que el total guardado tenía por sobre los repuestos (nunca negativa).
const obtenerManoObraOrden = (orden, repuestosNormalizados) => {
  if (orden?.mano_obra !== undefined && orden?.mano_obra !== null && orden?.mano_obra !== '') {
    return String(Math.round(Number(orden.mano_obra) || 0))
  }
  const deducida = Math.round(
    (Number(orden?.total_estimado) || 0) - calcularSubtotalRepuestos(repuestosNormalizados)
  )
  return String(Math.max(0, deducida))
}

export default function OrdenesTrabajo({ seccionActiva = 'gestionar' }) {
  const [ordenes, setOrdenes] = useState([])
  const [vehiculos, setVehiculos] = useState([])
  const [mecanicos, setMecanicos] = useState([])
  const [inventario, setInventario] = useState([])
  const [cargando, setCargando] = useState(true)
  const [mensajeError, setMensajeError] = useState('')
  const [mensajeExito, setMensajeExito] = useState('')

  const [formulario, setFormulario] = useState({
    tipo_servicio: '',
    id_vehiculo: '',
    mecanico_draft: '',
    rol_draft: 'Principal',
    mecanicos: [],
    repuesto_draft: '',
    cantidad_draft: '1',
    precio_draft: '',
    repuestos: [],
    descripcion_falla: '',
    mano_obra: ''
  })

  // Buscador rápido de orden para abrir la ventana modal y gestionar repuestos/OT
  const [busquedaOrdenRepuesto, setBusquedaOrdenRepuesto] = useState('')
  const [ordenSeleccionadaId, setOrdenSeleccionadaId] = useState('')

  // Modal de edición de orden
  const [ordenModal, setOrdenModal] = useState(null)
  const [guardandoModal, setGuardandoModal] = useState(false)
  const [cambiandoEstadoId, setCambiandoEstadoId] = useState(null)
  const [errorModal, setErrorModal] = useState('')
  const [datosEditados, setDatosEditados] = useState({
    estado: '',
    diagnostico_tecnico: '',
    mano_obra: '',
    descripcion_falla: '',
    id_mecanico: '',
    mecanico_draft: '',
    rol_draft: 'Apoyo',
    mecanicos: [],
    repuesto_draft: '',
    cantidad_draft: '1',
    precio_draft: '',
    repuestos: []
  })

  const [busqueda, setBusqueda] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('Todas')
  const [paginaActual, setPaginaActual] = useState(1)
  const ordenesPorPagina = 20

  const cargarDatos = async () => {
    try {
      const [resOrdenes, resVehiculos, resMecanicos, resInventario] = await Promise.all([
        fetch('/api/ordenes'),
        fetch('/api/vehiculos'),
        fetch('/api/mecanicos'),
        fetch('/api/inventario')
      ])

      const dataOrdenes = await resOrdenes.json()
      setOrdenes(Array.isArray(dataOrdenes) ? dataOrdenes : [])

      const dataVehiculos = await resVehiculos.json()
      setVehiculos(Array.isArray(dataVehiculos) ? dataVehiculos : [])

      if (resMecanicos.ok) {
        const dataMecanicos = await resMecanicos.json()
        setMecanicos(Array.isArray(dataMecanicos) ? dataMecanicos : [])
      }

      if (resInventario.ok) {
        const dataInventario = await resInventario.json()
        setInventario(Array.isArray(dataInventario) ? dataInventario : [])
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
    setOrdenModal(null)
    setMensajeError('')
    setMensajeExito('')
  }, [seccionActiva])

  useEffect(() => {
    if (!ordenModal) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !guardandoModal) {
        setOrdenModal(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [ordenModal, guardandoModal])

  const normalizar = (texto) => String(texto || '').trim().toLowerCase()

  const manejarCambio = (e) => {
    const { name, value } = e.target
    let valorLimpio = value
    if (name === 'mano_obra' || name === 'cantidad_draft' || name === 'precio_draft') {
      valorLimpio = value.replace(/\D/g, '')
    }
    setFormulario((prev) => ({ ...prev, [name]: valorLimpio }))
  }

  const manejarCambioEdicion = (e) => {
    const { name, value } = e.target
    let valorLimpio = value
    if (name === 'mano_obra' || name === 'cantidad_draft' || name === 'precio_draft') {
      valorLimpio = value.replace(/\D/g, '')
    }
    setDatosEditados((prev) => ({ ...prev, [name]: valorLimpio }))
  }

  const agregarMecanicoALista = (listaActual, idMec, rolDraft) => {
    const idNum = Number(idMec)
    if (!Number.isInteger(idNum) || idNum <= 0) return listaActual

    const yaExiste = listaActual.some((item) => Number(item.id_mecanico) === idNum)
    const rolFinal =
      rolDraft || (yaExiste ? 'Apoyo' : listaActual.length === 0 ? 'Principal' : 'Apoyo')

    if (yaExiste) {
      return listaActual.map((item) =>
        Number(item.id_mecanico) === idNum ? { ...item, rol_asignado: rolFinal } : item
      )
    }

    return [...listaActual, { id_mecanico: idNum, rol_asignado: rolFinal }]
  }

  const quitarMecanicoDeLista = (listaActual, idMec) => {
    return listaActual.filter((item) => Number(item.id_mecanico) !== Number(idMec))
  }

  const cambiarRolEnLista = (listaActual, idMec, nuevoRol) => {
    return listaActual.map((item) =>
      Number(item.id_mecanico) === Number(idMec) ? { ...item, rol_asignado: nuevoRol } : item
    )
  }

  const agregarMecanicoFormulario = () => {
    setFormulario((prev) => {
      const nuevaLista = agregarMecanicoALista(prev.mecanicos, prev.mecanico_draft, prev.rol_draft)
      if (nuevaLista === prev.mecanicos) return prev
      return {
        ...prev,
        mecanicos: nuevaLista,
        mecanico_draft: '',
        rol_draft: 'Apoyo'
      }
    })
  }

  const agregarMecanicoEdicion = () => {
    setDatosEditados((prev) => {
      const nuevaLista = agregarMecanicoALista(prev.mecanicos, prev.mecanico_draft, prev.rol_draft)
      if (nuevaLista === prev.mecanicos) return prev
      return {
        ...prev,
        mecanicos: nuevaLista,
        mecanico_draft: '',
        rol_draft: 'Apoyo'
      }
    })
  }

  const agregarRepuestoALista = (listaActual, idRep, cantDraft, precioDraft) => {
    const idNum = Number(idRep)
    const cantNum = Math.max(1, parseInt(cantDraft || '1', 10) || 1)
    if (!Number.isInteger(idNum) || idNum <= 0) return listaActual

    const repObj = inventario.find((r) => Number(r.id_repuesto) === idNum)
    const existe = listaActual.some((item) => Number(item.id_repuesto) === idNum)
    const hayPrecio = String(precioDraft ?? '').trim() !== ''
    const precioNuevo = aEntero(precioDraft)

    if (existe) {
      return listaActual.map((item) =>
        Number(item.id_repuesto) === idNum
          ? {
              ...item,
              cantidad: Number(item.cantidad) + cantNum,
              // si se escribió un precio, reemplaza al anterior; si no, se conserva
              precio_unitario: hayPrecio ? precioNuevo : item.precio_unitario
            }
          : item
      )
    }

    return [
      ...listaActual,
      {
        id_repuesto: idNum,
        cantidad: cantNum,
        // El inventario no maneja precios: el precio se define en cada OT
        precio_unitario: hayPrecio ? precioNuevo : 0,
        nombre: repObj?.nombre || '',
        codigo: repObj?.sku || ''
      }
    ]
  }

  const quitarRepuestoDeLista = (listaActual, idRep) => {
    return listaActual.filter((item) => Number(item.id_repuesto) !== Number(idRep))
  }

  const cambiarCantidadRepuestoEnLista = (listaActual, idRep, nuevaCant) => {
    const cantNum = Math.max(1, parseInt(nuevaCant || '1', 10) || 1)
    return listaActual.map((item) =>
      Number(item.id_repuesto) === Number(idRep) ? { ...item, cantidad: cantNum } : item
    )
  }

  const cambiarPrecioRepuestoEnLista = (listaActual, idRep, nuevoPrecio) => {
    const precio = aEntero(nuevoPrecio)
    return listaActual.map((item) =>
      Number(item.id_repuesto) === Number(idRep) ? { ...item, precio_unitario: precio } : item
    )
  }

  const agregarRepuestoFormulario = () => {
    setMensajeError('')
    setFormulario((prev) => {
      const nuevaLista = agregarRepuestoALista(prev.repuestos, prev.repuesto_draft, prev.cantidad_draft, prev.precio_draft)
      if (nuevaLista === prev.repuestos) return prev
      return {
        ...prev,
        repuestos: nuevaLista,
        repuesto_draft: '',
        cantidad_draft: '1',
        precio_draft: ''
      }
    })
  }

  const agregarRepuestoEdicion = () => {
    setErrorModal('')
    setDatosEditados((prev) => {
      const nuevaLista = agregarRepuestoALista(prev.repuestos, prev.repuesto_draft, prev.cantidad_draft, prev.precio_draft)
      if (nuevaLista === prev.repuestos) return prev
      return {
        ...prev,
        repuestos: nuevaLista,
        repuesto_draft: '',
        cantidad_draft: '1',
        precio_draft: ''
      }
    })
  }

  // Solo personal de taller se puede asignar a una OT (la lista completa se usa para mostrar nombres)
  const mecanicosAsignables = mecanicos.filter((m) => !esRecepcionista(m))

  const ordenesCandidatasRepuestos = ordenes.filter((o) => {
    const q = normalizar(busquedaOrdenRepuesto).replace(/^#/, '')
    if (!q) return normalizar(o.estado) !== 'terminado'
    return (
      String(o.id_orden || '').toLowerCase().includes(q) ||
      normalizar(o.patente).includes(q) ||
      normalizar(o.nombre_cliente).includes(q) ||
      normalizar(o.descripcion_falla).includes(q)
    )
  })

  const ordenSeleccionadaObj = ordenes.find(
    (o) => String(o.id_orden) === String(ordenSeleccionadaId)
  ) || null

  const guardarOrden = async (e) => {
    e.preventDefault()
    setMensajeError('')
    setMensajeExito('')

    const listaFinal =
      formulario.mecanicos.length > 0
        ? formulario.mecanicos
        : formulario.mecanico_draft
          ? [{ id_mecanico: Number(formulario.mecanico_draft), rol_asignado: formulario.rol_draft || 'Principal' }]
          : []

    if (listaFinal.length === 0) return

    const payload = {
      id_vehiculo: formulario.id_vehiculo,
      id_mecanico: listaFinal[0].id_mecanico,
      mecanicos: listaFinal,
      repuestos: formulario.repuestos.map((r) => ({
        id_repuesto: r.id_repuesto,
        cantidad: r.cantidad,
        precio_unitario: r.precio_unitario || 0
      })),
      descripcion_falla: formulario.descripcion_falla,
      tipo_servicio: formulario.tipo_servicio,
      estado: 'Ingresada',
      mano_obra: aEntero(formulario.mano_obra),
      total_estimado: calcularTotalOT(formulario.repuestos, formulario.mano_obra)
    }

    try {
      const respuesta = await fetch('/api/ordenes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const data = await respuesta.json().catch(() => ({}))
      if (!respuesta.ok) {
        setMensajeError(data.error || 'No se pudo crear la orden de trabajo')
        return
      }
      setFormulario({
        id_vehiculo: '',
        mecanico_draft: '',
        rol_draft: 'Principal',
        mecanicos: [],
        repuesto_draft: '',
        cantidad_draft: '1',
        precio_draft: '',
        repuestos: [],
        descripcion_falla: '',
        mano_obra: '',
        tipo_servicio: ''
      })
      setMensajeExito(`Orden creada. Código de seguimiento para el cliente: ${data.data?.codigo_seguimiento || 'revísalo en la lista'}`)
      cargarDatos()
    } catch (error) {
      console.error('Error en POST:', error)
      setMensajeError('Error de red al guardar la orden')
    }
  }

  const abrirModalEdicion = (orden, estadoInicial) => {
    setMensajeError('')
    setMensajeExito('')
    setErrorModal('')
    const listaMec = normalizarMecanicosOrden(orden)
    const listaRep = normalizarRepuestosOrden(orden)
    setOrdenModal(orden)
    setDatosEditados({
      estado: estadoInicial || canonizarEstado(orden.estado) || orden.estado || 'Pendiente',
      diagnostico_tecnico: orden.diagnostico_tecnico || '',
      tipo_servicio: orden.tipo_servicio || '',
      mano_obra: obtenerManoObraOrden(orden, listaRep),
      descripcion_falla: orden.descripcion_falla || '',
      id_mecanico: orden.id_mecanico || listaMec[0]?.id_mecanico || '',
      mecanico_draft: '',
      rol_draft: 'Apoyo',
      mecanicos: listaMec,
      repuesto_draft: '',
      cantidad_draft: '1',
      precio_draft: '',
      repuestos: listaRep
    })
  }

  const cerrarModalEdicion = () => {
    if (guardandoModal) return
    setOrdenModal(null)
    setErrorModal('')
  }

  const guardarEdicionModal = async (e) => {
    e.preventDefault()
    if (!ordenModal) return
    setErrorModal('')
    setMensajeError('')
    setMensajeExito('')

    const listaFinal =
      datosEditados.mecanicos.length > 0
        ? datosEditados.mecanicos
        : datosEditados.mecanico_draft
          ? [{ id_mecanico: Number(datosEditados.mecanico_draft), rol_asignado: datosEditados.rol_draft || 'Principal' }]
          : datosEditados.id_mecanico
            ? [{ id_mecanico: Number(datosEditados.id_mecanico), rol_asignado: 'Principal' }]
            : []

    const payload = {
      estado: datosEditados.estado,
      diagnostico_tecnico: datosEditados.diagnostico_tecnico,
      tipo_servicio: datosEditados.tipo_servicio,
      mano_obra: aEntero(datosEditados.mano_obra),
      total_estimado: calcularTotalOT(datosEditados.repuestos, datosEditados.mano_obra),
      descripcion_falla: datosEditados.descripcion_falla,
      id_mecanico: listaFinal[0]?.id_mecanico || null,
      mecanicos: listaFinal,
      repuestos: datosEditados.repuestos.map((r) => ({
        id_repuesto: r.id_repuesto,
        cantidad: r.cantidad,
        precio_unitario: r.precio_unitario || 0
      }))
    }

    setGuardandoModal(true)
    try {
      const respuesta = await fetch(`/api/ordenes/${ordenModal.id_orden}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const data = await respuesta.json().catch(() => ({}))
      if (!respuesta.ok) {
        setErrorModal(data.error || 'No se pudo actualizar la orden')
        setGuardandoModal(false)
        return
      }
      const idActualizado = ordenModal.id_orden
      setOrdenModal(null)
      setMensajeExito(`Orden #${idActualizado} actualizada correctamente`)
      await cargarDatos()
    } catch (error) {
      console.error('Error al actualizar:', error)
      setErrorModal('Error de red al actualizar la orden')
    } finally {
      setGuardandoModal(false)
    }
  }

  // Cambia el estado desde la tabla sin abrir el modal. Reenvía los datos actuales
  // de la OT (como el modal) para no pisar nada; el servidor valida la transición.
  const cambiarEstadoRapido = async (orden, accion) => {
    if (accion.confirmar && !window.confirm(`¿${accion.label} la orden #${orden.id_orden}?`)) return

    setMensajeError('')
    setMensajeExito('')
    const listaMec = normalizarMecanicosOrden(orden)
    const listaRep = normalizarRepuestosOrden(orden)
    const manoObra = obtenerManoObraOrden(orden, listaRep)

    setCambiandoEstadoId(orden.id_orden)
    try {
      const respuesta = await fetch(`/api/ordenes/${orden.id_orden}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          estado: accion.a,
          diagnostico_tecnico: orden.diagnostico_tecnico || '',
          mano_obra: aEntero(manoObra),
          total_estimado: calcularTotalOT(listaRep, manoObra),
          descripcion_falla: orden.descripcion_falla || '',
          id_mecanico: listaMec[0]?.id_mecanico || null,
          mecanicos: listaMec,
          repuestos: listaRep.map((r) => ({
            id_repuesto: r.id_repuesto,
            cantidad: r.cantidad,
            precio_unitario: r.precio_unitario || 0
          }))
        })
      })
      const data = await respuesta.json().catch(() => ({}))
      if (!respuesta.ok) {
        setMensajeError(data.error || `No se pudo cambiar la orden #${orden.id_orden} a ${accion.a}`)
      } else {
        setMensajeExito(`Orden #${orden.id_orden} ahora está en "${accion.a}"`)
        await cargarDatos()
      }
    } catch (error) {
      console.error('Error al cambiar estado:', error)
      setMensajeError('Error de red al cambiar el estado')
    } finally {
      setCambiandoEstadoId(null)
    }
  }

  const obtenerTextoMecanicos = (orden) => {
    if (Array.isArray(orden?.mecanicos) && orden.mecanicos.length > 0) {
      return orden.mecanicos
        .map((m) => (m.rol_asignado ? `${m.nombre} (${m.rol_asignado})` : m.nombre))
        .filter(Boolean)
        .join(', ')
    }
    return orden?.nombres_mecanicos || orden?.nombre_mecanico || 'Sin asignar'
  }

  const obtenerTextoRepuestos = (orden) => {
    if (!Array.isArray(orden?.repuestos) || orden.repuestos.length === 0) return '-'
    return orden.repuestos
      .map((r) => `${r.nombre || r.codigo || `Repuesto #${r.id_repuesto}`} ×${r.cantidad}`)
      .join(', ')
  }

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
      normalizar(obtenerTextoMecanicos(orden)).includes(q) ||
      normalizar(obtenerTextoRepuestos(orden)).includes(q) ||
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

  const renderAlertas = () => (
    <>
      {mensajeError && (
        <div
          role="alert"
          style={{
            marginBottom: '16px',
            padding: '10px 14px',
            borderRadius: '8px',
            backgroundColor: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            color: '#ef4444',
            fontSize: '13px',
            fontWeight: '600'
          }}
        >
          {mensajeError}
        </div>
      )}
      {mensajeExito && (
        <div
          role="status"
          style={{
            marginBottom: '16px',
            padding: '10px 14px',
            borderRadius: '8px',
            backgroundColor: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            color: '#10b981',
            fontSize: '13px',
            fontWeight: '600'
          }}
        >
          {mensajeExito}
        </div>
      )}
    </>
  )

  const renderResumenPresupuesto = (repuestos, manoObra) => {
    const subtotal = calcularSubtotalRepuestos(repuestos)
    const mano = aEntero(manoObra)
    const total = subtotal + mano
    const sinPrecio = Array.isArray(repuestos)
      ? repuestos.filter((r) => !(Number(r?.precio_unitario) > 0)).length
      : 0
    const fila = { display: 'flex', justifyContent: 'space-between', fontSize: '13px', padding: '3px 0' }

    return (
      <div
        style={{
          padding: '14px 16px',
          borderRadius: '10px',
          border: '1px solid var(--border-color)',
          backgroundColor: 'rgba(37, 99, 235, 0.06)'
        }}
      >
        <div style={fila}>
          <span style={{ color: 'var(--text-muted)' }}>Repuestos ({Array.isArray(repuestos) ? repuestos.length : 0})</span>
          <span>{formatearDinero(subtotal)}</span>
        </div>
        {sinPrecio > 0 && (
          <div style={{ fontSize: '12px', color: '#b45309', padding: '2px 0 4px 0' }}>
            {sinPrecio} {sinPrecio === 1 ? 'repuesto sin precio' : 'repuestos sin precio'}: no suma{sinPrecio === 1 ? '' : 'n'} al total.
          </div>
        )}
        <div style={fila}>
          <span style={{ color: 'var(--text-muted)' }}>Mano de obra</span>
          <span>{formatearDinero(mano)}</span>
        </div>
        <div
          style={{
            ...fila,
            marginTop: '6px',
            paddingTop: '8px',
            borderTop: '1px solid var(--border-color)',
            fontSize: '15px',
            fontWeight: '700'
          }}
        >
          <span>Total presupuesto</span>
          <span>{formatearDinero(total)}</span>
        </div>
      </div>
    )
  }

  const renderChipsMecanicos = (lista, onCambiarRol, onQuitar) => {
    if (!Array.isArray(lista) || lista.length === 0) return null

    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '10px' }}>
        {lista.map((asig) => {
          const mecObj = mecanicos.find((m) => Number(getIdMec(m)) === Number(asig.id_mecanico))
          return (
            <div
              key={asig.id_mecanico}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 10px',
                borderRadius: '999px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'rgba(37, 99, 235, 0.08)',
                fontSize: '12px'
              }}
            >
              <strong>{mecObj?.nombre || `Mecánico #${asig.id_mecanico}`}</strong>
              <select
                value={asig.rol_asignado}
                onChange={(e) => onCambiarRol(asig.id_mecanico, e.target.value)}
                style={{
                  border: '1px solid var(--border-color)',
                  borderRadius: '4px',
                  padding: '2px 5px',
                  fontSize: '11px',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-main)'
                }}
              >
                {ROLES_MECANICO.map((rol) => (
                  <option key={rol} value={rol}>{rol}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onQuitar(asig.id_mecanico)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#ef4444',
                  fontWeight: '700',
                  cursor: 'pointer',
                  padding: '0 2px',
                  fontSize: '13px'
                }}
              >
                ×
              </button>
            </div>
          )
        })}
      </div>
    )
  }

  const renderListaRepuestos = (lista, onCambiarCant, onCambiarPrecio, onQuitar, disabled = false) => {
    if (!Array.isArray(lista) || lista.length === 0) return null

    const columnas = 'minmax(0, 1fr) 62px 104px 92px 22px'
    const cabecera = { fontSize: '11px', fontWeight: '600', color: 'var(--text-muted)' }
    const campo = {
      width: '100%',
      boxSizing: 'border-box',
      border: '1px solid var(--border-color)',
      borderRadius: '4px',
      padding: '4px 6px',
      fontSize: '12px',
      backgroundColor: 'var(--bg-card)',
      color: 'var(--text-main)'
    }

    return (
      <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: columnas, gap: '8px', padding: '0 10px' }}>
          <span style={cabecera}>Repuesto</span>
          <span style={cabecera}>Cant.</span>
          <span style={cabecera}>Precio unit.</span>
          <span style={{ ...cabecera, textAlign: 'right' }}>Subtotal</span>
          <span />
        </div>

        {lista.map((item) => {
          const repObj = inventario.find((r) => Number(r.id_repuesto) === Number(item.id_repuesto))
          const labelRep = item.nombre || repObj?.nombre || `Repuesto #${item.id_repuesto}`
          const precio = Number(item.precio_unitario) || 0
          const sinPrecio = precio <= 0

          return (
            <div
              key={item.id_repuesto}
              style={{
                display: 'grid',
                gridTemplateColumns: columnas,
                gap: '8px',
                alignItems: 'center',
                padding: '6px 10px',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'rgba(16, 185, 129, 0.08)'
              }}
            >
              <div
                title={labelRep}
                style={{ minWidth: 0, fontSize: '13px', fontWeight: '600', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
              >
                {labelRep}
              </div>

              <input
                type="number"
                min="1"
                disabled={disabled}
                value={item.cantidad}
                onChange={(e) => onCambiarCant(item.id_repuesto, e.target.value)}
                style={campo}
              />

              <input
                type="text"
                inputMode="numeric"
                disabled={disabled}
                value={precio > 0 ? String(precio) : ''}
                placeholder="Sin precio"
                onChange={(e) => onCambiarPrecio(item.id_repuesto, e.target.value)}
                style={{ ...campo, borderColor: sinPrecio ? '#f59e0b' : 'var(--border-color)' }}
              />

              <span style={{ textAlign: 'right', fontSize: '13px', fontWeight: '600' }}>
                {formatearDinero((Number(item.cantidad) || 0) * precio)}
              </span>

              <button
                type="button"
                disabled={disabled}
                onClick={() => onQuitar(item.id_repuesto)}
                aria-label={`Quitar ${labelRep}`}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#ef4444',
                  fontWeight: '700',
                  cursor: disabled ? 'not-allowed' : 'pointer',
                  padding: 0,
                  fontSize: '15px'
                }}
              >
                ×
              </button>
            </div>
          )
        })}
      </div>
    )
  }

  const renderFlujoEstados = (estado) => {
    const pendiente = normalizar(estado) === 'pendiente'
    const indice = pendiente
      ? 1
      : PASOS_FLUJO.findIndex((p) => normalizar(p.id) === normalizar(estado))

    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', marginBottom: '18px' }}>
        {PASOS_FLUJO.map((paso, i) => {
          const hecho = indice > i
          const activo = indice === i
          const colorActivo = pendiente ? '#b91c1c' : '#2563eb'
          return (
            <span
              key={paso.id}
              aria-current={activo ? 'step' : undefined}
              style={{
                padding: '4px 10px',
                borderRadius: '999px',
                fontSize: '11px',
                fontWeight: '700',
                border: `1px solid ${activo ? colorActivo : 'var(--border-color)'}`,
                backgroundColor: activo ? colorActivo : hecho ? 'rgba(16, 185, 129, 0.15)' : 'transparent',
                color: activo ? '#ffffff' : hecho ? '#047857' : 'var(--text-muted)'
              }}
            >
              {hecho ? '✓ ' : ''}{pendiente && activo ? 'Pendiente' : paso.label}
            </span>
          )
        })}
        {indice === -1 && estado && (
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Estado anterior al flujo: {estado}</span>
        )}
      </div>
    )
  }

  const renderModalEdicion = () => {
    if (!ordenModal) return null

    return (
      <div
        onClick={cerrarModalEdicion}
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(2, 6, 23, 0.72)',
          backdropFilter: 'blur(2px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px',
          zIndex: 1000
        }}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-editar-ot-titulo"
          style={{
            width: '100%',
            maxWidth: '640px',
            maxHeight: '88vh',
            overflowY: 'auto',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '14px',
            padding: '24px',
            boxShadow: '0 20px 45px rgba(0, 0, 0, 0.45)',
            color: 'var(--text-main)'
          }}
        >
          {/* Encabezado estilo ficha */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: '12px',
              paddingBottom: '16px',
              borderBottom: '1px solid var(--border-color)',
              marginBottom: '20px'
            }}
          >
            <div>
              <h3 id="modal-editar-ot-titulo" style={{ margin: 0, fontSize: '20px', fontWeight: '700' }}>
                Editar Orden #{ordenModal.id_orden} · {ordenModal.patente}
              </h3>
              <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
                Cliente: {ordenModal.nombre_cliente || 'Sin cliente'} · Ingreso: {formatearFecha(ordenModal.fecha_ingreso || ordenModal.fecha)}
              </p>
            </div>

            <button
              type="button"
              onClick={cerrarModalEdicion}
              disabled={guardandoModal}
              style={{
                backgroundColor: 'transparent',
                border: '1px solid var(--border-color)',
                color: 'var(--text-main)',
                padding: '6px 14px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: '500',
                cursor: guardandoModal ? 'not-allowed' : 'pointer'
              }}
            >
              Cerrar
            </button>
          </div>

          {errorModal && (
            <div
              role="alert"
              style={{
                marginBottom: '16px',
                padding: '10px 14px',
                borderRadius: '8px',
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: '#ef4444',
                fontSize: '13px',
                fontWeight: '600'
              }}
            >
              {errorModal}
            </div>
          )}

          {renderFlujoEstados(ordenModal.estado)}

          <form onSubmit={guardarEdicionModal}>
            {/* Cambio de estado: botones visibles en vez de un select */}
            <div
              style={{
                marginBottom: '18px',
                padding: '14px',
                borderRadius: '10px',
                border: '2px solid #2563eb',
                backgroundColor: 'rgba(37, 99, 235, 0.08)'
              }}
            >
              <div style={{ fontSize: '14px', fontWeight: '700' }}>Estado de la orden</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '10px' }}>
                {estadosDisponibles(ordenModal.estado).map((est) => {
                  const esActual = normalizar(est) === normalizar(ordenModal.estado)
                  const seleccionado = datosEditados.estado === est
                  const c = obtenerColorEstado(est)
                  return (
                    <button
                      key={est}
                      type="button"
                      aria-pressed={seleccionado}
                      onClick={() => setDatosEditados((prev) => ({ ...prev, estado: est }))}
                      style={{
                        padding: '10px 16px',
                        borderRadius: '8px',
                        fontSize: '14px',
                        fontWeight: '700',
                        cursor: 'pointer',
                        border: `2px solid ${seleccionado ? c.text : 'var(--border-color)'}`,
                        backgroundColor: seleccionado ? (esActual ? c.bg : c.text) : 'transparent',
                        color: seleccionado ? (esActual ? c.text : '#ffffff') : 'var(--text-main)'
                      }}
                    >
                      {esActual ? `${est} (actual)` : est}
                    </button>
                  )
                })}
              </div>
              {datosEditados.estado !== canonizarEstado(ordenModal.estado) && (
                <p style={{ margin: '10px 0 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
                  El cambio se aplica al guardar.
                </p>
              )}
            </div>

            <div style={{ marginBottom: '18px' }}>
              <label style={{ fontSize: '12px', fontWeight: '700', letterSpacing: '0.04em', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Mano de Obra ($)
              </label>
              <input
                type="text"
                inputMode="numeric"
                name="mano_obra"
                value={datosEditados.mano_obra}
                onChange={manejarCambioEdicion}
                placeholder="Ej: 30000"
                style={inputStyle}
              />
            </div>

            {/* Detalle Falla */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{ fontSize: '12px', fontWeight: '700', letterSpacing: '0.04em', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Falla reportada por el cliente
              </label>
              <textarea
                name="descripcion_falla"
                rows={2}
                value={datosEditados.descripcion_falla}
                onChange={manejarCambioEdicion}
                required
                style={{ ...inputStyle, resize: 'vertical' }}
              />
            </div>

            <div style={{ marginBottom: '20px' }}>
              <label style={{ fontSize: '14px', fontWeight: '500' }}>Tipo de servicio</label>
              <select value={datosEditados.tipo_servicio} onChange={(e) => setDatosEditados((p) => ({ ...p, tipo_servicio: e.target.value }))}  style={{ ...inputStyle }}>
                <option value="">Sin clasificar</option>
                <option value="rapida">Mecánica rápida</option>
                <option value="completa">Mecánica completa</option>
              </select>
            </div>

            {/* Diagnóstico técnico (lo que encuentra el mecánico; base del presupuesto) */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{ fontSize: '12px', fontWeight: '700', letterSpacing: '0.04em', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Diagnóstico técnico
              </label>
              <textarea
                name="diagnostico_tecnico"
                rows={3}
                value={datosEditados.diagnostico_tecnico}
                onChange={manejarCambioEdicion}
                placeholder="Qué encontró el mecánico y qué trabajos recomienda..."
                style={{ ...inputStyle, resize: 'vertical' }}
              />
            </div>

            {/* Sección Mecánicos */}
            <div
              style={{
                padding: '14px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'rgba(148, 163, 184, 0.05)',
                marginBottom: '16px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '13px', fontWeight: '700' }}>Mecánicos Asignados</span>
                <span
                  style={{
                    backgroundColor: '#eff6ff',
                    color: '#1d4ed8',
                    padding: '2px 10px',
                    borderRadius: '999px',
                    fontSize: '11px',
                    fontWeight: '700'
                  }}
                >
                  {datosEditados.mecanicos.length} {datosEditados.mecanicos.length === 1 ? 'mecánico' : 'mecánicos'}
                </span>
              </div>

              <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: '180px' }}>
                  <MecanicoSelect
                    name="mecanico_draft"
                    mecanicos={mecanicosAsignables}
                    value={datosEditados.mecanico_draft}
                    onChange={manejarCambioEdicion}
                    style={inputStyle}
                    placeholder="Buscar o seleccionar mecánico..."
                  />
                </div>
                <select
                  name="rol_draft"
                  value={datosEditados.rol_draft}
                  onChange={manejarCambioEdicion}
                  style={{ ...inputStyle, width: '125px', flexShrink: 0 }}
                >
                  {ROLES_MECANICO.map((rol) => (
                    <option key={rol} value={rol}>{rol}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={agregarMecanicoEdicion}
                  style={{
                    marginTop: '6px',
                    padding: '10px 14px',
                    borderRadius: '6px',
                    border: 'none',
                    backgroundColor: '#2563eb',
                    color: '#ffffff',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  Agregar
                </button>
              </div>

              {datosEditados.mecanicos.length > 0 ? (
                renderChipsMecanicos(
                  datosEditados.mecanicos,
                  (idMec, rol) =>
                    setDatosEditados((prev) => ({
                      ...prev,
                      mecanicos: cambiarRolEnLista(prev.mecanicos, idMec, rol)
                    })),
                  (idMec) =>
                    setDatosEditados((prev) => ({
                      ...prev,
                      mecanicos: quitarMecanicoDeLista(prev.mecanicos, idMec)
                    }))
                )
              ) : (
                <p style={{ margin: '10px 0 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
                  Sin mecánicos asignados.
                </p>
              )}
            </div>

            {/* Sección Repuestos */}
            <div
              style={{
                padding: '14px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'rgba(148, 163, 184, 0.05)',
                marginBottom: '22px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '13px', fontWeight: '700' }}>Repuestos Utilizados</span>
                <span
                  style={{
                    backgroundColor: '#ecfdf5',
                    color: '#047857',
                    padding: '2px 10px',
                    borderRadius: '999px',
                    fontSize: '11px',
                    fontWeight: '700'
                  }}
                >
                  {datosEditados.repuestos.length} {datosEditados.repuestos.length === 1 ? 'ítem' : 'ítems'}
                </span>
              </div>

              <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <select
                  name="repuesto_draft"
                  value={datosEditados.repuesto_draft}
                  onChange={manejarCambioEdicion}
                  style={{ ...inputStyle, flex: 1, minWidth: '190px' }}
                >
                  <option value="">Seleccionar repuesto...</option>
                  {inventario.map((rep) => (
                    <option key={rep.id_repuesto} value={rep.id_repuesto}>
                      {rep.nombre} ({rep.sku}) — Stock: {rep.stock}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  inputMode="numeric"
                  name="cantidad_draft"
                  value={datosEditados.cantidad_draft}
                  onChange={manejarCambioEdicion}
                  placeholder="Cant."
                  style={{ ...inputStyle, width: '74px', flexShrink: 0 }}
                />
                <input
                  type="text"
                  inputMode="numeric"
                  name="precio_draft"
                  value={datosEditados.precio_draft}
                  onChange={manejarCambioEdicion}
                  placeholder="Precio unit."
                  style={{ ...inputStyle, width: '104px', flexShrink: 0 }}
                />
                <button
                  type="button"
                  onClick={agregarRepuestoEdicion}
                  style={{
                    marginTop: '6px',
                    padding: '10px 14px',
                    borderRadius: '6px',
                    border: 'none',
                    backgroundColor: '#059669',
                    color: '#ffffff',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  Agregar
                </button>
              </div>

              {datosEditados.repuestos.length > 0 ? (
                renderListaRepuestos(
                  datosEditados.repuestos,
                  (idRep, cant) =>
                    setDatosEditados((prev) => ({
                      ...prev,
                      repuestos: cambiarCantidadRepuestoEnLista(prev.repuestos, idRep, cant)
                    })),
                  (idRep, precio) =>
                    setDatosEditados((prev) => ({
                      ...prev,
                      repuestos: cambiarPrecioRepuestoEnLista(prev.repuestos, idRep, precio)
                    })),
                  (idRep) =>
                    setDatosEditados((prev) => ({
                      ...prev,
                      repuestos: quitarRepuestoDeLista(prev.repuestos, idRep)
                    }))
                )
              ) : (
                <p style={{ margin: '10px 0 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
                  No hay repuestos cargados en esta orden.
                </p>
              )}
            </div>

            {/* Resumen de presupuesto (se recalcula al cambiar repuestos o mano de obra) */}
            <div style={{ marginBottom: '22px' }}>
              {renderResumenPresupuesto(datosEditados.repuestos, datosEditados.mano_obra)}
            </div>

            {/* Botones de acción */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '10px',
                paddingTop: '14px',
                borderTop: '1px solid var(--border-color)'
              }}
            >
              <button
                type="button"
                onClick={cerrarModalEdicion}
                disabled={guardandoModal}
                style={{
                  backgroundColor: 'transparent',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-main)',
                  padding: '9px 18px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: guardandoModal ? 'not-allowed' : 'pointer'
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardandoModal}
                style={{
                  backgroundColor: guardandoModal ? '#64748b' : '#2563eb',
                  border: 'none',
                  color: '#ffffff',
                  padding: '9px 20px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: guardandoModal ? 'not-allowed' : 'pointer'
                }}
              >
                {guardandoModal
                  ? 'Guardando...'
                  : datosEditados.estado !== canonizarEstado(ordenModal.estado)
                    ? `Guardar y pasar a ${datosEditados.estado}`
                    : 'Guardar Cambios'}
              </button>
            </div>
          </form>
        </div>
      </div>
    )
  }

  const renderBuscadorRepuestosOrden = () => {
    const repsActuales = ordenSeleccionadaObj ? normalizarRepuestosOrden(ordenSeleccionadaObj) : []
    const coloresSel = ordenSeleccionadaObj ? obtenerColorEstado(ordenSeleccionadaObj.estado) : null

    return (
      <div
        style={{
          backgroundColor: 'var(--bg-card)',
          padding: '24px',
          borderRadius: '12px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
          border: '1px solid var(--border-color)',
          marginBottom: '32px'
        }}
      >
        <div style={{ marginBottom: '18px' }}>
          <h3 style={{ margin: '0 0 6px 0', fontSize: '18px', color: 'var(--text-main)' }}>
            Cargar / Quitar Repuestos a una Orden
          </h3>
          <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
            Busca la orden por N°, patente o cliente y abre la ventana de edición para cargar o quitar repuestos con trazabilidad en inventario.
          </p>
        </div>

        <div className="grid-2" style={{ marginBottom: ordenSeleccionadaObj ? '16px' : '0' }}>
          <div>
            <label style={{ fontSize: '14px', fontWeight: '500' }}>Buscar Orden de Trabajo</label>
            <input
              type="text"
              placeholder="Ej: 15, DL-KC-66 o nombre del cliente..."
              value={busquedaOrdenRepuesto}
              onChange={(e) => setBusquedaOrdenRepuesto(e.target.value)}
              style={inputStyle}
            />
          </div>

          <div>
            <label style={{ fontSize: '14px', fontWeight: '500' }}>Seleccionar Orden</label>
            <select
              value={ordenSeleccionadaId}
              onChange={(e) => {
                setOrdenSeleccionadaId(e.target.value)
                setMensajeError('')
                setMensajeExito('')
              }}
              style={inputStyle}
            >
              <option value="">Seleccione una orden ({ordenesCandidatasRepuestos.length} disponibles)...</option>
              {ordenesCandidatasRepuestos.map((o) => (
                <option key={o.id_orden} value={o.id_orden}>
                  #{o.id_orden} · {o.patente} — {o.nombre_cliente || 'Sin cliente'} ({o.estado})
                </option>
              ))}
            </select>
          </div>
        </div>

        {ordenSeleccionadaObj && (
          <div
            style={{
              padding: '14px 16px',
              borderRadius: '10px',
              border: '1px solid var(--border-color)',
              backgroundColor: 'rgba(148, 163, 184, 0.06)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px'
            }}
          >
            <div style={{ flex: 1, minWidth: '240px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                <strong style={{ fontSize: '15px' }}>
                  Orden #{ordenSeleccionadaObj.id_orden} · {ordenSeleccionadaObj.patente}
                </strong>
                <span
                  style={{
                    backgroundColor: coloresSel.bg,
                    color: coloresSel.text,
                    padding: '2px 10px',
                    borderRadius: '999px',
                    fontSize: '11px',
                    fontWeight: '700'
                  }}
                >
                  {ordenSeleccionadaObj.estado}
                </span>
              </div>
              <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                Cliente: {ordenSeleccionadaObj.nombre_cliente || 'Sin cliente'} · Falla: {ordenSeleccionadaObj.descripcion_falla}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                Repuestos actuales: {repsActuales.length > 0 ? obtenerTextoRepuestos(ordenSeleccionadaObj) : 'Ninguno'}
              </div>
            </div>

            <button
              type="button"
              onClick={() => abrirModalEdicion(ordenSeleccionadaObj)}
              style={{
                padding: '9px 16px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: '600',
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              Abrir ventana de edición
            </button>
          </div>
        )}
      </div>
    )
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
                <th style={{ padding: '0 8px 16px 8px', fontWeight: '600' }}>Mecánicos</th>
                <th style={{ padding: '0 8px 16px 8px', fontWeight: '600' }}>Repuestos</th>
                <th style={{ padding: '0 8px 16px 8px', fontWeight: '600', width: '22%' }}>Detalle Falla</th>
                <th style={{ padding: '0 8px 16px 8px', fontWeight: '600' }}>Total ($)</th>
                <th style={{ padding: '0 8px 16px 8px', fontWeight: '600' }}>Estado</th>
                <th style={{ padding: '0 8px 16px 8px', fontWeight: '600', width: '190px' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {ordenesPaginadas.length > 0 ? (
                ordenesPaginadas.map((orden) => {
                  const colores = obtenerColorEstado(orden.estado)
                  return (
                    <tr key={orden.id_orden} style={{ borderBottom: '1px solid var(--border-color)', fontSize: '14px' }}>
                      <td style={{ padding: '16px 8px', fontWeight: 'bold' }}>
                        #{orden.id_orden}
                        <div style={{ fontSize: '12px', fontWeight: '500', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {orden.tipo_servicio === 'rapida' ? 'Rápida' : orden.tipo_servicio === 'completa' ? 'Completa' : 'Sin clasificar'}
                          <br />
                          Código: {orden.codigo_seguimiento || '—'}
                        </div>
                      </td>
                      {seccionActiva === 'todas' && (
                        <td style={{ padding: '16px 8px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {formatearFecha(orden.fecha_ingreso || orden.fecha)}
                        </td>
                      )}
                      <td style={{ padding: '16px 8px' }}>
                        <div style={{ fontWeight: '500' }}>{orden.patente}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{orden.nombre_cliente}</div>
                      </td>
                      <td style={{ padding: '16px 8px' }}>{obtenerTextoMecanicos(orden)}</td>
                      <td style={{ padding: '16px 8px' }}>{obtenerTextoRepuestos(orden)}</td>
                      <td style={{ padding: '16px 8px' }}>{orden.descripcion_falla}</td>
                      <td style={{ padding: '16px 8px', fontWeight: '500' }}>{formatearDinero(orden.total_estimado)}</td>
                      <td style={{ padding: '16px 8px' }}>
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
                      </td>
                      <td style={{ padding: '16px 8px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {(ACCIONES_RAPIDAS[canonizarEstado(orden.estado)] || []).map((accion) => {
                            const ocupado = cambiandoEstadoId === orden.id_orden
                            return (
                              <button
                                key={accion.a}
                                type="button"
                                disabled={ocupado}
                                onClick={() => cambiarEstadoRapido(orden, accion)}
                                title={`Pasar a "${accion.a}"`}
                                style={{
                                  backgroundColor: ocupado ? '#64748b' : TONOS_ACCION[accion.tono],
                                  border: 'none',
                                  color: '#ffffff',
                                  padding: '9px 12px',
                                  borderRadius: '8px',
                                  fontSize: '13px',
                                  fontWeight: '700',
                                  cursor: ocupado ? 'not-allowed' : 'pointer',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {ocupado ? 'Guardando...' : accion.label}
                              </button>
                            )
                          })}
                          <button
                            type="button"
                            onClick={() => abrirModalEdicion(orden)}
                            style={{
                              backgroundColor: 'transparent',
                              border: '1px solid var(--border-color)',
                              color: 'var(--text-main)',
                              padding: '6px 12px',
                              borderRadius: '6px',
                              fontSize: '12px',
                              cursor: 'pointer',
                              fontWeight: '500'
                            }}
                          >
                            Editar
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td colSpan={seccionActiva === 'todas' ? 9 : 8} style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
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

        {renderAlertas()}
        {renderBuscadorRepuestosOrden()}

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
                placeholder="Buscar por número, patente, cliente, mecánico o repuesto..."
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

        {renderModalEdicion()}
      </>
    )
  }

  // --- VISTA POR DEFECTO: GESTIONAR ÓRDENES ---
  return (
    <>
      <p style={{ color: 'var(--text-muted)', margin: '0 0 32px 0' }}>
        Control de reparaciones y estados de taller
      </p>

      {renderAlertas()}

      {/* Formulario Ingresar Orden */}
      <div style={{ backgroundColor: 'var(--bg-card)', padding: '24px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', border: '1px solid var(--border-color)', marginBottom: '32px' }}>
        <h3 style={{ margin: '0 0 24px 0', fontSize: '18px', color: 'var(--text-main)' }}>Ingresar Orden de Trabajo</h3>

        <form onSubmit={guardarOrden}>
          <div style={{ marginBottom: '24px' }}>
              <label style={{ fontSize: '14px', fontWeight: '500' }}>Tipo de servicio</label>
              <select value={formulario.tipo_servicio} onChange={(e) => setFormulario((p) => ({ ...p, tipo_servicio: e.target.value }))} required style={{ ...inputStyle }}>
                <option value="">Selecciona…</option>
                <option value="rapida">Mecánica rápida</option>
                <option value="completa">Mecánica completa</option>
              </select>
          </div>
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
              <label style={{ fontSize: '14px', fontWeight: '500' }}>Mecánicos Asignados</label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                <div style={{ flex: 1 }}>
                  <MecanicoSelect
                    name="mecanico_draft"
                    mecanicos={mecanicosAsignables}
                    value={formulario.mecanico_draft}
                    onChange={manejarCambio}
                    required={formulario.mecanicos.length === 0}
                    style={inputStyle}
                    placeholder="Buscar o seleccionar mecánico..."
                  />
                </div>

                <select
                  name="rol_draft"
                  value={formulario.rol_draft}
                  onChange={manejarCambio}
                  style={{ ...inputStyle, width: '125px', flexShrink: 0 }}
                >
                  {ROLES_MECANICO.map((rol) => (
                    <option key={rol} value={rol}>{rol}</option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={agregarMecanicoFormulario}
                  style={{
                    marginTop: '6px',
                    padding: '10px 14px',
                    borderRadius: '6px',
                    border: 'none',
                    backgroundColor: '#0f172a',
                    color: '#ffffff',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  Agregar
                </button>
              </div>

              {renderChipsMecanicos(
                formulario.mecanicos,
                (idMec, rol) =>
                  setFormulario((prev) => ({
                    ...prev,
                    mecanicos: cambiarRolEnLista(prev.mecanicos, idMec, rol)
                  })),
                (idMec) =>
                  setFormulario((prev) => ({
                    ...prev,
                    mecanicos: quitarMecanicoDeLista(prev.mecanicos, idMec)
                  }))
              )}
            </div>

            <div>
              <label style={{ fontSize: '14px', fontWeight: '500' }}>Repuestos Iniciales (opcional)</label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <select
                  name="repuesto_draft"
                  value={formulario.repuesto_draft}
                  onChange={manejarCambio}
                  style={{ ...inputStyle, flex: 1, minWidth: '160px' }}
                >
                  <option value="">Seleccionar repuesto...</option>
                  {inventario.map((rep) => (
                    <option key={rep.id_repuesto} value={rep.id_repuesto}>
                      {rep.nombre} ({rep.sku}) — Stock: {rep.stock}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  inputMode="numeric"
                  name="cantidad_draft"
                  value={formulario.cantidad_draft}
                  onChange={manejarCambio}
                  placeholder="Cant."
                  style={{ ...inputStyle, width: '74px', flexShrink: 0 }}
                />

                <input

                  type="text"

                  inputMode="numeric"

                  name="precio_draft"

                  value={formulario.precio_draft}

                  onChange={manejarCambio}

                  placeholder="Precio unit."

                  style={{ ...inputStyle, width: '104px', flexShrink: 0 }}

                />

                <button
                  type="button"
                  onClick={agregarRepuestoFormulario}
                  style={{
                    marginTop: '6px',
                    padding: '10px 14px',
                    borderRadius: '6px',
                    border: 'none',
                    backgroundColor: '#059669',
                    color: '#ffffff',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  Agregar
                </button>
              </div>

              {renderListaRepuestos(
                formulario.repuestos,
                (idRep, cant) =>
                  setFormulario((prev) => ({
                    ...prev,
                    repuestos: cambiarCantidadRepuestoEnLista(prev.repuestos, idRep, cant)
                  })),
                (idRep, precio) =>
                  setFormulario((prev) => ({
                    ...prev,
                    repuestos: cambiarPrecioRepuestoEnLista(prev.repuestos, idRep, precio)
                  })),
                (idRep) =>
                  setFormulario((prev) => ({
                    ...prev,
                    repuestos: quitarRepuestoDeLista(prev.repuestos, idRep)
                  }))
              )}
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
              <label style={{ fontSize: '14px', fontWeight: '500' }}>Mano de Obra ($)</label>
              <input
                type="text"
                inputMode="numeric"
                name="mano_obra"
                value={formulario.mano_obra}
                onChange={manejarCambio}
                placeholder="Ej: 30000"
                style={inputStyle}
              />
            </div>
          </div>

          <div style={{ marginBottom: '24px' }}>
            {renderResumenPresupuesto(formulario.repuestos, formulario.mano_obra)}
          </div>

          <button
            type="submit"
            style={{ backgroundColor: '#2563eb', color: 'white', border: 'none', padding: '10px 24px', borderRadius: '6px', fontWeight: '500', cursor: 'pointer' }}
          >
            Generar Orden
          </button>
        </form>
      </div>

      {/* Buscador de Orden para Abrir Ventana de Edición / Repuestos */}
      {renderBuscadorRepuestosOrden()}

      {/* Tabla de Órdenes Activas */}
      <div style={{ backgroundColor: 'var(--bg-card)', padding: '24px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', border: '1px solid var(--border-color)' }}>
        <div className="header-flex" style={{ marginBottom: '24px' }}>
          <h3 style={{ margin: 0, fontSize: '18px', color: 'var(--text-main)' }}>Órdenes Activas en Taller</h3>
          <div className="search-box">
            <input
              type="text"
              placeholder="Buscar patente, cliente, mecánico o repuesto..."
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

      {renderModalEdicion()}
    </>
  )
}