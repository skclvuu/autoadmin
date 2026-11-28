import { useState, useEffect } from 'react'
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

function tienePermisoModulo(rol, nombreModulo) {
  const rolNormalizado = String(rol || '').trim().toLowerCase()
  const permitidos = MODULOS_POR_ROL[rolNormalizado] || MODULOS_POR_ROL.administrador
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

  const [vistaActual, setVistaActual] = useState(() => {
    return localStorage.getItem('vistaAutoAdmin') || null
  })

  const [opcionLateralActiva, setOpcionLateralActiva] = useState(() => {
    const vistaGuardada = localStorage.getItem('vistaAutoAdmin')
    return vistaGuardada ? (OPCION_INICIAL_POR_MODULO[vistaGuardada] || '') : ''
  })

  const [stockCriticoAlerta, setStockCriticoAlerta] = useState([])
  const [mostrarAlertaStock, setMostrarAlertaStock] = useState(false)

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

  useEffect(() => {
    if (!user) return

    window.history.replaceState({ vista: vistaActual }, '')

    const manejarRetroceso = (event) => {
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
    setUser(null)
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

  if (!user) {
    return (
      <Login
        onLoginSuccess={(usuarioLogueado) => {
          setVistaActual(null)
          setUser(usuarioLogueado)
        }}
      />
    )
  }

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
        {vistaActual === 'Clientes' && <Clientes seccionActiva={opcionLateralActiva} />}
        {vistaActual === 'Vehículos' && <Vehiculos seccionActiva={opcionLateralActiva} />}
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

      {/* Notificación Flotante (Toast) de Stock Crítico */}
      {mostrarAlertaStock && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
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