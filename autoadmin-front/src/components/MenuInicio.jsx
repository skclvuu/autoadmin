import { useState } from 'react'
import {
  LayoutGrid,
  Users,
  Car,
  Wrench,
  Package,
  FileText,
  BarChart3,
  UsersRound,
  Moon,
  Sun,
  LogOut,
  ArrowRight,
  ShieldCheck,
  Store,
  HelpCircle
} from 'lucide-react'
import BuscadorGlobal from './BuscadorGlobal'
import { puedeVerModuloPorRol } from './permisos'

// Misma clave que la página pública y el login: el tema se mantiene en todo el sistema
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
    nombre: 'Reportes',
    descripcion: 'Informes por período y trazabilidad',
    icono: BarChart3,
    color: '#be123c'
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
    campo: '#0d1424',
    cabecera: 'rgba(7, 11, 20, 0.85)',
    sombra: '0 10px 24px rgba(0, 0, 0, 0.25)',
    insigniaFondo: '#111c30',
    insigniaBorde: '#1e3254',
    insigniaTexto: '#60a5fa',
    brillo: 'rgba(37, 99, 235, 0.22)'
  },
  claro: {
    fondo: '#f1f5f9',
    tarjeta: '#ffffff',
    borde: '#dbe3ee',
    texto: '#0f172a',
    secundario: '#64748b',
    boton: '#e2e8f0',
    campo: '#f8fafc',
    cabecera: 'rgba(241, 245, 249, 0.88)',
    sombra: '0 6px 18px rgba(15, 23, 42, 0.06)',
    insigniaFondo: '#dbeafe',
    insigniaBorde: '#bfdbfe',
    insigniaTexto: '#1d4ed8',
    brillo: 'rgba(37, 99, 235, 0.16)'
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
  background:
    radial-gradient(900px 420px at 50% -8%, var(--brillo), transparent 70%),
    radial-gradient(700px 360px at 100% 100%, color-mix(in srgb, #0891b2 14%, transparent), transparent 70%),
    var(--fondo);
  color: var(--texto);
  transition: background-color 0.25s ease, color 0.25s ease;
  font-family: inherit;
  overflow-x: clip;
}
.mi-root *, .mi-root *::before, .mi-root *::after { box-sizing: border-box; }
.mi-root button { font-family: inherit; -webkit-tap-highlight-color: transparent; }

/* ---------- Encabezado fijo (igual que la página pública) ---------- */
.mi-header {
  position: sticky; top: 0; z-index: 50;
  background-color: var(--cabecera);
  backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--borde);
}
.mi-header-fila {
  max-width: 1240px; margin: 0 auto;
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 12px clamp(14px, 4vw, 36px);
}
.mi-marca { display: flex; align-items: center; gap: 12px; min-width: 0; }
.mi-logo {
  width: 42px; height: 42px; flex-shrink: 0; border-radius: 12px;
  background-color: #2563eb;
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.35);
}
.mi-titulo { margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.4px; line-height: 1.2; }
.mi-subtitulo { display: block; color: var(--secundario); font-size: 12px; line-height: 1.3; }

.mi-acciones { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }
.mi-icono-btn {
  width: 44px; height: 44px; border-radius: 10px;
  display: flex; align-items: center; justify-content: center;
  border: 1px solid var(--borde); background-color: var(--boton);
  color: var(--secundario); cursor: pointer;
}
.mi-salir {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 44px; padding: 9px 16px;
  border: 1px solid var(--borde); border-radius: 10px;
  background-color: var(--tarjeta); color: #ef4444;
  cursor: pointer; font-size: 13px; font-weight: 600; white-space: nowrap;
}

.mi-salir.mi-taller { color: var(--texto); }

/* ---------- Contenido ---------- */
.mi-main {
  width: 100%; max-width: 1100px; margin: 0 auto;
  padding: clamp(14px, 2.5vw, 28px) clamp(14px, 4vw, 36px);
  /* espacio extra abajo para que el botón flotante del chat no tape nada */
  padding-bottom: calc(clamp(28px, 6vw, 72px) + 80px + env(safe-area-inset-bottom, 0px));
}
.mi-bienvenida { text-align: center; margin-bottom: clamp(14px, 2vw, 22px); }
.mi-insignia {
  display: inline-flex; align-items: center; gap: 8px;
  background-color: var(--insignia-fondo);
  border: 1px solid var(--insignia-borde);
  color: var(--insignia-texto);
  padding: 7px 14px; border-radius: 999px;
  font-size: 12px; font-weight: 600; margin-bottom: 16px;
}
.mi-bienvenida h2 {
  font-size: clamp(26px, 6vw, 44px);
  font-weight: 800; letter-spacing: -0.8px; line-height: 1.12;
  margin: 0 0 8px;
}
.mi-bienvenida h2 em { font-style: normal; color: #2563eb; }
.mi-bienvenida p {
  color: var(--secundario); font-size: 15px; line-height: 1.6;
  margin: 0 auto; max-width: 580px;
}
.mi-sesion {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  margin-top: 12px !important;
  padding: 7px 14px; border-radius: 999px;
  background-color: var(--tarjeta); border: 1px solid var(--borde);
  font-size: 12px !important; max-width: 100%;
  overflow-wrap: anywhere;
}
.mi-sesion svg { color: #059669; flex-shrink: 0; }

/* ---------- Cuadrícula: 2 columnas en celular ---------- */
/* Flex con filas centradas: si sobran tarjetas, la última fila queda centrada y no pegada a la izquierda */
.mi-grid {
  --gap: 12px;
  display: flex; flex-wrap: wrap; justify-content: center;
  gap: var(--gap);
}
.mi-card {
  --c: #2563eb;
  flex: 0 0 calc((100% - var(--gap)) / 2);
  position: relative; overflow: hidden;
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
/* franja de color del módulo en la parte superior */
.mi-card::before {
  content: ''; position: absolute; left: 0; right: 0; top: 0; height: 3px;
  background-color: var(--c); opacity: 0.85;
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
    background-color: color-mix(in srgb, var(--c) 7%, var(--tarjeta));
    border-color: var(--c);
    transform: translateY(-4px);
  }
  .mi-icono-btn:hover { border-color: #2563eb; }
  .mi-salir:hover { border-color: #ef4444; }
  .mi-salir.mi-taller:hover { border-color: #2563eb; }
}

/* ---------- Celulares ---------- */
@media (max-width: 480px) {
  .mi-subtitulo { display: none; }
  .mi-salir { width: 44px; padding: 0; }
  .mi-salir span { display: none; }
}

/* ---------- Celulares muy angostos (< 360px) ---------- */
@media (max-width: 360px) {
  .mi-grid { --gap: 8px; }
  .mi-card { min-height: 160px; padding: 12px 8px; }
  .mi-icono { height: 46px; width: 46px; }
  .mi-card-desc { display: none; }
}

/* ---------- Tablet: tarjetas más grandes, aún 2 columnas ---------- */
@media (min-width: 600px) {
  .mi-grid { --gap: 16px; }
  .mi-card { min-height: 200px; padding: 22px 14px; gap: 10px; }
  .mi-icono { height: 64px; width: 64px; border-radius: 16px; }
  .mi-icono svg { width: 28px; height: 28px; }
  .mi-card-nombre { font-size: 14px; }
  .mi-card-desc { font-size: 12px; }
}

/* ---------- Escritorio: 4 columnas (8 módulos = 2 filas exactas) ---------- */
@media (min-width: 900px) {
  .mi-grid { --gap: 20px; }
  .mi-card { flex-basis: calc((100% - (var(--cols, 4) - 1) * var(--gap)) / var(--cols, 4)); min-height: 220px; padding: 24px 16px; gap: 12px; }
  .mi-icono { height: 72px; width: 72px; border-radius: 18px; }
  .mi-icono svg { width: 32px; height: 32px; }
  .mi-card-nombre { font-size: 15px; }
}

/* Celular en horizontal: menos alto */
@media (max-height: 480px) and (orientation: landscape) {
  .mi-grid { --gap: 12px; }
  .mi-card { flex-basis: calc((100% - 3 * var(--gap)) / 4); min-height: 150px; }
  .mi-card-desc { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  .mi-root, .mi-card { transition: none; }
}
`

export default function MenuInicio({ user, onSeleccionarModulo, onCerrarSesion, onIniciarTutorial, puedeVerModulo = () => true }) {
  const [tema, setTema] = useState(leerTemaInicial)

  const colores = TEMAS[tema]
  const esOscuro = tema === 'oscuro'

  // Lo que indique el padre (puedeVerModulo) Y lo que permita el rol de la sesión
  const puedeVer = (nombreModulo) =>
    puedeVerModulo(nombreModulo) && puedeVerModuloPorRol(user, nombreModulo)

  // Columnas en escritorio según cuántas tarjetas hay: 8 -> 4 y 4, 5 -> 3 y 2 (centradas), etc.
  const modulosVisibles = MODULOS.filter((modulo) => puedeVer(modulo.nombre))
  const columnas = modulosVisibles.length <= 4 ? 4 : modulosVisibles.length <= 6 ? 3 : 4

  const alternarTema = () => {
    const nuevo = esOscuro ? 'claro' : 'oscuro'
    setTema(nuevo)
    guardarTema(nuevo)
  }

  const variablesTema = {
    '--fondo': colores.fondo,
    '--tarjeta': colores.tarjeta,
    '--borde': colores.borde,
    '--texto': colores.texto,
    '--secundario': colores.secundario,
    '--boton': colores.boton,
    '--campo': colores.campo,
    '--cabecera': colores.cabecera,
    '--sombra': colores.sombra,
    '--brillo': colores.brillo,
    '--insignia-fondo': colores.insigniaFondo,
    '--insignia-borde': colores.insigniaBorde,
    '--insignia-texto': colores.insigniaTexto
  }

  return (
    <div className="mi-root" style={variablesTema}>
      <style>{ESTILOS}</style>

      {/* ENCABEZADO */}
      <header className="mi-header">
        <div className="mi-header-fila">
          <div className="mi-marca">
            <div className="mi-logo">
              <Wrench size={22} color="#ffffff" />
            </div>

            <div style={{ minWidth: 0 }}>
              <h1 className="mi-titulo">AutoAdmin</h1>
              <span className="mi-subtitulo">Gestión Integral de Talleres Mecánicos</span>
            </div>
          </div>

          <div className="mi-acciones" data-tour="acciones">
            {puedeVer('Mi taller') && (
              <button
                type="button"
                className="mi-salir mi-taller"
                onClick={() => onSeleccionarModulo?.('Mi taller')}
                aria-label="Mi taller"
              >
                <Store size={16} />
                <span>Mi taller</span>
              </button>
            )}

            {onIniciarTutorial && (
              <button
                type="button"
                className="mi-icono-btn"
                data-tour="tutorial"
                onClick={onIniciarTutorial}
                title="Ver tutorial"
                aria-label="Ver tutorial"
              >
                <HelpCircle size={18} />
              </button>
            )}

            <button
              type="button"
              className="mi-icono-btn"
              onClick={alternarTema}
              aria-label={esOscuro ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            >
              {esOscuro ? <Sun size={18} /> : <Moon size={18} />}
            </button>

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
        </div>
      </header>

      {/* CONTENIDO PRINCIPAL */}
      <main className="mi-main">
        {/* BIENVENIDA */}
        <div className="mi-bienvenida">
          <h2>
            Bienvenido a <em>AutoAdmin</em>
          </h2>

          <p>
            Selecciona el módulo al que deseas ingresar para administrar las
            actividades del taller.
          </p>

          <p className="mi-sesion">
            <ShieldCheck size={14} />
            <span>
              Sesión: {user?.email || 'admin@autoadmin.cl'} · {user?.rol || 'Administrador'}
            </span>
          </p>
        </div>

        {/* BUSCADOR: patente, orden de trabajo o cotización (abre una ventana con el detalle) */}
        <div data-tour="buscador">
          <BuscadorGlobal puedeVer={puedeVer} onIrAModulo={onSeleccionarModulo} />
        </div>

        {/* CUADRÍCULA DE MÓDULOS */}
        <div className="mi-grid" data-tour="modulos" style={{ '--cols': columnas }}>
          {modulosVisibles.map((modulo) => {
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
