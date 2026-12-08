import { useState, useEffect, useCallback } from 'react'
import { formatearRut, rutValido, mostrarRut, limpiarRut, pareceBusquedaRut, MENSAJE_RUT } from './rut'
import {
  RefreshCw,
  UserPlus,
  Users,
  UserCheck,
  UserX,
  History,
  Search,
  KeyRound,
  Copy,
  Check
} from 'lucide-react'

const ROLES_CON_CLAVE_AUTO = ['recepcion', 'recepción']

function generarClaveSimple() {
  const letras = 'abcdefghjkmnpqrstuvwxyz'
  const digitos = '23456789'

  let parte = 'Rec'
  for (let i = 0; i < 3; i++) {
    parte += digitos[Math.floor(Math.random() * digitos.length)]
  }
  for (let i = 0; i < 2; i++) {
    parte += letras[Math.floor(Math.random() * letras.length)]
  }

  return parte
}

function requiereClaveAutomatica(acceso) {
  const normalizado = String(acceso || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
  return ROLES_CON_CLAVE_AUTO.includes(normalizado)
}

export default function Trabajadores({ seccionActiva = 'registrados' }) {
  const [trabajadores, setTrabajadores] = useState([])
  const [ordenes, setOrdenes] = useState([])
  const [historialEventos, setHistorialEventos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [avisoError, setAvisoError] = useState('')
  const [credencialGenerada, setCredencialGenerada] = useState(null)
  const [copiado, setCopiado] = useState(false)

  const [busqueda, setBusqueda] = useState('')
  const [trabajadorSeleccionadoId, setTrabajadorSeleccionadoId] = useState('')

  const [mostrarModal, setMostrarModal] = useState(false)
  const [editandoId, setEditandoId] = useState(null)
  const [form, setForm] = useState({
    nombre: '',
    rut: '',
    cargo: 'Mecánico',
    correo: '',
    estado: 'Activo',
    acceso: 'Mecánico',
    password: ''
  })
  const [guardando, setGuardando] = useState(false)
  const [cambiandoEstadoId, setCambiandoEstadoId] = useState(null)

  const cargarDatos = useCallback(async () => {
    setCargando(true)
    setAvisoError('')

    let errorPersonal = ''

    try {
      const resTrab = await fetch('/api/trabajadores')
      if (resTrab.status === 404) {
        errorPersonal = 'Error del servidor (404)'
        setTrabajadores([])
      } else if (!resTrab.ok) {
        errorPersonal = 'No se pudo cargar el personal.'
        setTrabajadores([])
      } else {
        const dataTrab = await resTrab.json()
        setTrabajadores(Array.isArray(dataTrab) ? dataTrab : [])
      }
    } catch {
      errorPersonal = 'No se pudo cargar el personal.'
      setTrabajadores([])
    }

    try {
      const resOrdenes = await fetch('/api/ordenes')
      if (resOrdenes.ok) {
        const dataOrdenes = await resOrdenes.json()
        setOrdenes(Array.isArray(dataOrdenes) ? dataOrdenes : [])
      } else {
        setOrdenes([])
      }
    } catch {
      setOrdenes([])
    }

    try {
      const resHist = await fetch('/api/trabajadores/historial')
      if (resHist.ok) {
        const dataHist = await resHist.json()
        setHistorialEventos(Array.isArray(dataHist) ? dataHist : [])
      } else {
        setHistorialEventos([])
      }
    } catch {
      setHistorialEventos([])
    }

    setAvisoError(errorPersonal)
    setCargando(false)
  }, [])

  useEffect(() => {
    cargarDatos()
  }, [cargarDatos])

  const abrirNuevo = () => {
    setEditandoId(null)
    setCredencialGenerada(null)
    setCopiado(false)
    setForm({
      nombre: '',
      rut: '',
      cargo: 'Mecánico',
      correo: '',
      estado: 'Activo',
      acceso: 'Mecánico',
      password: ''
    })
    setMostrarModal(true)
  }

  const abrirEditar = (t) => {
    setEditandoId(t.id_mecanico ?? t.id_trabajador ?? t.id)
    setCredencialGenerada(null)
    setCopiado(false)
    setForm({
      nombre: t.nombre || '',
      rut: t.rut ? mostrarRut(t.rut) : '',
      cargo: t.cargo || 'Mecánico',
      correo: t.correo || '',
      estado: t.estado || (t.activo === false ? 'Inactivo' : 'Activo'),
      acceso: t.acceso || 'Mecánico',
      password: ''
    })
    setMostrarModal(true)
  }

  const manejarCambioAcceso = (nuevoAcceso) => {
    if (!editandoId && requiereClaveAutomatica(nuevoAcceso)) {
      setForm((prev) => ({
        ...prev,
        acceso: nuevoAcceso,
        cargo: prev.cargo === 'Mecánico' ? 'Recepción' : prev.cargo,
        password: prev.password || generarClaveSimple()
      }))
      return
    }

    setForm((prev) => ({
      ...prev,
      acceso: nuevoAcceso,
      password: ''
    }))
  }

  const guardarTrabajador = async (e) => {
    e.preventDefault()
    if (!form.nombre.trim() || !form.rut.trim()) return
    if (!rutValido(form.rut)) {
      setAvisoError(MENSAJE_RUT)
      return
    }

    setGuardando(true)
    setAvisoError('')

    const claveFinal =
      !editandoId && requiereClaveAutomatica(form.acceso)
        ? form.password.trim() || generarClaveSimple()
        : form.password.trim()

    const payload = {
      ...form,
      ...(claveFinal ? { password: claveFinal, clave_temporal: claveFinal } : {})
    }

    try {
      const url = editandoId ? `/api/trabajadores/${editandoId}` : '/api/trabajadores'
      const method = editandoId ? 'PUT' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setAvisoError(
          data.error ||
            (res.status === 404
              ? 'Error del servidor (404)'
              : 'No se pudo guardar el trabajador.')
        )
        setGuardando(false)
        return
      }

      if (!editandoId && claveFinal) {
        setCredencialGenerada({
          nombre: form.nombre.trim(),
          correo: form.correo.trim(),
          acceso: form.acceso,
          password: claveFinal
        })
        setCopiado(false)
      } else {
        setCredencialGenerada(null)
      }

      setMostrarModal(false)
      setEditandoId(null)
      await cargarDatos()
    } catch {
      setAvisoError('No se pudo conectar con el servidor al guardar.')
    } finally {
      setGuardando(false)
    }
  }

  const copiarCredencial = async () => {
    if (!credencialGenerada?.password) return
    try {
      await navigator.clipboard.writeText(credencialGenerada.password)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      setCopiado(false)
    }
  }

  // En vez de borrar al trabajador se cambia su estado (Activo <-> Inactivo):
  // así se conserva su historial de órdenes y se puede reactivar después.
  const cambiarEstadoTrabajador = async (t, id, nuevoEstado) => {
    setCambiandoEstadoId(id)
    setAvisoError('')
    try {
      const res = await fetch(`/api/trabajadores/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: t.nombre || '',
          rut: t.rut ? mostrarRut(t.rut) : '',
          cargo: t.cargo || 'Mecánico',
          correo: t.correo || '',
          acceso: t.acceso || 'Mecánico',
          estado: nuevoEstado
        })
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setAvisoError(
          data.error ||
            `No se pudo ${nuevoEstado === 'Inactivo' ? 'desactivar' : 'activar'} al trabajador.`
        )
        return
      }
      await cargarDatos()
    } catch {
      setAvisoError('No se pudo conectar con el servidor.')
    } finally {
      setCambiandoEstadoId(null)
    }
  }

  const totalTrabajadores = trabajadores.length
  const activosCount = trabajadores.filter(
    (t) => String(t.estado || (t.activo === false ? 'Inactivo' : 'Activo')).toLowerCase() === 'activo'
  ).length
  const inactivosCount = trabajadores.filter(
    (t) => String(t.estado || (t.activo === false ? 'Inactivo' : 'Activo')).toLowerCase() === 'inactivo'
  ).length

  const filtrados = trabajadores.filter((t) => {
    const q = busqueda.trim().toLowerCase()
    if (!q) return true
    return (
      String(t.nombre || '').toLowerCase().includes(q) ||
      String(t.rut || '').toLowerCase().includes(q) ||
      (pareceBusquedaRut(q) && limpiarRut(t.rut).includes(limpiarRut(q))) ||
      String(t.cargo || '').toLowerCase().includes(q) ||
      String(t.correo || '').toLowerCase().includes(q)
    )
  })

  const inputStyle = {
    width: '100%',
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid var(--border-color)',
    fontSize: '14px',
    fontFamily: 'inherit',
    color: 'var(--text-main)',
    backgroundColor: 'var(--bg-card)',
    boxSizing: 'border-box'
  }

  const renderModal = () => {
    if (!mostrarModal) return null

    const usaClaveAuto = !editandoId && requiereClaveAutomatica(form.acceso)

    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px',
          zIndex: 1000
        }}
      >
        <div
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '12px',
            padding: '24px',
            width: '100%',
            maxWidth: '520px',
            boxShadow: '0 10px 25px rgba(0, 0, 0, 0.2)'
          }}
        >
          <h3 style={{ margin: '0 0 18px 0', fontSize: '18px', color: 'var(--text-main)' }}>
            {editandoId ? 'Editar trabajador' : 'Nuevo trabajador'}
          </h3>

          <form onSubmit={guardarTrabajador}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontSize: '13px', fontWeight: '600', display: 'block', marginBottom: '6px' }}>
                  Nombre completo
                </label>
                <input
                  type="text"
                  required
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                  placeholder="Ej: Juan Pérez"
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ fontSize: '13px', fontWeight: '600', display: 'block', marginBottom: '6px' }}>
                  RUT
                </label>
                <input
                  type="text"
                  required
                  value={form.rut}
                  onChange={(e) => setForm({ ...form, rut: formatearRut(e.target.value) })}
                  maxLength={12}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Ej: 12.345.678-5"
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ fontSize: '13px', fontWeight: '600', display: 'block', marginBottom: '6px' }}>
                  Cargo
                </label>
                <input
                  type="text"
                  required
                  value={form.cargo}
                  onChange={(e) => setForm({ ...form, cargo: e.target.value })}
                  placeholder="Ej: Mecánico"
                  style={inputStyle}
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontSize: '13px', fontWeight: '600', display: 'block', marginBottom: '6px' }}>
                  Correo electrónico
                </label>
                <input
                  type="email"
                  value={form.correo}
                  onChange={(e) => setForm({ ...form, correo: e.target.value })}
                  placeholder="Ej: trabajador@taller.cl"
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ fontSize: '13px', fontWeight: '600', display: 'block', marginBottom: '6px' }}>
                  Estado
                </label>
                <select
                  value={form.estado}
                  onChange={(e) => setForm({ ...form, estado: e.target.value })}
                  style={inputStyle}
                >
                  <option value="Activo">Activo</option>
                  <option value="Inactivo">Inactivo</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '13px', fontWeight: '600', display: 'block', marginBottom: '6px' }}>
                  Acceso
                </label>
                <select
                  value={form.acceso}
                  onChange={(e) => manejarCambioAcceso(e.target.value)}
                  style={inputStyle}
                >
                  <option value="Administrador">Administrador</option>
                  <option value="Mecánico">Mecánico</option>
                  <option value="Recepción">Recepción</option>
                </select>
              </div>

              {usaClaveAuto && (
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ fontSize: '13px', fontWeight: '600', display: 'block', marginBottom: '6px' }}>
                    Contraseña inicial (generada automáticamente)
                  </label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="text"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      style={{ ...inputStyle, fontWeight: '600' }}
                    />
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, password: generarClaveSimple() }))}
                      style={{
                        padding: '0 12px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'transparent',
                        color: 'var(--text-main)',
                        fontSize: '12px',
                        fontWeight: '600',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      Generar otra
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
              <button
                type="button"
                onClick={() => {
                  setMostrarModal(false)
                  setEditandoId(null)
                }}
                style={{
                  padding: '9px 16px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'transparent',
                  color: 'var(--text-main)',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardando}
                style={{
                  padding: '9px 18px',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: guardando ? 'not-allowed' : 'pointer'
                }}
              >
                {guardando ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </form>
        </div>
      </div>
    )
  }

  // --- VISTA: HISTORIAL DE TRABAJADORES ---
  if (seccionActiva === 'historial') {
    const trabajadorActual = trabajadores.find(
      (t) => String(t.id_mecanico ?? t.id_trabajador ?? t.id) === String(trabajadorSeleccionadoId)
    )

    const ordenesAsignadas = trabajadorActual
      ? ordenes.filter((o) => {
          const nombreTrab = String(trabajadorActual.nombre || '').trim().toLowerCase()
          const idTrab = String(trabajadorActual.id_mecanico ?? trabajadorActual.id_trabajador ?? trabajadorActual.id ?? '')
          const idsEnOrden = [
            o.id_mecanico,
            o.id_trabajador,
            o.mecanico_id,
            ...(Array.isArray(o.mecanicos) ? o.mecanicos.map((m) => m?.id_mecanico ?? m?.id) : [])
          ]
            .filter((v) => v !== undefined && v !== null && v !== '')
            .map(String)

          const nombresEnOrden = [
            o.mecanico,
            o.nombre_mecanico,
            o.responsable,
            ...(Array.isArray(o.mecanicos) ? o.mecanicos.map((m) => m?.nombre) : [])
          ]
            .filter(Boolean)
            .map((s) => String(s).trim().toLowerCase())

          return (idTrab && idsEnOrden.includes(idTrab)) || (nombreTrab && nombresEnOrden.includes(nombreTrab))
        })
      : []

    const eventosTrabajador = trabajadorActual
      ? historialEventos.filter((h) => {
          const idTrab = String(trabajadorActual.id_mecanico ?? trabajadorActual.id_trabajador ?? trabajadorActual.id ?? '')
          const nombreTrab = String(trabajadorActual.nombre || '').trim().toLowerCase()
          const idHist = String(h.id_mecanico ?? h.id_trabajador ?? '')
          const nomHist = String(h.mecanico ?? h.nombre ?? '').trim().toLowerCase()
          return (idTrab && idHist === idTrab) || (nombreTrab && nomHist === nombreTrab)
        })
      : []

    const mensajeErrorHistorial = avisoError
      ? avisoError === 'Error del servidor (404)'
        ? 'No se pudo cargar el personal.'
        : avisoError
      : ''

    return (
      <>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '16px',
            flexWrap: 'wrap',
            marginBottom: '20px'
          }}
        >
          <div>
            <h2 style={{ margin: '0 0 6px 0', fontSize: '28px', fontWeight: '700', color: 'var(--text-main)' }}>
              Historial de trabajadores
            </h2>
            <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-muted)' }}>
              Consulta las órdenes de trabajo asociadas a cada mecánico.
            </p>
          </div>

          <button
            type="button"
            onClick={cargarDatos}
            style={{
              backgroundColor: 'var(--bg-card)',
              color: 'var(--text-main)',
              border: '1px solid var(--border-color)',
              padding: '9px 16px',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <RefreshCw size={15} />
            <span>Actualizar</span>
          </button>
        </div>

        {mensajeErrorHistorial && (
          <div
            style={{
              backgroundColor: '#fef2f2',
              color: '#dc2626',
              border: '1px solid #fecaca',
              padding: '12px 16px',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: '500',
              marginBottom: '20px'
            }}
          >
            {mensajeErrorHistorial}
          </div>
        )}

        <div
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '12px',
            padding: '22px 24px',
            marginBottom: '20px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.06)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
            <Users size={18} color="#2563eb" />
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '700', color: 'var(--text-main)' }}>
              Consultar historial
            </h3>
          </div>

          <label
            style={{
              display: 'block',
              fontSize: '13px',
              fontWeight: '600',
              color: 'var(--text-main)',
              marginBottom: '8px'
            }}
          >
            Seleccionar trabajador
          </label>

          <select
            value={trabajadorSeleccionadoId}
            onChange={(e) => setTrabajadorSeleccionadoId(e.target.value)}
            style={{
              ...inputStyle,
              maxWidth: '460px',
              border: '1px solid #1e293b',
              fontWeight: '500'
            }}
          >
            <option value="">Selecciona un trabajador...</option>
            {trabajadores.map((t, i) => {
              const idVal = t.id_mecanico ?? t.id_trabajador ?? t.id ?? i
              return (
                <option key={idVal} value={idVal}>
                  {t.nombre} {t.cargo ? `(${t.cargo})` : ''}
                </option>
              )
            })}
          </select>
        </div>

        <div
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '12px',
            padding: trabajadorActual ? '24px' : '56px 24px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
            textAlign: trabajadorActual ? 'left' : 'center'
          }}
        >
          {!trabajadorActual ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px', color: '#94a3b8' }}>
                <History size={28} />
              </div>
              <div style={{ fontSize: '16px', fontWeight: '700', color: 'var(--text-main)', marginBottom: '6px' }}>
                Selecciona un trabajador
              </div>
              <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                Podrás consultar su información y las órdenes de trabajo que tiene asignadas.
              </div>
            </>
          ) : (
            <>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '12px',
                  paddingBottom: '16px',
                  marginBottom: '20px',
                  borderBottom: '1px solid var(--border-color)'
                }}
              >
                <div>
                  <h3 style={{ margin: '0 0 4px 0', fontSize: '18px', fontWeight: '700', color: 'var(--text-main)' }}>
                    {trabajadorActual.nombre}
                  </h3>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                    RUT: {trabajadorActual.rut ? mostrarRut(trabajadorActual.rut) : '-'} · Cargo: {trabajadorActual.cargo || '-'} · Estado: {trabajadorActual.estado || (trabajadorActual.activo === false ? 'Inactivo' : 'Activo')}
                  </div>
                </div>
                <span
                  style={{
                    backgroundColor: '#eff6ff',
                    color: '#1d4ed8',
                    padding: '5px 12px',
                    borderRadius: '999px',
                    fontSize: '12px',
                    fontWeight: '600'
                  }}
                >
                  {ordenesAsignadas.length} {ordenesAsignadas.length === 1 ? 'orden asignada' : 'órdenes asignadas'}
                </span>
              </div>

              <h4 style={{ margin: '0 0 12px 0', fontSize: '15px', fontWeight: '700', color: 'var(--text-main)' }}>
                Órdenes de trabajo asociadas
              </h4>

              {ordenesAsignadas.length > 0 ? (
                <div className="table-responsive" style={{ marginBottom: eventosTrabajador.length > 0 ? '24px' : 0 }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '13px' }}>
                        <th style={{ padding: '10px 8px' }}>OT</th>
                        <th style={{ padding: '10px 8px' }}>Patente</th>
                        <th style={{ padding: '10px 8px' }}>Servicio / Trabajo</th>
                        <th style={{ padding: '10px 8px' }}>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ordenesAsignadas.map((o, idx) => (
                        <tr key={o.id_ot || o.id_orden || o.id || idx} style={{ borderBottom: '1px solid var(--border-color)', fontSize: '14px' }}>
                          <td style={{ padding: '12px 8px', fontWeight: '600' }}>#{o.id_ot || o.id_orden || o.id || idx + 1}</td>
                          <td style={{ padding: '12px 8px' }}>{o.patente || o.vehiculo_patente || '-'}</td>
                          <td style={{ padding: '12px 8px' }}>{o.diagnostico || o.detalle || o.servicio || o.descripcion || '-'}</td>
                          <td style={{ padding: '12px 8px' }}>{o.estado || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-muted)' }}>
                  Este trabajador no tiene órdenes de trabajo asignadas actualmente.
                </p>
              )}

              {eventosTrabajador.length > 0 && (
                <>
                  <h4 style={{ margin: '0 0 12px 0', fontSize: '15px', fontWeight: '700', color: 'var(--text-main)' }}>
                    Registro de actividad
                  </h4>
                  <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', color: 'var(--text-muted)' }}>
                    {eventosTrabajador.map((ev, i) => (
                      <li key={ev.id_historial || i} style={{ marginBottom: '6px' }}>
                        <strong style={{ color: 'var(--text-main)' }}>{ev.evento}</strong> — {ev.detalle || ''}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </div>
      </>
    )
  }

  // --- VISTA POR DEFECTO: TRABAJADORES REGISTRADOS ---
  return (
    <>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '16px',
          flexWrap: 'wrap',
          marginBottom: '20px'
        }}
      >
        <div>
          <h2 style={{ margin: '0 0 6px 0', fontSize: '28px', fontWeight: '700', color: 'var(--text-main)' }}>
            Gestión de Personal
          </h2>
          <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-muted)' }}>
            Administración de trabajadores del taller
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            onClick={cargarDatos}
            style={{
              backgroundColor: 'var(--bg-card)',
              color: 'var(--text-main)',
              border: '1px solid var(--border-color)',
              padding: '9px 16px',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <RefreshCw size={15} />
            <span>Actualizar</span>
          </button>

          <button
            type="button"
            onClick={abrirNuevo}
            style={{
              backgroundColor: '#2563eb',
              color: '#ffffff',
              border: 'none',
              padding: '9px 18px',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <UserPlus size={15} />
            <span>Nuevo trabajador</span>
          </button>
        </div>
      </div>

      {credencialGenerada && (
        <div
          style={{
            backgroundColor: '#eff6ff',
            color: '#1e3a8a',
            border: '1px solid #bfdbfe',
            padding: '14px 16px',
            borderRadius: '10px',
            fontSize: '13px',
            marginBottom: '20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <KeyRound size={17} color="#2563eb" />
            <span>
              Contraseña generada para <strong>{credencialGenerada.nombre}</strong> ({credencialGenerada.acceso}):{' '}
              <strong style={{ fontSize: '14px' }}>{credencialGenerada.password}</strong>
              {credencialGenerada.correo ? ` · Correo: ${credencialGenerada.correo}` : ''}
            </span>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={copiarCredencial}
              style={{
                backgroundColor: '#2563eb',
                color: '#ffffff',
                border: 'none',
                padding: '6px 12px',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: '600',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              {copiado ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiado ? 'Copiada' : 'Copiar'}</span>
            </button>
            <button
              type="button"
              onClick={() => setCredencialGenerada(null)}
              style={{
                backgroundColor: 'transparent',
                color: '#1e3a8a',
                border: '1px solid #93c5fd',
                padding: '6px 10px',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: '600',
                cursor: 'pointer'
              }}
            >
              Listo
            </button>
          </div>
        </div>
      )}

      {avisoError && (
        <div
          style={{
            backgroundColor: '#fef2f2',
            color: '#dc2626',
            border: '1px solid #fecaca',
            padding: '12px 16px',
            borderRadius: '8px',
            fontSize: '13px',
            fontWeight: '500',
            marginBottom: '20px'
          }}
        >
          {avisoError}
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '18px',
          marginBottom: '24px'
        }}
      >
        <div
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '12px',
            padding: '20px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.06)'
          }}
        >
          <div style={{ marginBottom: '12px' }}>
            <Users size={20} color="#2563eb" />
          </div>
          <div style={{ fontSize: '28px', fontWeight: '700', color: 'var(--text-main)', lineHeight: 1.2 }}>
            {totalTrabajadores}
          </div>
          <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '6px' }}>
            Total trabajadores
          </div>
        </div>

        <div
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '12px',
            padding: '20px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.06)'
          }}
        >
          <div style={{ marginBottom: '12px' }}>
            <UserCheck size={20} color="#16a34a" />
          </div>
          <div style={{ fontSize: '28px', fontWeight: '700', color: 'var(--text-main)', lineHeight: 1.2 }}>
            {activosCount}
          </div>
          <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '6px' }}>
            Trabajadores activos
          </div>
        </div>

        <div
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '12px',
            padding: '20px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.06)'
          }}
        >
          <div style={{ marginBottom: '12px' }}>
            <UserX size={20} color="#dc2626" />
          </div>
          <div style={{ fontSize: '28px', fontWeight: '700', color: 'var(--text-main)', lineHeight: 1.2 }}>
            {inactivosCount}
          </div>
          <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '6px' }}>
            Trabajadores inactivos
          </div>
        </div>
      </div>

      <div
        style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '12px',
          padding: '24px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.06)'
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
            marginBottom: '22px'
          }}
        >
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '700', color: 'var(--text-main)' }}>
            Trabajadores registrados
          </h3>

          <div style={{ position: 'relative', minWidth: '250px' }}>
            <Search
              size={15}
              color="#94a3b8"
              style={{
                position: 'absolute',
                left: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                pointerEvents: 'none'
              }}
            />
            <input
              type="text"
              placeholder="Buscar trabajador..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              style={{ ...inputStyle, paddingLeft: '36px' }}
            />
          </div>
        </div>

        {cargando ? (
          <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '14px' }}>
            Cargando trabajadores...
          </p>
        ) : (
          <div className="table-responsive">
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr
                  style={{
                    borderBottom: '1px solid var(--border-color)',
                    color: 'var(--text-muted)',
                    fontSize: '13px'
                  }}
                >
                  <th style={{ padding: '12px 10px', fontWeight: '700' }}>Nombre</th>
                  <th style={{ padding: '12px 10px', fontWeight: '700' }}>RUT</th>
                  <th style={{ padding: '12px 10px', fontWeight: '700' }}>Cargo</th>
                  <th style={{ padding: '12px 10px', fontWeight: '700' }}>Correo</th>
                  <th style={{ padding: '12px 10px', fontWeight: '700' }}>Estado</th>
                  <th style={{ padding: '12px 10px', fontWeight: '700' }}>Acceso</th>
                  <th style={{ padding: '12px 10px', fontWeight: '700', width: '140px' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.length > 0 ? (
                  filtrados.map((t, idx) => {
                    const idVal = t.id_mecanico ?? t.id_trabajador ?? t.id ?? idx
                    const estadoTexto = t.estado || (t.activo === false ? 'Inactivo' : 'Activo')
                    const esActivo = String(estadoTexto).toLowerCase() === 'activo'
                    return (
                      <tr
                        key={idVal}
                        style={{ borderBottom: '1px solid var(--border-color)', fontSize: '14px' }}
                      >
                        <td style={{ padding: '14px 10px', fontWeight: '600', color: 'var(--text-main)' }}>
                          {t.nombre}
                        </td>
                        <td style={{ padding: '14px 10px', color: 'var(--text-muted)' }}>
                          {t.rut ? mostrarRut(t.rut) : '-'}
                        </td>
                        <td style={{ padding: '14px 10px', color: 'var(--text-main)' }}>
                          {t.cargo || '-'}
                        </td>
                        <td style={{ padding: '14px 10px', color: 'var(--text-muted)' }}>
                          {t.correo || '-'}
                        </td>
                        <td style={{ padding: '14px 10px' }}>
                          <span
                            style={{
                              backgroundColor: esActivo ? '#dcfce7' : '#fee2e2',
                              color: esActivo ? '#166534' : '#991b1b',
                              padding: '4px 10px',
                              borderRadius: '999px',
                              fontSize: '12px',
                              fontWeight: '600'
                            }}
                          >
                            {estadoTexto}
                          </span>
                        </td>
                        <td style={{ padding: '14px 10px', color: 'var(--text-muted)' }}>
                          {t.acceso || 'Mecánico'}
                        </td>
                        <td style={{ padding: '14px 10px' }}>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button
                              type="button"
                              onClick={() => abrirEditar(t)}
                              style={{
                                backgroundColor: 'transparent',
                                border: '1px solid var(--border-color)',
                                color: 'var(--text-main)',
                                padding: '5px 10px',
                                borderRadius: '6px',
                                fontSize: '12px',
                                fontWeight: '500',
                                cursor: 'pointer'
                              }}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              disabled={cambiandoEstadoId === idVal}
                              onClick={() =>
                                cambiarEstadoTrabajador(t, idVal, esActivo ? 'Inactivo' : 'Activo')
                              }
                              style={{
                                backgroundColor: esActivo ? '#fffbeb' : '#ecfdf5',
                                border: `1px solid ${esActivo ? '#fde68a' : '#a7f3d0'}`,
                                color: esActivo ? '#b45309' : '#047857',
                                padding: '5px 10px',
                                borderRadius: '6px',
                                fontSize: '12px',
                                fontWeight: '600',
                                cursor: cambiandoEstadoId === idVal ? 'not-allowed' : 'pointer',
                                opacity: cambiandoEstadoId === idVal ? 0.6 : 1
                              }}
                            >
                              {cambiandoEstadoId === idVal ? '...' : esActivo ? 'Desactivar' : 'Activar'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                ) : (
                  <tr>
                    <td
                      colSpan="7"
                      style={{
                        padding: '44px 12px',
                        textAlign: 'center',
                        color: 'var(--text-muted)',
                        fontSize: '14px'
                      }}
                    >
                      No se encontraron trabajadores.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {renderModal()}
    </>
  )
}