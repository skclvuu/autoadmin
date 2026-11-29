import './authFetch'
import { useState, useEffect, useRef } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import MenuInicio from './components/MenuInicio'
import MenuLateralModulo from './components/MenuLateralModulo'
import Dashboard from './components/Dashboard'
import Clientes from './components/Clientes'
import Vehiculos from './components/Vehiculos'
import OrdenesTrabajo from './components/OrdenesTrabajo'
import Cotizaciones from './components/Cotizaciones'
import ConsultaPatente from './components/ConsultaPatente'
import Inventario from './components/Inventario'
import Login from './components/Login'
import Trabajadores from './components/Trabajadores'
import ChatbotAdministrativo from './components/ChatbotAdministrativo'
import LandingSeguimiento from './components/LandingSeguimiento'

const MODULOS_POR_ROL = {
  administrador: [
    'Panel principal',
    'Clientes',
    'Vehículos',
    'Órdenes de trabajo',
    'Inventario',
    'Cotizaciones',
    'Consulta por patente',
    'Gestión de Personal'
  ],
  secretaria: [
    'Panel principal',
    'Clientes',
    'Vehículos',
    'Órdenes de trabajo',
    'Inventario',
    'Cotizaciones',
    'Consulta por patente'
  ]
}

// Primera opción que se selecciona por defecto al entrar a cada módulo
const OPCION_INICIAL_POR_MODULO = {
  'Panel principal': 'resumen',
  'Clientes': 'directorio',
  'Vehículos': 'registro',
  'Órdenes de trabajo': 'gestionar',
  'Inventario': 'gestion',
  'Cotizaciones': 'nueva',
  'Consulta por patente': 'consultar',
  'Gestión de Personal': 'registrados'
}

// Roles en la base de datos: Administrador, Mecánico, Recepción.
// Mecánico y Recepción usan por ahora la lista "secretaria"; si quieres restringir
// al mecánico, crea una lista propia y apunta el alias hacia ella.
const ALIAS_ROL = { recepcion: 'secretaria', mecanico: 'secretaria' }

function tienePermisoModulo(rol, nombreModulo) {
  const base = String(rol || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // quita tildes: Mecánico -> mecanico
  const clave = ALIAS_ROL[base] || base
  // Rol desconocido => permisos mínimos (antes recibía los del administrador)
  const permitidos = MODULOS_POR_ROL[clave] || MODULOS_POR_ROL.secretaria
  return permitidos.includes(nombreModulo)
}

function App() {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('user')
      return savedUser ? JSON.parse(savedUser) : null
    } catch {
      return null
    }
  })

  // false = se ve la página pública de seguimiento; true = se ve el login del personal
  const [mostrarLogin, setMostrarLogin] = useState(false)

  const [vistaActual, setVistaActual] = useState(() => {
    return localStorage.getItem('vistaAutoAdmin') || null
  })

  const [opcionLateralActiva, setOpcionLateralActiva] = useState(() => {
    const vistaGuardada = localStorage.getItem('vistaAutoAdmin')
    return vistaGuardada ? (OPCION_INICIAL_POR_MODULO[vistaGuardada] || '') : ''
  })

  // Control del botón "atrás" del navegador (ver efectos más abajo)
  const proteccionAtrasRef = useRef(false)
  const reforzadoRef = useRef(false)
  const vistaRef = useRef(null)
  vistaRef.current = vistaActual

  const [stockCriticoAlerta, setStockCriticoAlerta] = useState([])
  const [mostrarAlertaStock, setMostrarAlertaStock] = useState(false)
  const [clienteParaVehiculo, setClienteParaVehiculo] = useState(null)

  useEffect(() => {
    if (!user) {
      setVistaActual(null)
      return
    }
    if (vistaActual && !tienePermisoModulo(user.rol, vistaActual)) {
      setVistaActual(null)
    }
  }, [user, vistaActual])

  useEffect(() => {
    if (vistaActual) {
      localStorage.setItem('vistaAutoAdmin', vistaActual)
      setOpcionLateralActiva(OPCION_INICIAL_POR_MODULO[vistaActual] || '')
    } else {
      localStorage.removeItem('vistaAutoAdmin')
      setOpcionLateralActiva('')
    }
  }, [vistaActual])

  // SIN SESIÓN: el botón "atrás" desde el login vuelve a la página pública
  useEffect(() => {
    if (user) return

    const manejarRetrocesoPublico = (event) => {
      setMostrarLogin(event.state?.login === true)
    }

    window.addEventListener('popstate', manejarRetrocesoPublico)
    return () => window.removeEventListener('popstate', manejarRetrocesoPublico)
  }, [user])

  // CON SESIÓN: deja una entrada "tope" en el historial para que el botón "atrás"
  // desde el menú de inicio no saque al usuario de la aplicación.
  // Los navegadores (Chrome/Edge) se saltan las entradas creadas sin interacción del
  // usuario, por eso se refuerza otra vez en el primer clic o tecla.
  useEffect(() => {
    if (!user) {
      proteccionAtrasRef.current = false
      reforzadoRef.current = false
      return
    }

    if (!proteccionAtrasRef.current) {
      proteccionAtrasRef.current = true
      window.history.replaceState({ tope: true }, '')
      window.history.pushState({ vista: vistaRef.current }, '')
    }

    const quitarEscuchas = () => {
      window.removeEventListener('pointerdown', reforzar, true)
      window.removeEventListener('keydown', reforzar, true)
    }

    function reforzar() {
      quitarEscuchas()
      if (reforzadoRef.current) return
      reforzadoRef.current = true
      if (window.history.state?.tope) return
      window.history.replaceState({ tope: true }, '')
      window.history.pushState({ vista: vistaRef.current }, '')
    }

    if (!reforzadoRef.current) {
      window.addEventListener('pointerdown', reforzar, true)
      window.addEventListener('keydown', reforzar, true)
    }

    return quitarEscuchas
  }, [user])

  useEffect(() => {
    if (!user) return

    window.history.replaceState({ vista: vistaActual }, '')

    const manejarRetroceso = (event) => {
      // Llegó al tope del historial: se queda en el menú de inicio
      if (event.state?.tope) {
        if (vistaRef.current) {
          // venía de un módulo (p. ej. tras recargar): mostrar el menú
          window.history.pushState({ vista: null }, '')
          setVistaActual(null)
        } else {
          // ya estaba en el menú: avanzar de vuelta, sin sacar al usuario de la app
          window.history.go(1)
        }
        return
      }

      if (event.state && 'vista' in event.state) {
        const destino = event.state.vista
        if (!destino || tienePermisoModulo(user.rol, destino)) {
          setVistaActual(destino)
        } else {
          setVistaActual(null)
        }
      }
    }

    window.addEventListener('popstate', manejarRetroceso)
    return () => window.removeEventListener('popstate', manejarRetroceso)
  }, [user, vistaActual])

  useEffect(() => {
    if (!user) return
    if (!tienePermisoModulo(user.rol, 'Inventario')) return
    if (sessionStorage.getItem('alertaStockVista') === 'true') return

    const verificarStockCritico = async () => {
      try {
        const res = await fetch('/api/inventario')
        if (!res.ok) return
        const data = await res.json()
        if (!Array.isArray(data)) return

        const criticos = data.filter(item => Number(item.stock) <= Number(item.min))
        if (criticos.length > 0) {
          setStockCriticoAlerta(criticos)
          setMostrarAlertaStock(true)
          sessionStorage.setItem('alertaStockVista', 'true')
        }
      } catch (error) {
        console.error('Error verificando stock crítico:', error)
      }
    }

    verificarStockCritico()
  }, [user])

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    localStorage.removeItem('vistaAutoAdmin')
    sessionStorage.removeItem('alertaStockVista')
    setMostrarAlertaStock(false)
    setVistaActual(null)
    setMostrarLogin(false) // al cerrar sesión se vuelve a la página pública
    setUser(null)
  }

  const abrirLogin = () => {
    window.history.pushState({ login: true }, '')
    setMostrarLogin(true)
  }

  const cerrarLogin = () => {
    if (window.history.state?.login) {
      window.history.back() // el evento popstate oculta el login
    } else {
      setMostrarLogin(false)
    }
  }

  const seleccionarVista = (nombre) => {
    if (!nombre) {
      if (vistaActual !== null) {
        window.history.pushState({ vista: null }, '')
        setVistaActual(null)
      }
      return
    }

    if (!tienePermisoModulo(user?.rol, nombre)) {
      return
    }

    if (nombre !== vistaActual) {
      window.history.pushState({ vista: nombre }, '')
      setVistaActual(nombre)
    }
  }

  // Desde Clientes: ir a Vehículos con el cliente recién guardado ya elegido
  const irAVehiculosConCliente = (cliente) => {
    setClienteParaVehiculo(cliente?.id_cliente ?? null)
    seleccionarVista('Vehículos')
  }

  // ---------- SIN SESIÓN ----------
  if (!user) {
    // Login del personal (se abre desde "Acceso personal")
    if (mostrarLogin) {
      return (
        <Login
          onVolver={cerrarLogin}
          onLoginSuccess={(usuarioLogueado) => {
            setVistaActual(null)
            setMostrarLogin(false)
            setUser(usuarioLogueado)
          }}
        />
      )
    }

    // Página pública: presentación + seguimiento por patente
    return <LandingSeguimiento onIniciarSesion={abrirLogin} />
  }

  // ---------- CON SESIÓN ----------
  if (!vistaActual) {
    return (
      <>
        <MenuInicio
          user={user}
          onSeleccionarModulo={seleccionarVista}
          onCerrarSesion={handleLogout}
        />
        <ChatbotAdministrativo user={user} />
      </>
    )
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', width: '100%' }}>
      {/* Menú lateral dinámico según el módulo */}
      <MenuLateralModulo
        modulo={vistaActual}
        opcionActiva={opcionLateralActiva}
        onSeleccionarOpcion={setOpcionLateralActiva}
        onVolverInicio={() => seleccionarVista(null)}
      />

      {/* Contenido del módulo */}
      <main className="main-content" style={{ flex: 1, minWidth: 0 }}>
        {vistaActual === 'Panel principal' && (
          <Dashboard setVistaActual={seleccionarVista} seccionActiva={opcionLateralActiva} />
        )}
        {vistaActual === 'Clientes' && (
          <Clientes
            seccionActiva={opcionLateralActiva}
            onIrAVehiculos={irAVehiculosConCliente}
          />
        )}
        {vistaActual === 'Vehículos' && (
          <Vehiculos
            seccionActiva={opcionLateralActiva}
            clienteInicialId={clienteParaVehiculo}
            onClienteInicialUsado={() => setClienteParaVehiculo(null)}
          />
        )}
        {vistaActual === 'Órdenes de trabajo' && (
          <OrdenesTrabajo seccionActiva={opcionLateralActiva} />
        )}
        {vistaActual === 'Cotizaciones' && (
          <Cotizaciones seccionActiva={opcionLateralActiva} />
        )}
        {vistaActual === 'Consulta por patente' && (
          <ConsultaPatente
            seccionActiva={opcionLateralActiva}
            onCambiarSeccion={setOpcionLateralActiva}
          />
        )}
        {vistaActual === 'Inventario' && <Inventario seccionActiva={opcionLateralActiva} />}
        {vistaActual === 'Gestión de Personal' && (
          <Trabajadores seccionActiva={opcionLateralActiva} />
        )}
      </main>

      <ChatbotAdministrativo user={user} />

      {/* Notificación flotante (toast) de stock crítico */}
      {mostrarAlertaStock && (
        <div
          style={{
            position: 'fixed',
            top: '24px',
            right: '24px',
            width: 'calc(100% - 32px)',
            maxWidth: '370px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid #fecaca',
            borderLeft: '4px solid #dc2626',
            borderRadius: '12px',
            padding: '16px',
            boxShadow: '0 12px 28px rgba(15, 23, 42, 0.18)',
            zIndex: 1100
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', marginBottom: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                backgroundColor: '#fee2e2',
                color: '#dc2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                <AlertTriangle size={18} />
              </div>
              <div>
                <div style={{ fontWeight: '700', fontSize: '14px', color: 'var(--text-main)' }}>
                  Stock crítico detectado
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  {stockCriticoAlerta.length} {stockCriticoAlerta.length === 1 ? 'repuesto bajo' : 'repuestos bajo'} el mínimo
                </div>
              </div>
            </div>

            <button
              onClick={() => setMostrarAlertaStock(false)}
              aria-label="Cerrar alerta"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                padding: '2px',
                display: 'flex'
              }}
            >
              <X size={18} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '12px' }}>
            {stockCriticoAlerta.slice(0, 3).map((item, idx) => (
              <div
                key={item.id_repuesto || idx}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '12px',
                  padding: '6px 10px',
                  borderRadius: '6px',
                  backgroundColor: '#fef2f2',
                  color: '#991b1b'
                }}
              >
                <span style={{ fontWeight: '600', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginRight: '8px' }}>
                  {item.nombre}
                </span>
                <span style={{ fontWeight: '700', whiteSpace: 'nowrap' }}>
                  {item.stock} / {item.min}
                </span>
              </div>
            ))}
            {stockCriticoAlerta.length > 3 && (
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', textAlign: 'right' }}>
                +{stockCriticoAlerta.length - 3} repuestos más
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button
              onClick={() => setMostrarAlertaStock(false)}
              style={{
                backgroundColor: 'transparent',
                border: '1px solid var(--border-color)',
                color: 'var(--text-main)',
                padding: '6px 12px',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: '600',
                cursor: 'pointer'
              }}
            >
              Cerrar
            </button>
            <button
              onClick={() => {
                setMostrarAlertaStock(false)
                seleccionarVista('Inventario')
              }}
              style={{
                backgroundColor: '#dc2626',
                border: 'none',
                color: 'white',
                padding: '6px 12px',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: '600',
                cursor: 'pointer'
              }}
            >
              Ver inventario
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
