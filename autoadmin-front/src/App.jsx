import './authFetch'
import { useState, useEffect, useRef } from 'react'
import { AlertTriangle, X, Moon, Sun, MessageCircle, HelpCircle } from 'lucide-react'
import MenuInicio from './components/MenuInicio'
import MenuLateralModulo from './components/MenuLateralModulo'
import Dashboard from './components/Dashboard'
import Clientes from './components/Clientes'
import Vehiculos from './components/Vehiculos'
import OrdenesTrabajo from './components/OrdenesTrabajo'
import Cotizaciones from './components/Cotizaciones'
import Inventario from './components/Inventario'
import Login from './components/Login'
import Trabajadores from './components/Trabajadores'
import Reportes from './components/Reportes'
import ChatbotAdministrativo from './components/ChatbotAdministrativo'
import LandingSeguimiento from './components/LandingSeguimiento'
import ConfiguracionTaller from './components/ConfiguracionTaller'
import { useSuscripcion } from './suscripcion/useSuscripcion'
import PlanesContratacion from './suscripcion/PlanesContratacion'
import MiSuscripcion from './suscripcion/MiSuscripcion'
import { BannerPrueba, FuncionExclusiva, PantallaSinSuscripcion, AvisoLimite } from './suscripcion/avisos'
import { iniciarTutorial, cerrarTutorial } from './tutorial'
import { construirPasosTutorial } from './tutorialPasos'

const MODULOS_POR_ROL = {
  administrador: [
    'Panel principal',
    'Clientes',
    'Vehículos',
    'Órdenes de trabajo',
    'Inventario',
    'Cotizaciones',
    'Reportes',
    'Gestión de Personal',
    'Mi taller'
  ],
  secretaria: [
    'Panel principal',
    'Clientes',
    'Vehículos',
    'Órdenes de trabajo',
    'Inventario',
    'Cotizaciones'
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
  'Reportes': 'ordenes',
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

// Mismo nombre y valores que usa el login/menú de inicio ('claro' | 'oscuro'),
// así la elección se comparte en toda la aplicación.
const CLAVE_TEMA = 'temaMenuAutoAdmin'

function leerTemaGuardado() {
  try {
    // Sin elección guardada, los módulos se ven en claro (como hasta ahora)
    return localStorage.getItem(CLAVE_TEMA) === 'oscuro' ? 'oscuro' : 'claro'
  } catch {
    return 'claro'
  }
}

function App() {
  const [tema, setTema] = useState(leerTemaGuardado)

  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('user')
      return savedUser ? JSON.parse(savedUser) : null
    } catch {
      return null
    }
  })

  // Token de recuperación de contraseña (llega en el enlace del correo: /?reset=TOKEN)
  const [tokenReset] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('reset') || ''
    } catch {
      return ''
    }
  })

  // false = se ve la página pública de seguimiento; true = se ve el login del personal
  const [mostrarLogin, setMostrarLogin] = useState(Boolean(tokenReset))
  const [modoLoginInicial, setModoLoginInicial] = useState(tokenReset ? 'restablecer' : 'login') // 'login' | 'registro' | 'restablecer'

  // La vista actual se guarda por pestaña (sessionStorage): así abrir otra pestaña no cambia esta
  const [vistaActual, setVistaActual] = useState(() => {
    return sessionStorage.getItem('vistaAutoAdmin') || null
  })

  const [opcionLateralActiva, setOpcionLateralActiva] = useState(() => {
    const vistaGuardada = sessionStorage.getItem('vistaAutoAdmin')
    return vistaGuardada ? (OPCION_INICIAL_POR_MODULO[vistaGuardada] || '') : ''
  })

  // Control del botón "atrás" del navegador (ver efectos más abajo)
  const proteccionAtrasRef = useRef(false)
  // Opción a abrir al cambiar de módulo desde el menú lateral (si no, se usa la inicial del módulo)
  const opcionPendienteRef = useRef(null)
  const reforzadoRef = useRef(false)
  const vistaRef = useRef(null)
  vistaRef.current = vistaActual

  const [stockCriticoAlerta, setStockCriticoAlerta] = useState([])
  const [mostrarAlertaStock, setMostrarAlertaStock] = useState(false)
  const [cerrandoAlertaStock, setCerrandoAlertaStock] = useState(false)
  const temporizadorAlertaRef = useRef(null)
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
      sessionStorage.setItem('vistaAutoAdmin', vistaActual)
      const opcionPendiente = opcionPendienteRef.current
      opcionPendienteRef.current = null
      setOpcionLateralActiva(opcionPendiente || OPCION_INICIAL_POR_MODULO[vistaActual] || '')
    } else {
      sessionStorage.removeItem('vistaAutoAdmin')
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

  // Al entrar a un módulo se vuelve a leer el tema guardado (por si se cambió en el menú de inicio)
  useEffect(() => {
    setTema(leerTemaGuardado())
  }, [vistaActual, user])

  // Las variables de modo oscuro de index.css se activan con data-theme="dark"
  // solo dentro de los módulos; las páginas públicas y el login llevan su propio tema.
  useEffect(() => {
    const raiz = document.documentElement
    if (user && vistaActual && tema === 'oscuro') {
      raiz.setAttribute('data-theme', 'dark')
    } else {
      raiz.removeAttribute('data-theme')
    }
    return () => raiz.removeAttribute('data-theme')
  }, [tema, user, vistaActual])

  const alternarTema = () => {
    const nuevo = tema === 'oscuro' ? 'claro' : 'oscuro'
    setTema(nuevo)
    try {
      localStorage.setItem(CLAVE_TEMA, nuevo)
    } catch {
      // Ignorar errores de almacenamiento
    }
  }

  useEffect(() => () => clearTimeout(temporizadorAlertaRef.current), [])

  // Cierra el aviso de stock con una breve animación de salida
  const cerrarAlertaStock = () => {
    if (cerrandoAlertaStock) return
    setCerrandoAlertaStock(true)
    clearTimeout(temporizadorAlertaRef.current)
    temporizadorAlertaRef.current = setTimeout(() => {
      setMostrarAlertaStock(false)
      setCerrandoAlertaStock(false)
    }, 220)
  }

  const handleLogout = () => {
    clearTimeout(temporizadorAlertaRef.current)
    setCerrandoAlertaStock(false)
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    sessionStorage.removeItem('vistaAutoAdmin')
    localStorage.removeItem('vistaAutoAdmin') // clave antigua (versiones anteriores)
    sessionStorage.removeItem('alertaStockVista')
    setMostrarAlertaStock(false)
    setVistaActual(null)
    setMostrarLogin(false) // al cerrar sesión se vuelve a la página pública
    setUser(null)
  }

  const abrirLogin = () => {
    setModoLoginInicial('login')
    window.history.pushState({ login: true }, '')
    setMostrarLogin(true)
  }

  // Desde la página pública, al elegir un plan: abre directamente "Crear cuenta"
  const abrirRegistro = () => {
    setModoLoginInicial('registro')
    window.history.pushState({ login: true }, '')
    setMostrarLogin(true)
  }

  const cerrarLogin = () => {
    if (window.location.search.includes('reset=')) {
      window.history.replaceState({}, '', window.location.pathname)
    }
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

  // Desde el menú lateral jerárquico: ir a una opción de OTRO módulo
  const irAModuloDesdeMenu = (nombre, opcion) => {
    if (!tienePermisoModulo(user?.rol, nombre) || nombre === vistaActual) return
    opcionPendienteRef.current = opcion || null
    seleccionarVista(nombre)
  }

  // Módulos que el rol actual puede ver en el menú lateral
  const modulosVisiblesMenu = Object.keys(OPCION_INICIAL_POR_MODULO).filter((nombre) =>
    tienePermisoModulo(user?.rol, nombre)
  )

  // Desde Clientes: ir a Vehículos con el cliente recién guardado ya elegido
  const irAVehiculosConCliente = (cliente) => {
    setClienteParaVehiculo(cliente?.id_cliente ?? null)
    seleccionarVista('Vehículos')
  }

  // Mismos roles que pueden usar el asistente (ver ChatbotAdministrativo)
  const puedeUsarChatbot = ['administrador', 'secretaria'].includes(
    String(user?.rol || '').trim().toLowerCase()
  )

  // ---------- TUTORIAL GUIADO ----------
  // Navega usando vistaRef (siempre actualizado) para que los pasos del recorrido
  // no dependan de valores viejos de vistaActual.
  const irATutorial = (nombre) => {
    const destino = nombre || null
    if ((vistaRef.current || null) === destino) return
    if (destino && !tienePermisoModulo(user?.rol, destino)) return
    window.history.pushState({ vista: destino }, '')
    setVistaActual(destino)
  }

  const iniciarRecorrido = () => {
    const origen = vistaRef.current || null
    iniciarTutorial(
      construirPasosTutorial({
        modulos: modulosVisiblesMenu,
        irA: irATutorial,
        origen,
        puedeUsarChatbot,
        tieneMiTaller: tienePermisoModulo(user?.rol, 'Mi taller')
      }),
      { alTerminar: () => irATutorial(origen) } // al terminar o salir, vuelve a donde estabas
    )
  }

  // La primera vez que el usuario llega al menú de inicio, se muestra el recorrido una sola vez
  useEffect(() => {
    if (!user || vistaActual) return
    const clave = `autoadmin_tutorial_visto_${user.id_usuario ?? user.id ?? user.rol ?? 'u'}`
    try {
      if (localStorage.getItem(clave)) return
    } catch {
      return
    }
    const temporizador = setTimeout(() => {
      try {
        localStorage.setItem(clave, '1')
      } catch {
        // Ignorar errores de almacenamiento
      }
      iniciarRecorrido()
    }, 1200)
    return () => clearTimeout(temporizador)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, vistaActual])

  // Si se cierra la sesión con el recorrido abierto, se cierra también
  useEffect(() => {
    if (!user) cerrarTutorial()
  }, [user])

  // Suscripción del taller: plan, prueba de 14 días y funciones habilitadas
  const suscripcion = useSuscripcion(user)
  const [mostrarPlanes, setMostrarPlanes] = useState(false) // false, o el motivo por el que se abre

  // ---------- SIN SESIÓN ----------
  if (!user) {
    // Login del personal (se abre desde "Acceso personal")
    if (mostrarLogin) {
      return (
        <Login
          onVolver={cerrarLogin}
          modoInicial={modoLoginInicial}
          tokenInicial={tokenReset}
          onLoginSuccess={(usuarioLogueado) => {
            setVistaActual(null)
            setMostrarLogin(false)
            setUser(usuarioLogueado)
          }}
        />
      )
    }

    // Página pública: presentación + seguimiento por patente
    return <LandingSeguimiento onIniciarSesion={abrirLogin} onElegirPlan={abrirRegistro} />
  }

  // ---------- CON SESIÓN ----------
  // Prueba o plan vencidos: pantalla obligatoria para elegir un plan
  if (suscripcion.cargada && !suscripcion.acceso) {
    return (
      <PantallaSinSuscripcion
        suscripcion={suscripcion}
        esAdmin={tienePermisoModulo(user.rol, 'Mi taller')}
        onCerrarSesion={handleLogout}
      />
    )
  }

  const avisosSuscripcion = (
    <>
      <BannerPrueba
        suscripcion={suscripcion}
        onElegirPlan={() => setMostrarPlanes('Elige el plan con el que quieres continuar.')}
      />
      {suscripcion.aviso && (
        <AvisoLimite
          aviso={suscripcion.aviso}
          onCerrar={suscripcion.cerrarAviso}
          onMejorar={() => {
            setMostrarPlanes(suscripcion.aviso.error)
            suscripcion.cerrarAviso()
          }}
        />
      )}
      {mostrarPlanes && (
        <PlanesContratacion
          planes={suscripcion.datos?.planes || []}
          suscripcion={suscripcion.datos?.suscripcion}
          motivo={mostrarPlanes}
          onCerrar={() => setMostrarPlanes(false)}
        />
      )}
    </>
  )

  if (!vistaActual) {
    return (
      <>
        <MenuInicio
          user={user}
          onSeleccionarModulo={seleccionarVista}
          onCerrarSesion={handleLogout}
          puedeVerModulo={(nombre) => tienePermisoModulo(user?.rol, nombre)}
          onIniciarTutorial={iniciarRecorrido}
        />
        {suscripcion.tieneFuncion('ia') && <ChatbotAdministrativo user={user} />}
        {avisosSuscripcion}
      </>
    )
  }

  // Pantalla propia, sin menú lateral
  if (vistaActual === 'Mi taller' && tienePermisoModulo(user.rol, vistaActual)) {
    return (
      <>
        <ConfiguracionTaller onVolver={() => seleccionarVista(null)} />
        <div style={{ maxWidth: '860px', margin: '0 auto', padding: '8px 16px 56px', color: 'var(--text-main)' }}>
          <MiSuscripcion />
        </div>
        {avisosSuscripcion}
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
        onSeleccionarModulo={irAModuloDesdeMenu}
        modulosVisibles={modulosVisiblesMenu}
        onVolverInicio={() => seleccionarVista(null)}
      />

      {/* Contenido del módulo */}
      <main className="main-content" data-tour="contenido" style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '8px', margin: '-18px 0 14px 0' }}>
        <style>{`@media (max-width: 480px) { .btn-ia-texto { display: none; } }`}</style>
        {puedeUsarChatbot && (
          <button
            type="button"
            data-tour="asistente-ia"
            onClick={() =>
              suscripcion.tieneFuncion('ia')
                ? window.dispatchEvent(new Event('autoadmin-ia:alternar'))
                : setMostrarPlanes('El asistente AutoAdmin IA es exclusivo del plan Profesional.')
            }
            title="Abrir asistente AutoAdmin IA"
            aria-label="Abrir asistente AutoAdmin IA"
            style={{
              height: '36px',
              padding: '0 14px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: '700',
              cursor: 'pointer'
            }}
          >
            <MessageCircle size={17} />
            <span className="btn-ia-texto">AutoAdmin IA</span>
          </button>
        )}
        <button
          type="button"
          data-tour="tutorial"
          onClick={iniciarRecorrido}
          title="Ver tutorial"
          aria-label="Ver tutorial"
          style={{
            width: '36px',
            height: '36px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '10px',
            border: '1px solid var(--border-color)',
            backgroundColor: 'var(--bg-card)',
            color: 'var(--text-muted)',
            cursor: 'pointer'
          }}
        >
          <HelpCircle size={18} />
        </button>
        <button
          type="button"
          data-tour="tema"
          onClick={alternarTema}
          title={tema === 'oscuro' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          aria-label={tema === 'oscuro' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          style={{
            width: '36px',
            height: '36px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '10px',
            border: '1px solid var(--border-color)',
            backgroundColor: 'var(--bg-card)',
            color: 'var(--text-muted)',
            cursor: 'pointer'
          }}
        >
          {tema === 'oscuro' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        </div>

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
        {vistaActual === 'Inventario' && <Inventario seccionActiva={opcionLateralActiva} />}
        {vistaActual === 'Reportes' && (
          suscripcion.tieneFuncion('reportes')
            ? <Reportes seccionActiva={opcionLateralActiva} />
            : <FuncionExclusiva nombre="Reportes" onMejorar={() => setMostrarPlanes('Los reportes son exclusivos del plan Profesional.')} />
        )}
        {vistaActual === 'Gestión de Personal' && (
          <Trabajadores seccionActiva={opcionLateralActiva} />
        )}
      </main>

      {suscripcion.tieneFuncion('ia') && <ChatbotAdministrativo user={user} ocultarBoton />}

      {avisosSuscripcion}

      {/* Notificación flotante (toast) de stock crítico */}
      {mostrarAlertaStock && (
        <div
          className={`toast-stock${cerrandoAlertaStock ? ' saliendo' : ''}`}
          role="alert"
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid #fecaca',
            borderLeft: '4px solid #dc2626',
            borderRadius: '12px',
            padding: '16px',
            boxShadow: '0 12px 28px rgba(15, 23, 42, 0.18)'
          }}
        >
          <style>{`
            .toast-stock {
              position: fixed;
              bottom: 24px;
              right: 24px;
              width: calc(100% - 32px);
              max-width: 370px;
              z-index: 1100;
              animation: toastStockEntra 0.38s cubic-bezier(0.22, 1, 0.36, 1) both;
            }
            .toast-stock.saliendo {
              animation: toastStockSale 0.22s ease-in both;
            }
            @keyframes toastStockEntra {
              from { opacity: 0; transform: translateX(28px); }
              to   { opacity: 1; transform: translateX(0); }
            }
            @keyframes toastStockSale {
              from { opacity: 1; transform: translateX(0); }
              to   { opacity: 0; transform: translateX(28px); }
            }
            @media (prefers-reduced-motion: reduce) {
              .toast-stock, .toast-stock.saliendo { animation: none; }
            }
          `}</style>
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
              onClick={cerrarAlertaStock}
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
              onClick={cerrarAlertaStock}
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
                cerrarAlertaStock()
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
