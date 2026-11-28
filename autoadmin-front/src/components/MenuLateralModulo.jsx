import { useEffect, useState } from 'react'
import {
  LayoutGrid,
  LayoutDashboard,
  Layers,
  Wallet,
  ClipboardCheck,
  Wrench,
  BarChart3,
  Users,
  Car,
  Package,
  FileText,
  Search,
  UsersRound,
  List,
  Contact,
  History,
  ClipboardList,
  Files,
  Inbox,
  Clock,
  PlayCircle,
  CheckCircle2,
  Boxes,
  AlertTriangle,
  ArrowLeftRight,
  FilePlus2,
  Send,
  XCircle,
  FileClock,
  ArrowLeft,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X
} from 'lucide-react'

const CONFIG_MODULOS = {
  'Panel principal': {
    icono: LayoutGrid,
    opciones: [
      { id: 'resumen', label: 'Resumen general', icono: LayoutDashboard },
      { id: 'operacion', label: 'Operación y finanzas', icono: BarChart3 },
      { id: 'gestion', label: 'Cotizaciones, clientes y stock', icono: Layers }
    ]
  },
  Clientes: {
    icono: Users,
    opciones: [
      { id: 'directorio', label: 'Directorio de clientes', icono: List }
    ]
  },
  Vehículos: {
    icono: Car,
    opciones: [
      { id: 'registro', label: 'Registro de vehículos', icono: Car },
      { id: 'historial', label: 'Historial de reparaciones', icono: History }
    ]
  },
  'Órdenes de trabajo': {
    icono: Wrench,
    opciones: [
      { id: 'gestionar', label: 'Gestionar órdenes', icono: ClipboardList },
      { id: 'todas', label: 'Todas las órdenes', icono: Files }
    ]
  },
  Inventario: {
    icono: Package,
    opciones: [
      { id: 'gestion', label: 'Gestión de repuestos', icono: Boxes },
      { id: 'alertas', label: 'Alertas de stock', icono: AlertTriangle },
      { id: 'movimientos', label: 'Movimientos de inventario', icono: ArrowLeftRight }
    ]
  },
  Cotizaciones: {
    icono: FileText,
    opciones: [
      { id: 'nueva', label: 'Nueva cotización', icono: FilePlus2 },
      { id: 'todas', label: 'Todas las cotizaciones', icono: Files }
    ]
  },
  'Consulta por patente': {
    icono: Search,
    opciones: [
      { id: 'consultar', label: 'Consultar patente', icono: Car },
      { id: 'realizadas', label: 'Historial de consultas', icono: Clock }
    ]
  },
  'Gestión de Personal': {
    icono: UsersRound,
    opciones: [
      { id: 'registrados', label: 'Trabajadores registrados', icono: UsersRound },
      { id: 'historial', label: 'Historial de trabajadores', icono: History }
    ]
  }
}

// Breakpoint: en pantallas de hasta 768px el menú pasa a ser un cajón
const ANCHO_MOVIL = 768

function useEsMovil() {
  const consulta = `(max-width: ${ANCHO_MOVIL}px)`

  const [esMovil, setEsMovil] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia(consulta).matches
  )

  useEffect(() => {
    const mql = window.matchMedia(consulta)
    const actualizar = (e) => setEsMovil(e.matches)

    setEsMovil(mql.matches)
    mql.addEventListener('change', actualizar)
    return () => mql.removeEventListener('change', actualizar)
  }, [consulta])

  return esMovil
}

export default function MenuLateralModulo({
  modulo,
  opcionActiva,
  onSeleccionarOpcion,
  onVolverInicio,
  contadores = {}
}) {
  const esMovil = useEsMovil()

  // Escritorio: se puede contraer a íconos (en tablets parte contraído)
  const [colapsado, setColapsado] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 1024
  )
  // Móvil: el cajón parte cerrado
  const [abierto, setAbierto] = useState(false)

  // En móvil el cajón siempre muestra textos completos
  const mostrarCompacto = !esMovil && colapsado

  const config = CONFIG_MODULOS[modulo] || {
    icono: Wrench,
    opciones: []
  }
  const IconoModulo = config.icono

  // Si se pasa a escritorio, cerrar el cajón
  useEffect(() => {
    if (!esMovil) setAbierto(false)
  }, [esMovil])

  // Cerrar con Escape y bloquear el scroll de fondo mientras está abierto
  useEffect(() => {
    if (!esMovil || !abierto) return

    const alTeclear = (e) => {
      if (e.key === 'Escape') setAbierto(false)
    }
    const overflowPrevio = document.body.style.overflow

    document.addEventListener('keydown', alTeclear)
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', alTeclear)
      document.body.style.overflow = overflowPrevio
    }
  }, [esMovil, abierto])

  const seleccionar = (id) => {
    onSeleccionarOpcion(id)
    if (esMovil) setAbierto(false)
  }

  const volver = () => {
    if (esMovil) setAbierto(false)
    onVolverInicio()
  }

  const estiloAside = esMovil
    ? {
        position: 'fixed',
        top: 0,
        left: 0,
        bottom: 0,
        width: 'min(290px, 85vw)',
        height: '100dvh',
        overflowY: 'auto',
        zIndex: 1000,
        transform: abierto ? 'translateX(0)' : 'translateX(-100%)',
        transition: 'transform 0.25s ease',
        boxShadow: abierto ? '8px 0 30px rgba(0, 0, 0, 0.35)' : 'none',
        visibility: abierto ? 'visible' : 'hidden'
      }
    : {
        position: 'sticky',
        top: 0,
        width: mostrarCompacto ? '72px' : '255px',
        height: '100vh',
        overflowY: 'auto',
        transition: 'width 0.2s ease'
      }

  return (
    <>
      {/* BOTÓN PARA ABRIR EL MENÚ (solo móvil) */}
      {esMovil && !abierto && (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          aria-label="Abrir menú"
          aria-expanded={abierto}
          style={{
            position: 'fixed',
            top: 'max(12px, env(safe-area-inset-top))',
            left: '12px',
            zIndex: 900,
            width: '42px',
            height: '42px',
            borderRadius: '12px',
            border: '1px solid #2b3b55',
            backgroundColor: '#131b29',
            color: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: '0 4px 14px rgba(15, 23, 42, 0.3)'
          }}
        >
          <Menu size={20} />
        </button>
      )}

      {/* FONDO OSCURO DETRÁS DEL CAJÓN (solo móvil) */}
      {esMovil && abierto && (
        <div
          onClick={() => setAbierto(false)}
          aria-hidden="true"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 999,
            backgroundColor: 'rgba(15, 23, 42, 0.55)'
          }}
        />
      )}

      <aside
        aria-label={`Menú de ${modulo}`}
        style={{
          flexShrink: 0,
          backgroundColor: '#131b29',
          color: '#f8fafc',
          borderRight: '1px solid #223047',
          padding: '20px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
          boxSizing: 'border-box',
          ...estiloAside
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: mostrarCompacto ? 'center' : 'space-between',
            gap: '8px',
            padding: '0 4px'
          }}
        >
          {!mostrarCompacto && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <IconoModulo size={22} color="#60a5fa" style={{ flexShrink: 0 }} />
              <span
                style={{
                  fontSize: '17px',
                  fontWeight: '700',
                  lineHeight: 1.2,
                  color: '#ffffff',
                  overflowWrap: 'anywhere'
                }}
              >
                {modulo === 'Panel principal' ? 'Dashboard' : modulo}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() =>
              esMovil ? setAbierto(false) : setColapsado((prev) => !prev)
            }
            title={
              esMovil
                ? 'Cerrar menú'
                : colapsado
                  ? 'Expandir menú lateral'
                  : 'Contraer menú lateral'
            }
            aria-label={
              esMovil
                ? 'Cerrar menú'
                : colapsado
                  ? 'Expandir menú lateral'
                  : 'Contraer menú lateral'
            }
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              border: '1px solid #2b3b55',
              backgroundColor: '#1b2638',
              color: '#cbd5e1',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            {esMovil
              ? <X size={18} />
              : colapsado
                ? <PanelLeftOpen size={18} />
                : <PanelLeftClose size={18} />}
          </button>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
          {config.opciones.map((op) => {
            const IconoOp = op.icono
            const activa = opcionActiva === op.id
            const contador = contadores[op.id]

            return (
              <button
                key={op.id}
                type="button"
                onClick={() => seleccionar(op.id)}
                title={mostrarCompacto ? op.label : undefined}
                aria-current={activa ? 'page' : undefined}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: mostrarCompacto ? 'center' : 'space-between',
                  gap: '12px',
                  padding: mostrarCompacto ? '12px 8px' : '12px 14px',
                  borderRadius: '12px',
                  border: 'none',
                  backgroundColor: activa ? '#2a374b' : 'transparent',
                  color: activa ? '#ffffff' : '#cbd5e1',
                  fontSize: '14px',
                  fontWeight: activa ? '600' : '500',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background-color 0.15s ease, color 0.15s ease'
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                  <IconoOp size={18} style={{ flexShrink: 0 }} />
                  {!mostrarCompacto && <span style={{ lineHeight: 1.25 }}>{op.label}</span>}
                </span>

                {!mostrarCompacto && typeof contador === 'number' && (
                  <span style={{ fontSize: '13px', color: '#94a3b8', fontWeight: '600' }}>
                    {contador}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        <button
          type="button"
          onClick={volver}
          title={mostrarCompacto ? 'Volver al inicio' : undefined}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: mostrarCompacto ? 'center' : 'flex-start',
            gap: '10px',
            padding: '12px 14px',
            borderRadius: '12px',
            border: '1px solid #2b3b55',
            backgroundColor: '#192334',
            color: '#e2e8f0',
            fontSize: '14px',
            fontWeight: '600',
            cursor: 'pointer'
          }}
        >
          <ArrowLeft size={18} style={{ flexShrink: 0 }} />
          {!mostrarCompacto && <span>Volver al inicio</span>}
        </button>
      </aside>
    </>
  )
}
