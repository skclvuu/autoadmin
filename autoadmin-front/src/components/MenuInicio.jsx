import { useState } from 'react'
import {
  LayoutGrid,
  Users,
  Car,
  Wrench,
  Package,
  FileText,
  Search,
  UsersRound,
  Moon,
  Sun,
  LogOut,
  ArrowRight,
  SlidersHorizontal
} from 'lucide-react'

const CLAVE_TEMA = 'temaMenuAutoAdmin'

const MODULOS = [
  {
    nombre: 'Panel principal',
    descripcion: 'Estadísticas y resumen del taller',
    icono: LayoutGrid,
    color: '#2563eb'
  },
  {
    nombre: 'Clientes',
    descripcion: 'Administración de clientes',
    icono: Users,
    color: '#0d9488'
  },
  {
    nombre: 'Vehículos',
    descripcion: 'Registro y control de vehículos',
    icono: Car,
    color: '#0891b2'
  },
  {
    nombre: 'Órdenes de trabajo',
    descripcion: 'Reparaciones y seguimiento',
    icono: Wrench,
    color: '#ea580c'
  },
  {
    nombre: 'Inventario',
    descripcion: 'Repuestos y control de stock',
    icono: Package,
    color: '#7c3aed'
  },
  {
    nombre: 'Cotizaciones',
    descripcion: 'Presupuestos de servicios',
    icono: FileText,
    color: '#d97706'
  },
  {
    nombre: 'Consulta por patente',
    descripcion: 'Historial de vehículos',
    icono: Search,
    color: '#475569'
  },
  {
    nombre: 'Gestión de Personal',
    descripcion: 'Administración de trabajadores',
    icono: UsersRound,
    color: '#059669'
  }
]

function leerTemaInicial() {
  try {
    return localStorage.getItem(CLAVE_TEMA) === 'claro' ? 'claro' : 'oscuro'
  } catch {
    return 'oscuro'
  }
}

function guardarTema(tema) {
  try {
    localStorage.setItem(CLAVE_TEMA, tema)
  } catch {
    // Ignorar errores de almacenamiento
  }
}

export default function MenuInicio({ user, onSeleccionarModulo, onCerrarSesion }) {
  const [tema, setTema] = useState(leerTemaInicial)
  const [hoverModulo, setHoverModulo] = useState(null)

  const esOscuro = tema === 'oscuro'

  const colores = esOscuro
    ? {
        fondo: '#070b14',
        tarjeta: '#121a29',
        borde: '#1f2b40',
        texto: '#f8fafc',
        secundario: '#94a3b8',
        boton: '#162033',
        hover: '#18243a'
      }
    : {
        fondo: '#f1f5f9',
        tarjeta: '#ffffff',
        borde: '#dbe3ee',
        texto: '#0f172a',
        secundario: '#64748b',
        boton: '#e2e8f0',
        hover: '#eff6ff'
      }

  const cambiarTema = (nuevoTema) => {
    setTema(nuevoTema)
    guardarTema(nuevoTema)
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        backgroundColor: colores.fondo,
        color: colores.texto,
        transition: 'background-color 0.25s ease, color 0.25s ease',
        boxSizing: 'border-box',
        fontFamily: 'inherit'
      }}
    >
      {/* ENCABEZADO */}
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '16px',
          flexWrap: 'wrap',
          padding: '20px clamp(20px, 4vw, 48px)',
          borderBottom: `1px solid ${colores.borde}`
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              backgroundColor: '#2563eb',
              borderRadius: '12px',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              boxShadow: '0 6px 16px rgba(37, 99, 235, 0.35)'
            }}
          >
            <Wrench size={22} color="#ffffff" />
          </div>

          <div>
            <h1
              style={{
                margin: 0,
                color: colores.texto,
                fontSize: '22px',
                fontWeight: '700',
                letterSpacing: '-0.4px'
              }}
            >
              AutoAdmin
            </h1>
            <span style={{ color: colores.secundario, fontSize: '12px' }}>
              Gestión Integral de Talleres Mecánicos
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          {/* SELECTOR DE TEMA */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              backgroundColor: colores.boton,
              border: `1px solid ${colores.borde}`,
              padding: '4px',
              borderRadius: '10px'
            }}
          >
            <button
              type="button"
              onClick={() => cambiarTema('oscuro')}
              aria-pressed={esOscuro}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 12px',
                border: 'none',
                borderRadius: '8px',
                backgroundColor: esOscuro ? '#2563eb' : 'transparent',
                color: esOscuro ? '#ffffff' : colores.secundario,
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: '600'
              }}
            >
              <Moon size={14} />
              Oscuro
            </button>

            <button
              type="button"
              onClick={() => cambiarTema('claro')}
              aria-pressed={!esOscuro}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 12px',
                border: 'none',
                borderRadius: '8px',
                backgroundColor: !esOscuro ? '#2563eb' : 'transparent',
                color: !esOscuro ? '#ffffff' : colores.secundario,
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: '600'
              }}
            >
              <Sun size={14} />
              Claro
            </button>
          </div>

          <button
            type="button"
            onClick={onCerrarSesion}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '9px 14px',
              border: `1px solid ${colores.borde}`,
              borderRadius: '10px',
              backgroundColor: colores.tarjeta,
              color: '#ef4444',
              cursor: 'pointer',
              fontSize: '13px',
              fontWeight: '600'
            }}
          >
            <LogOut size={16} />
            Cerrar sesión
          </button>
        </div>
      </header>

      {/* CONTENIDO PRINCIPAL */}
      <main
        style={{
          width: '100%',
          maxWidth: '1240px',
          margin: '0 auto',
          padding: 'clamp(36px, 5vw, 64px) clamp(20px, 4vw, 36px)',
          boxSizing: 'border-box'
        }}
      >
        {/* BIENVENIDA */}
        <div style={{ textAlign: 'center', marginBottom: '44px' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: esOscuro ? '#111c30' : '#dbeafe',
              border: `1px solid ${esOscuro ? '#1e3254' : '#bfdbfe'}`,
              color: esOscuro ? '#60a5fa' : '#1d4ed8',
              padding: '7px 14px',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: '600',
              marginBottom: '20px'
            }}
          >
            <SlidersHorizontal size={14} />
            Centro de Gestión AutoAdmin
          </div>

          <h2
            style={{
              color: colores.texto,
              fontSize: 'clamp(28px, 4vw, 40px)',
              fontWeight: '700',
              letterSpacing: '-0.6px',
              margin: '0 0 12px'
            }}
          >
            Bienvenido a AutoAdmin
          </h2>

          <p
            style={{
              color: colores.secundario,
              fontSize: '15px',
              margin: '0 auto',
              lineHeight: '1.6',
              maxWidth: '620px'
            }}
          >
            Selecciona el módulo al que deseas ingresar para administrar las
            actividades del taller.
          </p>

          <p
            style={{
              color: colores.secundario,
              fontSize: '12px',
              marginTop: '14px'
            }}
          >
            Sesión: {user?.email || 'admin@autoadmin.cl'} ·{' '}
            {user?.rol || 'Administrador'}
          </p>
        </div>

        {/* CUADRÍCULA DE MÓDULOS */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 215px), 1fr))',
            gap: '20px'
          }}
        >
          {MODULOS.map((modulo) => {
            const Icono = modulo.icono
            const hovered = hoverModulo === modulo.nombre

            return (
              <button
                key={modulo.nombre}
                type="button"
                onClick={() => onSeleccionarModulo?.(modulo.nombre)}
                onMouseEnter={() => setHoverModulo(modulo.nombre)}
                onMouseLeave={() => setHoverModulo(null)}
                onFocus={() => setHoverModulo(modulo.nombre)}
                onBlur={() => setHoverModulo(null)}
                style={{
                  minHeight: '220px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '12px',
                  padding: '24px 16px',
                  backgroundColor: hovered ? colores.hover : colores.tarjeta,
                  border: `1px solid ${hovered ? modulo.color : colores.borde}`,
                  borderRadius: '16px',
                  cursor: 'pointer',
                  color: colores.texto,
                  transition:
                    'transform 0.2s ease, border-color 0.2s ease, background-color 0.2s ease',
                  transform: hovered ? 'translateY(-4px)' : 'translateY(0)',
                  boxShadow: esOscuro
                    ? '0 10px 24px rgba(0, 0, 0, 0.25)'
                    : '0 6px 18px rgba(15, 23, 42, 0.05)',
                  textAlign: 'center'
                }}
              >
                <div
                  style={{
                    height: '72px',
                    width: '72px',
                    borderRadius: '18px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: modulo.color,
                    boxShadow: `0 8px 20px ${modulo.color}40`
                  }}
                >
                  <Icono size={32} color="#ffffff" strokeWidth={1.8} />
                </div>

                <span
                  style={{
                    fontSize: '15px',
                    fontWeight: '700',
                    color: colores.texto
                  }}
                >
                  {modulo.nombre}
                </span>

                <span
                  style={{
                    fontSize: '12px',
                    color: colores.secundario,
                    lineHeight: '1.45',
                    maxWidth: '185px'
                  }}
                >
                  {modulo.descripcion}
                </span>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    color: modulo.color,
                    fontSize: '12px',
                    fontWeight: '600',
                    marginTop: '4px'
                  }}
                >
                  Ingresar
                  <ArrowRight size={14} />
                </div>
              </button>
            )
          })}
        </div>

        {/* PIE DEL MENÚ */}
        <div
          style={{
            textAlign: 'center',
            borderTop: `1px solid ${colores.borde}`,
            marginTop: '56px',
            paddingTop: '24px',
            color: colores.secundario,
            fontSize: '12px'
          }}
        >
          AutoAdmin · Sistema de Gestión de Taller Mecánico
        </div>
      </main>
    </div>
  )
}