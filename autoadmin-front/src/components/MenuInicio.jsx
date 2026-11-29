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

const TEMAS = {
  oscuro: {
    fondo: '#070b14',
    tarjeta: '#121a29',
    borde: '#1f2b40',
    texto: '#f8fafc',
    secundario: '#94a3b8',
    boton: '#162033',
    hover: '#18243a',
    sombra: '0 10px 24px rgba(0, 0, 0, 0.25)',
    insigniaFondo: '#111c30',
    insigniaBorde: '#1e3254',
    insigniaTexto: '#60a5fa'
  },
  claro: {
    fondo: '#f1f5f9',
    tarjeta: '#ffffff',
    borde: '#dbe3ee',
    texto: '#0f172a',
    secundario: '#64748b',
    boton: '#e2e8f0',
    hover: '#eff6ff',
    sombra: '0 6px 18px rgba(15, 23, 42, 0.05)',
    insigniaFondo: '#dbeafe',
    insigniaBorde: '#bfdbfe',
    insigniaTexto: '#1d4ed8'
  }
}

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

/*
  Los estilos viven en CSS (no inline) porque los media queries y :hover
  no se pueden hacer con style={{}}. Los colores del tema llegan como
  variables CSS desde el contenedor raíz.
*/
const ESTILOS = `
.mi-root {
  min-height: 100vh;
  min-height: 100dvh;
  width: 100%;
  background-color: var(--fondo);
  color: var(--texto);
  transition: background-color 0.25s ease, color 0.25s ease;
  box-sizing: border-box;
  font-family: inherit;
  overflow-x: hidden;
}
.mi-root *, .mi-root *::before, .mi-root *::after { box-sizing: border-box; }
.mi-root button { font-family: inherit; -webkit-tap-highlight-color: transparent; }

/* ---------- Encabezado ---------- */
.mi-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px 16px;
  flex-wrap: wrap;
  padding: 16px clamp(14px, 4vw, 48px);
  border-bottom: 1px solid var(--borde);
}
.mi-marca { display: flex; align-items: center; gap: 12px; min-width: 0; }
.mi-logo {
  width: 44px; height: 44px; flex-shrink: 0;
  background-color: #2563eb;
  border-radius: 12px;
  display: flex; justify-content: center; align-items: center;
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.35);
}
.mi-titulo {
  margin: 0; color: var(--texto);
  font-size: 22px; font-weight: 700; letter-spacing: -0.4px; line-height: 1.2;
}
.mi-subtitulo { display: block; color: var(--secundario); font-size: 12px; line-height: 1.3; }

.mi-acciones { display: flex; align-items: center; gap: 12px; }
.mi-tema {
  display: flex; align-items: center; gap: 4px;
  background-color: var(--boton);
  border: 1px solid var(--borde);
  padding: 4px; border-radius: 10px;
}
.mi-tema-btn {
  display: flex; align-items: center; justify-content: center; gap: 6px;
  padding: 8px 12px; min-height: 36px;
  border: none; border-radius: 8px;
  background-color: transparent; color: var(--secundario);
  cursor: pointer; font-size: 12px; font-weight: 600;
}
.mi-tema-btn[aria-pressed="true"] { background-color: #2563eb; color: #ffffff; }
.mi-salir {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  padding: 9px 14px; min-height: 44px;
  border: 1px solid var(--borde); border-radius: 10px;
  background-color: var(--tarjeta); color: #ef4444;
  cursor: pointer; font-size: 13px; font-weight: 600; white-space: nowrap;
}

/* ---------- Contenido ---------- */
.mi-main {
  width: 100%; max-width: 1240px; margin: 0 auto;
  padding: clamp(24px, 5vw, 64px) clamp(14px, 4vw, 36px);
  /* espacio extra abajo para que el botón flotante del chat no tape nada */
  padding-bottom: calc(clamp(24px, 5vw, 64px) + 80px + env(safe-area-inset-bottom, 0px));
}
.mi-bienvenida { text-align: center; margin-bottom: clamp(24px, 4vw, 44px); }
.mi-insignia {
  display: inline-flex; align-items: center; gap: 8px;
  background-color: var(--insignia-fondo);
  border: 1px solid var(--insignia-borde);
  color: var(--insignia-texto);
  padding: 7px 14px; border-radius: 999px;
  font-size: 12px; font-weight: 600; margin-bottom: 16px;
}
.mi-bienvenida h2 {
  color: var(--texto);
  font-size: clamp(24px, 5.5vw, 40px);
  font-weight: 700; letter-spacing: -0.6px; line-height: 1.15;
  margin: 0 0 10px;
}
.mi-bienvenida p {
  color: var(--secundario); font-size: 15px; line-height: 1.6;
  margin: 0 auto; max-width: 620px;
}
.mi-bienvenida .mi-sesion {
  font-size: 12px; margin-top: 12px; overflow-wrap: anywhere;
}

/* ---------- Cuadrícula: 2 columnas en celular ---------- */
.mi-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.mi-card {
  --c: #2563eb;
  min-height: 180px;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 8px; padding: 16px 10px;
  background-color: var(--tarjeta);
  border: 1px solid var(--borde);
  border-radius: 16px;
  cursor: pointer; color: var(--texto); text-align: center;
  box-shadow: var(--sombra);
  transition: transform 0.2s ease, border-color 0.2s ease, background-color 0.2s ease;
  min-width: 0;
}
.mi-card:active { transform: scale(0.97); }
.mi-card:focus-visible { outline: 2px solid var(--c); outline-offset: 2px; }
.mi-icono {
  height: 52px; width: 52px; border-radius: 14px;
  display: flex; align-items: center; justify-content: center;
  background-color: var(--c);
  box-shadow: 0 8px 20px color-mix(in srgb, var(--c) 25%, transparent);
  flex-shrink: 0;
}
.mi-icono svg { width: 24px; height: 24px; }
.mi-card-nombre {
  font-size: 13px; font-weight: 700; color: var(--texto);
  line-height: 1.25; overflow-wrap: anywhere;
}
.mi-card-desc {
  font-size: 11px; color: var(--secundario); line-height: 1.4; max-width: 185px;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.mi-card-link {
  display: flex; align-items: center; gap: 5px;
  color: var(--c); font-size: 12px; font-weight: 600; margin-top: 2px;
}

.mi-pie {
  text-align: center;
  border-top: 1px solid var(--borde);
  margin-top: clamp(32px, 5vw, 56px);
  padding-top: 20px;
  color: var(--secundario); font-size: 12px;
}

/* Solo en dispositivos con mouse: efecto hover (en táctil se "pega") */
@media (hover: hover) {
  .mi-card:hover {
    background-color: var(--hover);
    border-color: var(--c);
    transform: translateY(-4px);
  }
  .mi-tema-btn:not([aria-pressed="true"]):hover { color: var(--texto); }
  .mi-salir:hover { border-color: #ef4444; }
}

/* ---------- Celulares chicos: encabezado en dos filas ---------- */
@media (max-width: 560px) {
  .mi-header { flex-direction: column; align-items: stretch; }
  .mi-acciones { width: 100%; }
  .mi-tema { flex: 1; }
  .mi-tema-btn { flex: 1; }
  .mi-salir { flex: 1; }
  .mi-titulo { font-size: 20px; }
}

/* ---------- Celulares muy angostos (< 360px) ---------- */
@media (max-width: 360px) {
  .mi-grid { gap: 8px; }
  .mi-card { min-height: 160px; padding: 12px 8px; }
  .mi-icono { height: 46px; width: 46px; }
  .mi-card-desc { display: none; }
  .mi-salir span { display: none; }
}

/* ---------- Tablet: tarjetas más grandes, aún 2 columnas ---------- */
@media (min-width: 600px) {
  .mi-grid { gap: 16px; }
  .mi-card { min-height: 200px; padding: 22px 14px; gap: 10px; }
  .mi-icono { height: 64px; width: 64px; border-radius: 16px; }
  .mi-icono svg { width: 28px; height: 28px; }
  .mi-card-nombre { font-size: 14px; }
  .mi-card-desc { font-size: 12px; }
}

/* ---------- Escritorio: 4 columnas (8 módulos = 2 filas exactas) ---------- */
@media (min-width: 900px) {
  .mi-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 20px; }
  .mi-card { min-height: 220px; padding: 24px 16px; gap: 12px; }
  .mi-icono { height: 72px; width: 72px; border-radius: 18px; }
  .mi-icono svg { width: 32px; height: 32px; }
  .mi-card-nombre { font-size: 15px; }
}

/* Celular en horizontal: menos alto */
@media (max-height: 480px) and (orientation: landscape) {
  .mi-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .mi-card { min-height: 150px; }
  .mi-card-desc { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  .mi-root, .mi-card { transition: none; }
}
`

export default function MenuInicio({ user, onSeleccionarModulo, onCerrarSesion }) {
  const [tema, setTema] = useState(leerTemaInicial)

  const colores = TEMAS[tema]

  const cambiarTema = (nuevoTema) => {
    setTema(nuevoTema)
    guardarTema(nuevoTema)
  }

  const variablesTema = {
    '--fondo': colores.fondo,
    '--tarjeta': colores.tarjeta,
    '--borde': colores.borde,
    '--texto': colores.texto,
    '--secundario': colores.secundario,
    '--boton': colores.boton,
    '--hover': colores.hover,
    '--sombra': colores.sombra,
    '--insignia-fondo': colores.insigniaFondo,
    '--insignia-borde': colores.insigniaBorde,
    '--insignia-texto': colores.insigniaTexto
  }

  return (
    <div className="mi-root" style={variablesTema}>
      <style>{ESTILOS}</style>

      {/* ENCABEZADO */}
      <header className="mi-header">
        <div className="mi-marca">
          <div className="mi-logo">
            <Wrench size={22} color="#ffffff" />
          </div>

          <div style={{ minWidth: 0 }}>
            <h1 className="mi-titulo">AutoAdmin</h1>
            <span className="mi-subtitulo">Gestión Integral de Talleres Mecánicos</span>
          </div>
        </div>

        <div className="mi-acciones">
          {/* SELECTOR DE TEMA */}
          <div className="mi-tema" role="group" aria-label="Tema de la interfaz">
            <button
              type="button"
              className="mi-tema-btn"
              onClick={() => cambiarTema('oscuro')}
              aria-pressed={tema === 'oscuro'}
            >
              <Moon size={14} />
              Oscuro
            </button>

            <button
              type="button"
              className="mi-tema-btn"
              onClick={() => cambiarTema('claro')}
              aria-pressed={tema === 'claro'}
            >
              <Sun size={14} />
              Claro
            </button>
          </div>

          <button
            type="button"
            className="mi-salir"
            onClick={onCerrarSesion}
            aria-label="Cerrar sesión"
          >
            <LogOut size={16} />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </header>

      {/* CONTENIDO PRINCIPAL */}
      <main className="mi-main">
        {/* BIENVENIDA */}
        <div className="mi-bienvenida">
          <div className="mi-insignia">
            <SlidersHorizontal size={14} />
            Centro de Gestión AutoAdmin
          </div>

          <h2>Bienvenido a AutoAdmin</h2>

          <p>
            Selecciona el módulo al que deseas ingresar para administrar las
            actividades del taller.
          </p>

          <p className="mi-sesion">
            Sesión: {user?.email || 'admin@autoadmin.cl'} ·{' '}
            {user?.rol || 'Administrador'}
          </p>
        </div>

        {/* CUADRÍCULA DE MÓDULOS */}
        <div className="mi-grid">
          {MODULOS.map((modulo) => {
            const Icono = modulo.icono

            return (
              <button
                key={modulo.nombre}
                type="button"
                className="mi-card"
                style={{ '--c': modulo.color }}
                onClick={() => onSeleccionarModulo?.(modulo.nombre)}
              >
                <div className="mi-icono">
                  <Icono color="#ffffff" strokeWidth={1.8} />
                </div>

                <span className="mi-card-nombre">{modulo.nombre}</span>

                <span className="mi-card-desc">{modulo.descripcion}</span>

                <div className="mi-card-link">
                  Ingresar
                  <ArrowRight size={14} />
                </div>
              </button>
            )
          })}
        </div>

        {/* PIE DEL MENÚ */}
        <div className="mi-pie">
          AutoAdmin · Sistema de Gestión de Taller Mecánico
        </div>
      </main>
    </div>
  )
}
