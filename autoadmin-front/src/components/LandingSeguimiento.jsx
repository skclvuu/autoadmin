import { useEffect, useRef, useState } from 'react'
import {
  Wrench,
  Search,
  Car,
  ClipboardList,
  Clock,
  Cog,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Lock,
  Moon,
  Sun,
  Gauge,
  ShieldCheck,
  Zap,
  Eye,
  Smartphone,
  Mail,
  ArrowRight,
  Bot,
  Check
} from 'lucide-react'

/* ======================================================================
   CONTENIDO EDITABLE DE LA PLATAFORMA
   ====================================================================== */

const PLATAFORMA = {
  nombre: 'AutoAdmin',
  eslogan: 'Plataforma de Gestión para Talleres Mecánicos',
  nosotros: [
    'AutoAdmin es un sistema web diseñado para talleres mecánicos que buscan ordenar su operación diaria, controlar su inventario y ofrecer seguimiento de trabajos en línea a sus clientes.',
    'Centraliza órdenes de trabajo, cotizaciones, clientes, vehículos y alertas de stock para que cada taller trabaje con mayor claridad y control.'
  ],
  correoSoporte: 'tallerautoadmin@gmail.com'
}

// "mini" define qué vista previa se dibuja dentro de la tarjeta; "span" su ancho en la grilla (de 6 columnas)
const FUNCIONES_PLATAFORMA = [
  {
    id: 'ordenes',
    nombre: 'Órdenes de trabajo',
    descripcion: 'Registra ingresos, diagnósticos, avances y estados de cada vehículo.',
    icono: ClipboardList,
    color: '#2563eb',
    span: 4
  },
  {
    id: 'patente',
    nombre: 'Seguimiento por patente',
    descripcion: 'Permite que los clientes revisen el avance de su auto sin llamar.',
    icono: Car,
    color: '#0891b2',
    span: 2
  },
  {
    id: 'inventario',
    nombre: 'Control de inventario',
    descripcion: 'Monitorea repuestos, stock mínimo y alertas para evitar quiebres.',
    icono: Gauge,
    color: '#ea580c',
    span: 2
  },
  {
    id: 'cotizaciones',
    nombre: 'Cotizaciones ágiles',
    descripcion: 'Arma presupuestos claros con desglose de mano de obra, repuestos e IVA.',
    icono: Wrench,
    color: '#7c3aed',
    span: 2
  },
  {
    id: 'ia',
    nombre: 'Asistente con IA',
    descripcion: 'Consulta datos operativos y analiza historiales de mantenimiento.',
    icono: Bot,
    color: '#d97706',
    span: 2
  },
  {
    id: 'dispositivos',
    nombre: 'Acceso multidispositivo',
    descripcion: 'Úsalo desde computador o celular con el mismo entorno del taller.',
    icono: Smartphone,
    color: '#059669',
    span: 6
  }
]

const PASOS = [
  {
    titulo: 'Crea la cuenta del taller',
    detalle: 'Registra tu taller y define el correo para recibir novedades y alertas.',
    icono: ClipboardList
  },
  {
    titulo: 'Gestiona órdenes y stock',
    detalle: 'Administra reparaciones, clientes, vehículos, cotizaciones e inventario.',
    icono: Wrench
  },
  {
    titulo: 'Comparte el seguimiento',
    detalle: 'Los clientes consultan el estado de su vehículo con la patente y su código.',
    icono: Smartphone
  }
]

const VALORES = [
  {
    titulo: 'Orden operativo',
    detalle: 'Todo el flujo del taller en un solo lugar, sin planillas sueltas.',
    icono: Eye,
    color: '#2563eb'
  },
  {
    titulo: 'Agilidad diaria',
    detalle: 'Menos tiempo respondiendo consultas repetitivas y más foco en el taller.',
    icono: Zap,
    color: '#ea580c'
  },
  {
    titulo: 'Información clara',
    detalle: 'Datos accesibles para el equipo del taller y para cada cliente.',
    icono: ShieldCheck,
    color: '#059669'
  }
]

const CLAVE_PLAN = 'planElegidoAutoAdmin'

// Precios en CLP con IVA incluido. El plan anual es un pago único anticipado por 12 meses.
// AJUSTAR: los límites (usuarios, otMes; null = ilimitado) y las funciones de cada plan son valores de ejemplo.
const DIAS_PRUEBA = 14

const PLANES = [
  {
    id: 'esencial',
    nombre: 'Esencial',
    para: 'Para ordenar la operación diaria del taller',
    precioMensual: 24990,
    precioAnual: 284990,
    usuarios: 3,
    otMes: 100,
    items: [
      'Clientes y vehículos',
      'Seguimiento por patente para tus clientes',
      'Control de inventario y alertas de stock',
      'Cotizaciones con PDF por correo'
    ]
  },
  {
    id: 'profesional',
    nombre: 'Profesional',
    para: 'Para talleres que quieren crecer con datos',
    precioMensual: 39990,
    precioAnual: 455990,
    usuarios: 10,
    otMes: null,
    recomendado: true,
    items: [
      'Todo lo del plan Esencial',
      'Reportes semanales y mensuales',
      'Asistente con IA',
      'Recordatorios de mantención',
      'Predicción de fallas con tu historial'
    ]
  }
]

const ahorroAnual = (p) => p.precioMensual * 12 - p.precioAnual
const descuentoAprox = (p) => Math.round((ahorroAnual(p) / (p.precioMensual * 12)) * 100)

const BENEFICIOS = [
  { texto: `${DIAS_PRUEBA} días de prueba gratuita`, icono: Clock },
  { texto: 'Sin costo de instalación', icono: Wrench },
  { texto: 'Capacitación inicial gratuita', icono: Eye },
  { texto: 'Sin permanencia mínima en el plan mensual', icono: CheckCircle2 },
  { texto: 'Acceso desde cualquier dispositivo con navegador web', icono: Smartphone },
  { texto: 'Descuento por contratación anual', icono: Zap }
]

const SECCIONES_MENU = [
  { id: 'inicio', texto: 'Inicio' },
  { id: 'seguimiento', texto: 'Consultar patente' },
  { id: 'funciones', texto: 'Funciones' },
  { id: 'como-funciona', texto: 'Cómo funciona' },
  { id: 'planes', texto: 'Planes' },
  { id: 'nosotros', texto: 'Nosotros' },
  { id: 'contacto', texto: 'Contacto' }
]

const CINTA = [
  'Órdenes de trabajo',
  'Seguimiento por patente',
  'Cotizaciones con IVA',
  'Alertas de stock',
  'Historial de mantención',
  'Asistente con IA',
  'Clientes y vehículos'
]

/* Datos de ejemplo (solo ilustrativos, no vienen de ninguna API) */
const ORDENES_EJEMPLO = [
  { pat: 'BC-DF-12', auto: 'Toyota Yaris', etapa: 2 },
  { pat: 'GH-JK-34', auto: 'Suzuki Swift', etapa: 1 },
  { pat: 'AB-12-34', auto: 'Kia Morning', etapa: 3 },
  { pat: 'CD-56-78', auto: 'Chevrolet Sail', etapa: 0 }
]

const STOCK_EJEMPLO = [
  { nombre: 'Aceite 5W-30', nivel: 78, bajo: false },
  { nombre: 'Pastillas de freno', nivel: 16, bajo: true },
  { nombre: 'Bujías', nivel: 52, bajo: false }
]

/* ====================================================================== */

const CLAVE_TEMA = 'temaMenuAutoAdmin'

const TEMAS = {
  oscuro: {
    fondo: '#070b14',
    fondoAlt: '#0a101c',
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
    insigniaTexto: '#60a5fa'
  },
  claro: {
    fondo: '#f1f5f9',
    fondoAlt: '#e9eff6',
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
    insigniaTexto: '#1d4ed8'
  }
}

const ETAPAS = [
  { nombre: 'Ingresado', detalle: 'Vehículo recibido en el taller', icono: ClipboardList, color: '#2563eb' },
  { nombre: 'Pendiente', detalle: 'En espera de atención', icono: Clock, color: '#d97706' },
  { nombre: 'En proceso', detalle: 'Trabajo en ejecución', icono: Cog, color: '#ea580c' },
  { nombre: 'Terminado', detalle: 'Listo para entrega', icono: CheckCircle2, color: '#059669' }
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

function guardarPlan(datos) {
  try {
    localStorage.setItem(CLAVE_PLAN, JSON.stringify(datos))
  } catch {
    // Ignorar errores de almacenamiento
  }
}

const LARGO_PATENTE = 6

function limpiarPatente(valor) {
  return String(valor || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, LARGO_PATENTE)
}

function formatearPatente(valor) {
  return String(valor || '').replace(/(.{2})(?=.)/g, '$1-')
}

// Formatos chilenos: 4 letras + 2 números (BC-DF-12) o 2 letras + 4 números (AB-12-34)
function patenteValida(valor) {
  return /^([A-Z]{4}[0-9]{2}|[A-Z]{2}[0-9]{4})$/.test(limpiarPatente(valor))
}

function formatearFecha(valor) {
  if (!valor) return 'Sin fecha'
  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) return 'Sin fecha'
  return fecha.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' })
}

// Normaliza la etapa que viene de la API (evita que null cuente como 0)
function normalizarEtapa(valor) {
  const n = typeof valor === 'number' ? valor : Number.NaN
  return Number.isInteger(n) && n >= 0 && n < ETAPAS.length ? n : -1
}

function clp(n) {
  return '$' + Number(n).toLocaleString('es-CL')
}

const ESTILOS = `
.ls-root {
  --acento: #2563eb;
  --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace;
  min-height: 100vh;
  min-height: 100dvh;
  width: 100%;
  background-color: var(--fondo);
  color: var(--texto);
  transition: background-color 0.25s ease, color 0.25s ease;
  font-family: inherit;
  overflow-x: clip;
  display: flex;
  flex-direction: column;
}
.ls-root *, .ls-root *::before, .ls-root *::after { box-sizing: border-box; }
.ls-root button, .ls-root input { font-family: inherit; -webkit-tap-highlight-color: transparent; }
.ls-root section { scroll-margin-top: 130px; }
.ls-mono { font-family: var(--mono); }

/* ---------- Aparición al hacer scroll ---------- */
.ls-rev { transition: opacity 0.7s ease, transform 0.7s cubic-bezier(0.2, 0.7, 0.2, 1); transition-delay: var(--d, 0s); }
.ls-rev-on .ls-rev:not(.visto) { opacity: 0; transform: translateY(22px); }

/* ---------- Cabecera ---------- */
.ls-header {
  position: sticky; top: 0; z-index: 50;
  background-color: var(--cabecera);
  backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--borde);
}
.ls-header-fila {
  max-width: 1240px; margin: 0 auto;
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 12px clamp(14px, 4vw, 36px);
}
.ls-marca { display: flex; align-items: center; gap: 12px; min-width: 0; background: none; border: none; padding: 0; color: inherit; cursor: pointer; text-align: left; }
.ls-logo {
  width: 42px; height: 42px; flex-shrink: 0; border-radius: 12px;
  background-color: var(--acento);
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.35);
}
.ls-marca strong { display: block; font-size: 20px; font-weight: 700; letter-spacing: -0.4px; line-height: 1.2; white-space: nowrap; }
.ls-marca span { display: block; color: var(--secundario); font-size: 12px; line-height: 1.3; }

.ls-nav { display: none; align-items: center; gap: 4px; }
.ls-nav button {
  background: none; border: none; cursor: pointer;
  color: var(--secundario); font-size: 14px; font-weight: 600;
  padding: 10px 12px; border-radius: 8px;
}

.ls-acciones { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }
.ls-icono-btn {
  width: 44px; height: 44px; border-radius: 10px;
  display: flex; align-items: center; justify-content: center;
  border: 1px solid var(--borde); background-color: var(--boton);
  color: var(--secundario); cursor: pointer;
}
.ls-acceso {
  display: flex; align-items: center; gap: 8px;
  min-height: 44px; padding: 9px 16px;
  border-radius: 10px; border: 1px solid var(--borde);
  background-color: var(--tarjeta); color: var(--texto);
  font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap;
}
.ls-acceso svg { color: var(--acento); }
.ls-acceso-corto { display: none; }

.ls-nav-movil {
  display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none;
  padding: 0 clamp(14px, 4vw, 36px) 10px;
}
.ls-nav-movil::-webkit-scrollbar { display: none; }
.ls-nav-movil button {
  flex-shrink: 0; background-color: var(--boton); border: 1px solid var(--borde);
  color: var(--secundario); font-size: 13px; font-weight: 600;
  padding: 8px 14px; border-radius: 999px; cursor: pointer; min-height: 36px;
}

/* ---------- Portada ---------- */
.ls-portada {
  position: relative;
  padding: clamp(32px, 6vw, 80px) clamp(14px, 4vw, 36px) clamp(40px, 6vw, 72px);
  background:
    radial-gradient(900px 420px at 15% -10%, color-mix(in srgb, #2563eb 20%, transparent), transparent 70%),
    var(--fondo);
}
.ls-portada::before {
  content: ''; position: absolute; inset: 0; pointer-events: none;
  background-image:
    linear-gradient(var(--borde) 1px, transparent 1px),
    linear-gradient(90deg, var(--borde) 1px, transparent 1px);
  background-size: 44px 44px;
  opacity: 0.5;
  -webkit-mask-image: radial-gradient(ellipse 80% 70% at 40% 30%, #000 15%, transparent 75%);
  mask-image: radial-gradient(ellipse 80% 70% at 40% 30%, #000 15%, transparent 75%);
}
.ls-portada-in {
  position: relative;
  max-width: 1180px; margin: 0 auto;
  display: grid; gap: clamp(28px, 5vw, 56px); align-items: center;
}
.ls-kicker {
  display: inline-flex; align-items: center; gap: 10px;
  font-family: var(--mono); font-size: 12px; font-weight: 600;
  letter-spacing: 1.4px; text-transform: uppercase;
  color: var(--insignia-texto); margin-bottom: 18px;
}
.ls-kicker::before { content: ''; width: 28px; height: 2px; background-color: var(--acento); }
.ls-hero h1 {
  margin: 0 0 16px;
  font-size: clamp(34px, 7.4vw, 62px); font-weight: 800;
  letter-spacing: -1.6px; line-height: 1.02;
}
.ls-hero h1 em {
  font-style: normal; color: var(--insignia-texto);
  background-image: linear-gradient(var(--acento), var(--acento));
  background-repeat: no-repeat; background-position: 0 92%; background-size: 100% 4px;
  padding-bottom: 2px;
}
.ls-hero p {
  margin: 0 0 clamp(22px, 4vw, 32px); max-width: 520px;
  color: var(--secundario); font-size: 16px; line-height: 1.65;
}

/* Patente como campo de búsqueda */
.ls-formulario { max-width: 520px; display: grid; gap: 12px; }
.ls-codigo { padding: 12px; border: 2px solid #94a3b8; border-radius: 10px; background: #fff; color: #0f172a; font: 700 18px monospace; text-align: center; letter-spacing: 2px; }
.ls-placa {
  display: block; position: relative; cursor: text;
  background-color: #f5f5f0; color: #111827;
  border: 3px solid #1b1f2a; border-radius: 14px;
  padding: 8px 18px 10px;
  box-shadow: inset 0 0 0 2px #ffffff, 0 18px 40px rgba(0, 0, 0, 0.28);
  transition: box-shadow 0.2s ease;
}
.ls-placa:focus-within {
  box-shadow: inset 0 0 0 2px #ffffff, 0 0 0 4px color-mix(in srgb, #2563eb 55%, transparent), 0 18px 40px rgba(0, 0, 0, 0.28);
}
.ls-placa-cab {
  display: flex; align-items: center; justify-content: center; gap: 10px;
  font-size: 10px; font-weight: 800; letter-spacing: 5px; color: #1e3a8a; padding-top: 2px;
}
.ls-placa-cab i { width: 9px; height: 9px; border-radius: 50%; background-color: #9ca3af; box-shadow: inset 0 1px 2px rgba(0,0,0,0.4); }
.ls-placa input {
  display: block; width: 100%; min-width: 0;
  background: transparent; border: none; outline: none; text-align: center;
  color: #111827;
  font-size: clamp(34px, 9.5vw, 54px); font-weight: 800;
  letter-spacing: 0.06em; text-transform: uppercase; line-height: 1.15;
}
.ls-placa input::placeholder { color: #c3c6cf; }
.ls-consultar {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 54px; padding: 0 22px;
  border: none; border-radius: 12px;
  background-color: var(--acento); color: #ffffff;
  font-size: 15px; font-weight: 700; cursor: pointer;
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.3);
}
.ls-consultar:disabled { opacity: 0.6; cursor: not-allowed; }
.ls-ayuda { margin: 12px 0 0; color: var(--secundario); font-size: 12px; font-family: var(--mono); }
.ls-enlace-taller {
  margin-top: 22px; display: inline-flex; align-items: center; gap: 8px;
  background: none; border: none; padding: 0; cursor: pointer;
  color: var(--texto); font-size: 14px; font-weight: 600;
}
.ls-enlace-taller span { border-bottom: 1px solid var(--acento); padding-bottom: 1px; }
.ls-enlace-taller svg { color: var(--acento); transition: transform 0.2s ease; }

/* Bienvenida centrada con escena animada */
.ls-portada { padding-top: clamp(40px, 8vw, 104px); padding-bottom: clamp(44px, 7vw, 88px); }
.ls-portada::after {
  content: ''; position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(420px circle at var(--hx, 50%) var(--hy, 25%), color-mix(in srgb, #2563eb 20%, transparent), transparent 70%);
}
.ls-hero { text-align: center; }
.ls-hero .ls-kicker { justify-content: center; }
.ls-hero h1 { font-size: clamp(42px, 11vw, 100px); letter-spacing: -0.045em; line-height: 0.98; margin-bottom: 20px; }
.ls-hero p { margin-left: auto; margin-right: auto; max-width: 560px; font-size: clamp(16px, 2.2vw, 18px); }
.ls-hero .ls-botones { justify-content: center; }
.ls-palabra { display: inline-block; animation: ls-sube 0.9s cubic-bezier(0.2, 0.7, 0.2, 1) both; animation-delay: calc(var(--i) * 0.14s + 0.1s); }
@keyframes ls-sube { from { opacity: 0; transform: translateY(0.45em); filter: blur(8px); } to { opacity: 1; transform: none; filter: blur(0); } }

.ls-escena {
  max-width: 920px; margin: clamp(34px, 6vw, 68px) auto 0;
  padding: clamp(16px, 3vw, 26px) clamp(12px, 3vw, 26px) clamp(14px, 2vw, 20px);
  border: 1px solid var(--borde); border-radius: 24px;
  background-color: color-mix(in srgb, var(--tarjeta) 82%, transparent);
  -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px);
  box-shadow: var(--sombra);
}
.ls-escena-cab {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
  margin-bottom: 20px;
  font-family: var(--mono); font-size: 11px; letter-spacing: 1px; text-transform: uppercase; color: var(--secundario);
}
.ls-detalles { display: grid; justify-items: center; }
.ls-detalles .ls-chip { grid-area: 1 / 1; white-space: nowrap; text-align: center; }
.ls-escena .ls-nodo strong { font-weight: 700; }
.ls-estaciones { margin: 0; padding: 0; list-style: none; }
.ls-carretera { position: relative; height: 70px; margin-top: 4px; overflow: hidden; }
.ls-asfalto {
  position: absolute; left: 0; right: 0; bottom: 0; height: 16px; border-radius: 8px;
  background-color: var(--campo); border: 1px solid var(--borde);
}
.ls-asfalto::after {
  content: ''; position: absolute; left: 10px; right: 10px; top: 50%; height: 2px; transform: translateY(-50%);
  background-image: linear-gradient(90deg, var(--secundario) 14px, transparent 14px);
  background-size: 30px 2px; background-repeat: repeat-x;
  animation: ls-asfalto 1.2s linear infinite;
}
@keyframes ls-asfalto { to { background-position-x: -30px; } }
.ls-coche {
  position: absolute; bottom: 11px; left: var(--x); transform: translateX(-50%);
  color: var(--e); transition: left 1.2s cubic-bezier(0.45, 0, 0.2, 1), color 0.6s ease;
  filter: drop-shadow(0 6px 8px rgba(0, 0, 0, 0.35));
}
.ls-coche svg { display: block; }
.ls-rueda { transform-box: fill-box; transform-origin: center; animation: ls-rodar 0.6s linear 2; }
@keyframes ls-rodar { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) {
  .ls-palabra, .ls-asfalto::after, .ls-rueda { animation: none; }
  .ls-coche { transition: none; }
}

.ls-botones { display: flex; flex-wrap: wrap; gap: 12px; }
.ls-boton-sec {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 52px; padding: 0 24px; border-radius: 12px; cursor: pointer;
  background-color: transparent; color: var(--texto);
  border: 1px solid var(--borde); font-size: 15px; font-weight: 700;
}
.ls-boton-sec svg { color: var(--acento); transition: transform 0.2s ease; }
.ls-cabecera-seccion.centro { margin-left: auto; margin-right: auto; text-align: center; }
.ls-cabecera-seccion.centro .ls-kicker { justify-content: center; }
.ls-seguir-in .ls-formulario, .ls-seguir-in .ls-aviso, .ls-seguir-in .ls-ayuda { margin-left: auto; margin-right: auto; }
.ls-seguir-in .ls-ayuda { text-align: center; }
.ls-seguir-in .ls-resultado-fila { margin-top: 28px; max-width: 980px; margin-left: auto; margin-right: auto; }
@media (hover: hover) {
  .ls-boton-sec:hover { border-color: var(--acento); }
  .ls-boton-sec:hover svg { transform: translateX(4px); }
}

.ls-girar { animation: ls-girar 0.9s linear infinite; }
@keyframes ls-girar { to { transform: rotate(360deg); } }

.ls-aviso {
  margin-top: 20px; display: flex; align-items: flex-start; gap: 10px;
  padding: 14px 16px; border-radius: 12px;
  background-color: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.35);
  color: #ef4444; font-size: 14px; line-height: 1.45; max-width: 520px;
}
.ls-aviso svg { flex-shrink: 0; margin-top: 1px; }
.ls-aviso.ancho { max-width: none; }

/* ---------- Ticket de orden ---------- */
.ls-resultado-fila { grid-column: 1 / -1; scroll-margin-top: 130px; display: grid; gap: 16px; }
.ls-ticket {
  position: relative;
  background-color: var(--tarjeta); border: 1px solid var(--borde);
  border-radius: 20px; box-shadow: var(--sombra);
  overflow: hidden; min-width: 0;
}
.ls-ticket::before {
  content: ''; position: absolute; left: 0; right: 0; top: 0; height: 4px;
  background-color: var(--e, var(--acento)); transition: background-color 0.6s ease;
}
.ls-ticket-top {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: 18px clamp(16px, 3vw, 24px) 0;
  font-family: var(--mono); font-size: 11px; letter-spacing: 1.2px; text-transform: uppercase; color: var(--secundario);
}
.ls-sello {
  padding: 3px 9px; border: 1px dashed var(--secundario); border-radius: 6px;
  font-size: 10px; letter-spacing: 1.4px;
}
.ls-ticket-cuerpo { padding: 14px clamp(16px, 3vw, 24px) clamp(18px, 3vw, 26px); }
.ls-vehiculo { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.ls-vehiculo-icono {
  width: 50px; height: 50px; border-radius: 14px; flex-shrink: 0;
  background-color: var(--campo); border: 1px solid var(--borde); color: var(--insignia-texto);
  display: flex; align-items: center; justify-content: center;
}
.ls-vehiculo-datos { min-width: 0; flex: 1; }
.ls-vehiculo-datos strong { display: block; font-size: 18px; line-height: 1.3; overflow-wrap: anywhere; }
.ls-vehiculo-datos span { color: var(--secundario); font-size: 13px; }
.ls-placa-mini {
  padding: 4px 11px; border-radius: 7px;
  background-color: #f5f5f0; color: #111827; border: 2px solid #1b1f2a;
  font-family: var(--mono); font-size: 16px; font-weight: 800; letter-spacing: 2px; white-space: nowrap;
}
.ls-perforado { margin: 18px -4px 0; border-top: 2px dashed var(--borde); }
.ls-estado { margin-top: 18px; }
.ls-estado small { display: block; color: var(--secundario); font-family: var(--mono); font-size: 11px; letter-spacing: 1px; text-transform: uppercase; }
.ls-estado strong { display: block; margin: 4px 0; font-size: clamp(24px, 4.4vw, 32px); letter-spacing: -0.5px; color: var(--e); line-height: 1.15; transition: color 0.4s ease; }
.ls-estado span { color: var(--secundario); font-size: 13px; line-height: 1.5; }

/* Ruta del vehículo */
.ls-ruta { position: relative; margin-top: 22px; padding-top: 36px; }
.ls-ruta-linea { position: absolute; left: 12.5%; right: 12.5%; top: 52px; height: 4px; border-radius: 4px; background-color: var(--borde); }
.ls-ruta-avance {
  position: absolute; left: 12.5%; top: 52px; height: 4px; border-radius: 4px;
  width: calc(75% * var(--p, 0)); background-color: var(--e);
  transition: width 0.9s cubic-bezier(0.4, 0, 0.2, 1), background-color 0.6s ease;
}
.ls-ruta-auto {
  position: absolute; top: 0; left: calc(12.5% + 75% * var(--p, 0)); transform: translateX(-50%);
  width: 34px; height: 28px; border-radius: 8px;
  background-color: var(--e); color: #ffffff;
  display: flex; align-items: center; justify-content: center;
  transition: left 0.9s cubic-bezier(0.4, 0, 0.2, 1), background-color 0.6s ease;
}
.ls-ruta-auto::after {
  content: ''; position: absolute; bottom: -4px; left: 50%; width: 8px; height: 8px;
  background-color: var(--e); transform: translateX(-50%) rotate(45deg); border-radius: 1px;
  transition: background-color 0.6s ease;
}
.ls-nodos { position: relative; display: grid; grid-template-columns: repeat(4, 1fr); }
.ls-nodo { text-align: center; min-width: 0; padding: 0 2px; }
.ls-punto {
  width: 36px; height: 36px; border-radius: 50%; margin: 0 auto 8px;
  display: flex; align-items: center; justify-content: center;
  background-color: var(--campo); border: 2px solid var(--borde); color: var(--secundario);
  transition: background-color 0.5s ease, border-color 0.5s ease, color 0.5s ease;
}
.ls-nodo.hecho .ls-punto { background-color: var(--c); border-color: var(--c); color: #ffffff; }
.ls-nodo.actual .ls-punto { box-shadow: 0 0 0 5px color-mix(in srgb, var(--c) 25%, transparent); }
.ls-nodo strong { display: block; font-size: 12px; line-height: 1.25; }
.ls-nodo span { display: none; color: var(--secundario); font-size: 11px; line-height: 1.35; margin-top: 2px; }
.ls-nodo:not(.hecho) strong { color: var(--secundario); font-weight: 600; }

.ls-historial h3 { margin: 0 0 12px; font-size: 14px; }
.ls-historial { background-color: var(--tarjeta); border: 1px solid var(--borde); border-radius: 16px; padding: clamp(16px, 3vw, 22px); box-shadow: var(--sombra); }
.ls-historial ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.ls-historial li {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
  padding: 10px 12px; border-radius: 10px;
  background-color: var(--campo); border: 1px solid var(--borde);
  font-size: 13px;
}
.ls-historial li span { color: var(--secundario); }
.ls-chip {
  padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; white-space: nowrap;
  color: var(--e); background-color: color-mix(in srgb, var(--e) 14%, transparent);
}

/* ---------- Cinta ---------- */
.ls-cinta { overflow: hidden; border-top: 1px solid var(--borde); border-bottom: 1px solid var(--borde); background-color: var(--fondoAlt); }
.ls-cinta-pista { display: flex; width: max-content; animation: ls-cinta 46s linear infinite; }
.ls-cinta-pista span {
  display: inline-flex; align-items: center; gap: 22px; padding: 14px 0 14px 22px;
  font-family: var(--mono); font-size: 12px; font-weight: 600; letter-spacing: 1.2px; text-transform: uppercase;
  color: var(--secundario); white-space: nowrap;
}
.ls-cinta-pista span::after { content: ''; width: 7px; height: 7px; background-color: var(--acento); transform: rotate(45deg); }
@keyframes ls-cinta { to { transform: translateX(-50%); } }

/* ---------- Secciones ---------- */
.ls-seccion { padding: clamp(48px, 8vw, 104px) clamp(14px, 4vw, 36px); }
.ls-seccion.alt { background-color: var(--fondoAlt); border-top: 1px solid var(--borde); border-bottom: 1px solid var(--borde); }
.ls-contenedor { max-width: 1180px; margin: 0 auto; }
.ls-cabecera-seccion { margin-bottom: clamp(26px, 4vw, 48px); max-width: 640px; }
.ls-cabecera-seccion h2 {
  margin: 0 0 12px;
  font-size: clamp(28px, 5vw, 44px); font-weight: 800; letter-spacing: -1px; line-height: 1.08;
}
.ls-cabecera-seccion p { margin: 0; color: var(--secundario); font-size: 16px; line-height: 1.6; }
.ls-nota { margin: 18px 0 0; font-family: var(--mono); font-size: 11px; color: var(--secundario); letter-spacing: 0.4px; }

/* ---------- Bento de funciones ---------- */
.ls-bento { display: grid; grid-template-columns: 1fr; gap: 14px; }
.ls-b {
  position: relative; overflow: hidden; min-width: 0;
  display: flex; flex-direction: column; gap: 18px;
  background-color: var(--tarjeta); border: 1px solid var(--borde);
  border-radius: 20px; padding: clamp(18px, 3vw, 26px);
  transition: border-color 0.25s ease;
}
.ls-b::before {
  content: ''; position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity 0.3s ease;
  background: radial-gradient(320px circle at var(--mx, 50%) var(--my, 50%), color-mix(in srgb, var(--c) 16%, transparent), transparent 70%);
}
.ls-b > * { position: relative; }
.ls-b-cab { display: flex; align-items: flex-start; gap: 14px; }
.ls-b-icono { flex-shrink: 0; width: 40px; height: 40px; border-radius: 10px; border: 1px solid color-mix(in srgb, var(--c) 45%, var(--borde)); color: var(--c); display: flex; align-items: center; justify-content: center; }
.ls-b h3 { margin: 0 0 4px; font-size: 17px; letter-spacing: -0.2px; }
.ls-b p { margin: 0; color: var(--secundario); font-size: 14px; line-height: 1.55; max-width: 460px; }
.ls-b-indice { margin-left: auto; font-family: var(--mono); font-size: 11px; color: var(--secundario); }

.ls-mini {
  margin-top: auto; border-radius: 12px; padding: 12px;
  background-color: var(--campo); border: 1px solid var(--borde);
  font-size: 12px; min-width: 0;
}
.ls-mini-fila { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 7px 4px; }
.ls-mini-fila + .ls-mini-fila { border-top: 1px dashed var(--borde); }
.ls-mini-fila b { font-family: var(--mono); font-weight: 700; font-size: 12px; }
.ls-mini-fila em { font-style: normal; color: var(--secundario); }
.ls-mini-izq { display: flex; align-items: center; gap: 10px; min-width: 0; }
.ls-mini-izq em { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.ls-barra { flex: 1; max-width: 120px; height: 6px; border-radius: 6px; background-color: var(--borde); overflow: hidden; }
.ls-barra i { display: block; height: 100%; border-radius: 6px; background-color: #059669; }
.ls-barra.bajo i { background-color: #ea580c; }
.ls-cuatro { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; margin-top: 12px; }
.ls-cuatro i { height: 6px; border-radius: 6px; background-color: var(--borde); }
.ls-cuatro i.on { background-color: #0891b2; }
.ls-mini-placa { display: flex; justify-content: center; }

.ls-total { display: flex; align-items: center; justify-content: space-between; padding: 9px 4px 2px; margin-top: 4px; border-top: 2px solid var(--texto); font-weight: 800; }
.ls-total b { font-size: 14px; }

.ls-chat { display: grid; gap: 8px; }
.ls-burbuja { max-width: 90%; padding: 8px 11px; border-radius: 12px; line-height: 1.45; }
.ls-burbuja.yo { justify-self: end; background-color: var(--acento); color: #ffffff; border-bottom-right-radius: 3px; }
.ls-burbuja.ia { justify-self: start; background-color: var(--tarjeta); border: 1px solid var(--borde); border-bottom-left-radius: 3px; }

.ls-dispositivos { display: flex; align-items: flex-end; justify-content: center; gap: 18px; padding: 8px 0 0; }
.ls-laptop { width: min(260px, 60%); }
.ls-laptop-pantalla { height: 110px; border: 2px solid var(--secundario); border-bottom: none; border-radius: 10px 10px 0 0; padding: 10px; display: grid; grid-template-columns: 28% 1fr; gap: 8px; background-color: var(--tarjeta); }
.ls-laptop-base { height: 8px; border-radius: 0 0 10px 10px; background-color: var(--secundario); margin: 0 -8px; }
.ls-telefono { width: 62px; height: 118px; border: 2px solid var(--secundario); border-radius: 14px; padding: 12px 7px 8px; display: grid; gap: 6px; align-content: start; background-color: var(--tarjeta); }
.ls-ui-barra { border-radius: 4px; background-color: var(--borde); min-height: 8px; }
.ls-ui-barra.c { background-color: color-mix(in srgb, var(--c) 70%, transparent); }
.ls-ui-col { display: grid; gap: 6px; align-content: start; }

/* ---------- Cómo funciona ---------- */
.ls-pasos-f { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; }
.ls-paso-f { position: relative; padding-top: 20px; border-top: 2px solid var(--borde); }
.ls-paso-f::before { content: ''; position: absolute; top: -2px; left: 0; width: 56px; height: 2px; background-color: var(--acento); }
.ls-num {
  display: block; margin-bottom: 8px;
  font-family: var(--mono); font-size: clamp(54px, 9vw, 80px); font-weight: 800; line-height: 1; letter-spacing: -2px;
  color: transparent; -webkit-text-stroke: 1.5px var(--insignia-texto);
}
.ls-paso-f h3 { display: flex; align-items: center; gap: 10px; margin: 0 0 6px; font-size: 18px; }
.ls-paso-f h3 svg { color: var(--insignia-texto); flex-shrink: 0; }
.ls-paso-f p { margin: 0; color: var(--secundario); font-size: 14px; line-height: 1.6; max-width: 320px; }
.ls-cta { display: flex; gap: 12px; flex-wrap: wrap; margin-top: clamp(28px, 4vw, 44px); }
.ls-boton-primario {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 52px; padding: 0 26px; border: none; border-radius: 12px;
  background-color: var(--acento); color: #ffffff; font-size: 15px; font-weight: 700; cursor: pointer;
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.3);
}
.ls-boton-primario svg { transition: transform 0.2s ease; }

/* ---------- Planes ---------- */
.ls-facturacion {
  display: inline-flex; gap: 4px; padding: 4px; margin-bottom: clamp(22px, 4vw, 36px);
  background-color: var(--boton); border: 1px solid var(--borde); border-radius: 12px;
}
.ls-facturacion button {
  display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 0 16px;
  background: none; border: none; border-radius: 9px; cursor: pointer;
  color: var(--secundario); font-size: 14px; font-weight: 700;
}
.ls-facturacion button.on { background-color: var(--tarjeta); color: var(--texto); box-shadow: var(--sombra); }
.ls-facturacion em {
  font-style: normal; font-family: var(--mono); font-size: 10px; letter-spacing: 0.6px; text-transform: uppercase;
  padding: 2px 7px; border-radius: 999px; color: #059669; background-color: color-mix(in srgb, #059669 14%, transparent);
}
.ls-planes-grid { display: grid; grid-template-columns: 1fr; gap: 16px; align-items: stretch; }
.ls-plan {
  position: relative; display: flex; flex-direction: column; min-width: 0;
  background-color: var(--tarjeta); border: 1px solid var(--borde);
  border-radius: 20px; padding: clamp(20px, 3vw, 28px);
}
.ls-plan.destacado {
  border-color: var(--acento);
  box-shadow: 0 0 0 1px var(--acento), 0 18px 40px color-mix(in srgb, #2563eb 22%, transparent);
}
.ls-plan-insignia {
  position: absolute; top: -12px; left: clamp(20px, 3vw, 28px);
  padding: 4px 12px; border-radius: 999px; background-color: var(--acento); color: #ffffff;
  font-family: var(--mono); font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase;
}
.ls-plan h3 { margin: 0 0 4px; font-size: 22px; letter-spacing: -0.4px; }
.ls-plan-para { margin: 0 0 18px; color: var(--secundario); font-size: 14px; line-height: 1.5; }
.ls-plan-precio { display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; }
.ls-plan-precio strong { font-size: clamp(32px, 5vw, 40px); font-weight: 800; letter-spacing: -1.2px; line-height: 1.1; }
.ls-plan-precio span { color: var(--secundario); font-size: 13px; }
.ls-plan-anual { margin: 6px 0 20px; min-height: 18px; font-family: var(--mono); font-size: 11px; color: var(--secundario); letter-spacing: 0.3px; }
.ls-plan ul { list-style: none; margin: 0 0 24px; padding: 18px 0 0; border-top: 1px dashed var(--borde); display: grid; gap: 10px; }
.ls-plan li { display: flex; align-items: flex-start; gap: 10px; font-size: 14px; line-height: 1.45; }
.ls-plan li svg { flex-shrink: 0; margin-top: 2px; color: #059669; }
.ls-plan-boton {
  margin-top: auto; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 48px; padding: 0 20px; border-radius: 12px; cursor: pointer;
  font-size: 15px; font-weight: 700;
  background-color: var(--boton); color: var(--texto); border: 1px solid var(--borde);
}
.ls-plan.destacado .ls-plan-boton { background-color: var(--acento); color: #ffffff; border-color: var(--acento); box-shadow: 0 6px 16px rgba(37, 99, 235, 0.3); }
.ls-plan-boton svg { transition: transform 0.2s ease; }

.ls-prueba {
  display: flex; gap: 14px; align-items: flex-start; padding: 16px 18px; margin-bottom: 20px;
  border: 1px solid color-mix(in srgb, #059669 45%, var(--borde)); border-radius: 14px;
  background-color: color-mix(in srgb, #059669 8%, var(--tarjeta));
}
.ls-prueba svg { flex-shrink: 0; margin-top: 2px; color: #059669; }
.ls-prueba strong { display: block; margin-bottom: 2px; font-size: 16px; }
.ls-prueba p { margin: 0; color: var(--secundario); font-size: 14px; line-height: 1.55; }
.ls-beneficios { list-style: none; margin: clamp(26px, 4vw, 40px) 0 0; padding: 0; display: grid; grid-template-columns: 1fr; gap: 10px; }
.ls-beneficios li {
  display: flex; align-items: center; gap: 12px; padding: 12px 14px;
  border: 1px solid var(--borde); border-radius: 12px; background-color: var(--tarjeta);
  font-size: 14px; font-weight: 600;
}
.ls-beneficios svg { flex-shrink: 0; color: var(--acento); }
@media (min-width: 640px) { .ls-beneficios { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (min-width: 960px) { .ls-beneficios { grid-template-columns: repeat(3, minmax(0, 1fr)); } }

/* ---------- Nosotros ---------- */
.ls-nosotros { display: grid; gap: 32px; align-items: start; }
.ls-nosotros-texto h2 { margin: 0 0 18px; font-size: clamp(28px, 5vw, 44px); font-weight: 800; letter-spacing: -1px; line-height: 1.08; }
.ls-nosotros-texto p { margin: 0 0 14px; color: var(--secundario); font-size: 16px; line-height: 1.7; max-width: 520px; }
.ls-valores { display: grid; border-top: 1px solid var(--borde); }
.ls-valor { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 16px; padding: 22px 4px; border-bottom: 1px solid var(--borde); }
.ls-valor-n { font-family: var(--mono); font-size: 12px; color: var(--secundario); }
.ls-valor h3 { margin: 0 0 4px; font-size: 18px; letter-spacing: -0.2px; }
.ls-valor p { margin: 0; color: var(--secundario); font-size: 14px; line-height: 1.55; }
.ls-valor svg { color: var(--c); }

/* ---------- Contacto ---------- */
.ls-contacto-bloque {
  position: relative; overflow: hidden;
  border: 1px solid var(--borde); border-radius: 28px;
  padding: clamp(26px, 5vw, 64px);
  background:
    radial-gradient(520px 260px at 100% 0%, color-mix(in srgb, #2563eb 22%, transparent), transparent 70%),
    var(--tarjeta);
}
.ls-contacto-bloque h2 { margin: 0 0 12px; font-size: clamp(28px, 5vw, 44px); font-weight: 800; letter-spacing: -1px; line-height: 1.08; max-width: 560px; }
.ls-contacto-bloque p { margin: 0 0 clamp(22px, 4vw, 34px); color: var(--secundario); font-size: 16px; line-height: 1.6; max-width: 480px; }
.ls-correo {
  display: inline-flex; align-items: center; gap: 12px; max-width: 100%;
  color: var(--texto); text-decoration: none;
  font-size: clamp(18px, 4.6vw, 34px); font-weight: 700; letter-spacing: -0.6px; overflow-wrap: anywhere;
  border-bottom: 2px solid var(--acento); padding-bottom: 6px;
}
.ls-correo svg { flex-shrink: 0; color: var(--acento); transition: transform 0.2s ease; }

/* ---------- Pie ---------- */
.ls-pie {
  border-top: 1px solid var(--borde);
  padding: 22px clamp(14px, 4vw, 48px);
  padding-bottom: calc(22px + 80px + env(safe-area-inset-bottom, 0px));
  text-align: center; color: var(--secundario); font-size: 12px; line-height: 1.7;
}
.ls-pie button {
  background: none; border: none; padding: 0; color: var(--insignia-texto);
  font-size: 12px; font-weight: 600; cursor: pointer; text-decoration: underline;
}

/* ---------- Interacciones con mouse ---------- */
@media (hover: hover) {
  .ls-acceso:hover, .ls-icono-btn:hover { border-color: var(--acento); }
  .ls-nav button:hover { color: var(--texto); background-color: var(--boton); }
  .ls-consultar:not(:disabled):hover, .ls-boton-primario:hover { background-color: #1d4ed8; }
  .ls-b:hover { border-color: color-mix(in srgb, var(--c) 55%, var(--borde)); }
  .ls-b:hover::before { opacity: 1; }
  .ls-enlace-taller:hover svg, .ls-boton-primario:hover svg, .ls-correo:hover svg, .ls-plan-boton:hover svg { transform: translateX(4px); }
  .ls-plan:not(.destacado):hover { border-color: var(--acento); }
  .ls-plan:not(.destacado) .ls-plan-boton:hover { border-color: var(--acento); }
  .ls-plan.destacado .ls-plan-boton:hover { background-color: #1d4ed8; }
  .ls-facturacion button:not(.on):hover { color: var(--texto); }
}

/* ---------- Responsive ---------- */
@media (max-width: 480px) {
  .ls-marca span { display: none; }
  .ls-header-fila { gap: 8px; }
  .ls-marca { gap: 10px; }
  .ls-logo { width: 38px; height: 38px; border-radius: 11px; }
  .ls-marca strong { font-size: 18px; }
  .ls-acciones { gap: 8px; }
  .ls-icono-btn { width: 40px; height: 40px; }
  .ls-acceso { padding: 9px 12px; min-height: 40px; }
  .ls-acceso-largo { display: none; }
  .ls-acceso-corto { display: inline; }
  .ls-placa { padding: 6px 12px 8px; }
  .ls-valor { grid-template-columns: 1fr auto; }
  .ls-valor-n { display: none; }
}
@media (max-width: 340px) {
  .ls-acceso span { display: none; }
}

@media (min-width: 640px) {
  .ls-bento { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ls-b.s4, .ls-b.s6 { grid-column: 1 / -1; }
}

@media (min-width: 720px) {
  .ls-pasos-f { grid-template-columns: repeat(3, 1fr); gap: 28px; }
  .ls-nodo span { display: block; }
  .ls-nodo strong { font-size: 13px; }
}

@media (min-width: 760px) {
  .ls-planes-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}

@media (min-width: 900px) and (max-width: 1199px) {
  .ls-marca span { display: none; }
  .ls-nav button { padding: 10px 8px; }
}

@media (min-width: 900px) {
  .ls-nav { display: flex; }
  .ls-nav-movil { display: none; }
  .ls-root section { scroll-margin-top: 80px; }
  .ls-resultado-fila { scroll-margin-top: 90px; }
  .ls-nosotros { grid-template-columns: 1fr 1fr; gap: 64px; }
}

@media (min-width: 960px) {
  .ls-bento { grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .ls-b.s2 { grid-column: span 2; }
  .ls-b.s4 { grid-column: span 4; }
  .ls-b.s6 { grid-column: span 6; flex-direction: row; align-items: center; justify-content: space-between; }
  .ls-b.s6 .ls-mini { margin-top: 0; flex: 0 0 min(420px, 48%); background: transparent; border-color: transparent; }
  .ls-resultado-fila.con-historial { grid-template-columns: 1.5fr 1fr; align-items: start; }
}

@media (prefers-reduced-motion: reduce) {
  .ls-root, .ls-rev, .ls-ruta-avance, .ls-ruta-auto, .ls-punto { transition: none; }
  .ls-rev-on .ls-rev:not(.visto) { opacity: 1; transform: none; }
  .ls-girar, .ls-cinta-pista { animation: none; }
}
`

/* ---------- Componentes auxiliares ---------- */

function TicketOrden({ vehiculo, orden, ejemplo = false }) {
  const etapa = normalizarEtapa(orden?.etapa)
  const info = etapa >= 0 ? ETAPAS[etapa] : null
  const nombreVehiculo = [vehiculo.marca, vehiculo.modelo].filter(Boolean).join(' ') || 'Vehículo'
  const patente = formatearPatente(limpiarPatente(vehiculo.patente))

  return (
    <article className="ls-ticket" style={{ '--e': info?.color || '#64748b' }}>
      <div className="ls-ticket-top">
        <span>{orden ? `Orden N° ${orden.numero_orden}` : 'Ficha del vehículo'}</span>
        {ejemplo && <span className="ls-sello">Ejemplo</span>}
      </div>

      <div className="ls-ticket-cuerpo">
        <div className="ls-vehiculo">
          <div className="ls-vehiculo-icono">
            <Car size={24} />
          </div>
          <div className="ls-vehiculo-datos">
            <strong>{nombreVehiculo}</strong>
            <span>{vehiculo.anio ? `Año ${vehiculo.anio}` : ' '}</span>
          </div>
          <div className="ls-placa-mini">{patente}</div>
        </div>

        {!orden && (
          <div className="ls-aviso ancho" style={{ marginTop: 18 }}>
            <AlertCircle size={18} />
            <span>Este vehículo aún no tiene trabajos registrados en el sistema.</span>
          </div>
        )}

        {orden && (
          <>
            <div className="ls-perforado" />
            <div className="ls-estado">
              <small>Estado actual</small>
              <strong>{info?.nombre || orden.estado || 'Sin estado'}</strong>
              <span>
                {info?.detalle || 'Revisa los detalles con el taller'} · Ingreso:{' '}
                {formatearFecha(orden.fecha_ingreso)}
              </span>
            </div>

            {etapa >= 0 && (
              <div className="ls-ruta" style={{ '--p': etapa / (ETAPAS.length - 1) }}>
                <div className="ls-ruta-auto" aria-hidden="true">
                  <Car size={16} />
                </div>
                <div className="ls-ruta-linea" />
                <div className="ls-ruta-avance" />
                <ol className="ls-nodos" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                  {ETAPAS.map((paso, i) => {
                    const Icono = paso.icono
                    const clases = ['ls-nodo', i <= etapa ? 'hecho' : '', i === etapa ? 'actual' : '']
                      .filter(Boolean)
                      .join(' ')
                    return (
                      <li
                        key={paso.nombre}
                        className={clases}
                        style={{ '--c': paso.color }}
                        aria-current={i === etapa ? 'step' : undefined}
                      >
                        <div className="ls-punto">
                          <Icono size={17} />
                        </div>
                        <strong>{paso.nombre}</strong>
                        <span>{paso.detalle}</span>
                      </li>
                    )
                  })}
                </ol>
              </div>
            )}
          </>
        )}
      </div>
    </article>
  )
}

function MiniFuncion({ id }) {
  if (id === 'ordenes') {
    return (
      <div className="ls-mini" aria-hidden="true">
        {ORDENES_EJEMPLO.map((o) => (
          <div key={o.pat} className="ls-mini-fila">
            <div className="ls-mini-izq">
              <b>{o.pat}</b>
              <em>{o.auto}</em>
            </div>
            <span className="ls-chip" style={{ '--e': ETAPAS[o.etapa].color }}>
              {ETAPAS[o.etapa].nombre}
            </span>
          </div>
        ))}
      </div>
    )
  }

  if (id === 'patente') {
    return (
      <div className="ls-mini" aria-hidden="true">
        <div className="ls-mini-placa">
          <span className="ls-placa-mini">AB-12-34</span>
        </div>
        <div className="ls-cuatro">
          <i className="on" />
          <i className="on" />
          <i className="on" />
          <i />
        </div>
      </div>
    )
  }

  if (id === 'inventario') {
    return (
      <div className="ls-mini" aria-hidden="true">
        {STOCK_EJEMPLO.map((s) => (
          <div key={s.nombre} className="ls-mini-fila">
            <em style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {s.nombre}
            </em>
            <div className={s.bajo ? 'ls-barra bajo' : 'ls-barra'}>
              <i style={{ width: `${s.nivel}%` }} />
            </div>
          </div>
        ))}
        <div className="ls-mini-fila">
          <span className="ls-chip" style={{ '--e': '#ea580c' }}>
            1 bajo el mínimo
          </span>
        </div>
      </div>
    )
  }

  if (id === 'cotizaciones') {
    const manoObra = 45000
    const repuestos = 62000
    const neto = manoObra + repuestos
    const iva = Math.round(neto * 0.19)
    return (
      <div className="ls-mini" aria-hidden="true">
        <div className="ls-mini-fila">
          <em>Mano de obra</em>
          <b>{clp(manoObra)}</b>
        </div>
        <div className="ls-mini-fila">
          <em>Repuestos</em>
          <b>{clp(repuestos)}</b>
        </div>
        <div className="ls-mini-fila">
          <em>IVA 19%</em>
          <b>{clp(iva)}</b>
        </div>
        <div className="ls-total">
          <span>Total</span>
          <b className="ls-mono">{clp(neto + iva)}</b>
        </div>
      </div>
    )
  }

  if (id === 'ia') {
    return (
      <div className="ls-mini" aria-hidden="true">
        <div className="ls-chat">
          <div className="ls-burbuja yo">¿Qué repuestos están bajo el mínimo?</div>
          <div className="ls-burbuja ia">Hay 1 repuesto bajo stock mínimo: pastillas de freno.</div>
        </div>
      </div>
    )
  }

  // dispositivos
  return (
    <div className="ls-mini" aria-hidden="true">
      <div className="ls-dispositivos">
        <div className="ls-laptop">
          <div className="ls-laptop-pantalla">
            <div className="ls-ui-col">
              <div className="ls-ui-barra c" />
              <div className="ls-ui-barra" />
              <div className="ls-ui-barra" />
            </div>
            <div className="ls-ui-col">
              <div className="ls-ui-barra" />
              <div className="ls-ui-barra" />
              <div className="ls-ui-barra c" style={{ width: '60%' }} />
            </div>
          </div>
          <div className="ls-laptop-base" />
        </div>
        <div className="ls-telefono">
          <div className="ls-ui-barra c" />
          <div className="ls-ui-barra" />
          <div className="ls-ui-barra" />
          <div className="ls-ui-barra" style={{ width: '60%' }} />
        </div>
      </div>
    </div>
  )
}

/* ---------- Página ---------- */

export default function LandingSeguimiento({ onIniciarSesion, onElegirPlan }) {
  const [tema, setTema] = useState(leerTemaInicial)
  const [patente, setPatente] = useState('')
  const [codigo, setCodigo] = useState('')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [resultado, setResultado] = useState(null)
  const [paso, setPaso] = useState(0)
  const [facturacion, setFacturacion] = useState('mensual')
  const refResultado = useRef(null)
  const refRaiz = useRef(null)

  const colores = TEMAS[tema]
  const esOscuro = tema === 'oscuro'

  const variablesTema = {
    '--fondo': colores.fondo,
    '--fondoAlt': colores.fondoAlt,
    '--tarjeta': colores.tarjeta,
    '--borde': colores.borde,
    '--texto': colores.texto,
    '--secundario': colores.secundario,
    '--boton': colores.boton,
    '--campo': colores.campo,
    '--cabecera': colores.cabecera,
    '--sombra': colores.sombra,
    '--insignia-fondo': colores.insigniaFondo,
    '--insignia-borde': colores.insigniaBorde,
    '--insignia-texto': colores.insigniaTexto
  }

  // El auto de la portada recorre las 4 etapas, sale del taller y vuelve a entrar (6 pasos)
  useEffect(() => {
    const reducir = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reducir) {
      setPaso(2)
      return undefined
    }
    const id = setInterval(() => setPaso((p) => (p + 1) % 6), 2400)
    return () => clearInterval(id)
  }, [])

  // Aparición suave de los bloques al entrar en pantalla
  useEffect(() => {
    const raiz = refRaiz.current
    if (!raiz || !('IntersectionObserver' in window)) return undefined
    raiz.classList.add('ls-rev-on')
    const observador = new IntersectionObserver(
      (entradas) => {
        entradas.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('visto')
            observador.unobserve(e.target)
          }
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    )
    raiz.querySelectorAll('.ls-rev').forEach((el) => observador.observe(el))
    return () => observador.disconnect()
  }, [])

  const alternarTema = () => {
    const nuevo = esOscuro ? 'claro' : 'oscuro'
    setTema(nuevo)
    guardarTema(nuevo)
  }

  const irA = (id) => {
    const destino = document.getElementById(id)
    if (destino) destino.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // Guarda el plan elegido (el registro lo lee de localStorage) y lleva al alta de cuenta
  const elegirPlan = (id) => {
    guardarPlan({ plan: id, facturacion })
    if (onElegirPlan) onElegirPlan(id, facturacion)
    else onIniciarSesion?.()
  }

  // Luz que sigue al cursor dentro de las tarjetas de funciones
  const moverLuz = (e) => {
    const tarjeta = e.target.closest?.('.ls-b')
    if (!tarjeta) return
    const r = tarjeta.getBoundingClientRect()
    tarjeta.style.setProperty('--mx', `${e.clientX - r.left}px`)
    tarjeta.style.setProperty('--my', `${e.clientY - r.top}px`)
  }

  const consultar = async (evento) => {
    evento.preventDefault()
    const consulta = limpiarPatente(patente)

    if (!patenteValida(consulta)) {
      setError('Ingresa una patente válida. Ejemplos: BC-DF-12 o AB-12-34.')
      setResultado(null)
      return
    }

    if (codigo.length !== 8) {
      setError('Ingresa el código de 8 caracteres que te entregó el taller.')
      setResultado(null)
      return
    }

    setCargando(true)
    setError('')
    setResultado(null)

    try {
      const respuesta = await fetch(`/api/seguimiento/${encodeURIComponent(consulta)}`, {
        headers: { 'x-codigo-seguimiento': codigo }
      })
      const datos = await respuesta.json().catch(() => ({}))

      if (!respuesta.ok) {
        setError(datos.error || 'No pudimos consultar el estado. Intenta nuevamente.')
        return
      }

      setResultado(datos)
      setTimeout(
        () => refResultado.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
        100
      )
    } catch {
      setError('No pudimos conectar con el servidor. Revisa tu conexión e intenta nuevamente.')
    } finally {
      setCargando(false)
    }
  }

  const orden = resultado?.orden_actual
  const hayHistorial = resultado?.historial?.length > 0

  // Escena de bienvenida: pasos 0-3 = estaciones, 4 = sale del taller, 5 = reaparece a la izquierda
  const etapaVista = paso <= 3 ? paso : paso === 4 ? 3 : 0
  const infoVista = ETAPAS[etapaVista]
  const xCoche = paso <= 3 ? 12.5 + 25 * paso : paso === 4 ? 112 : -12

  // Brillo que sigue al cursor en la portada
  const moverHero = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--hx', `${e.clientX - r.left}px`)
    e.currentTarget.style.setProperty('--hy', `${e.clientY - r.top}px`)
  }

  return (
    <div className="ls-root" style={variablesTema} ref={refRaiz}>
      <style>{ESTILOS}</style>

      <header className="ls-header">
        <div className="ls-header-fila">
          <button type="button" className="ls-marca" onClick={() => irA('inicio')} aria-label="Ir al inicio">
            <div className="ls-logo">
              <Wrench size={22} color="#ffffff" />
            </div>
            <div style={{ minWidth: 0 }}>
              <strong>{PLATAFORMA.nombre}</strong>
              <span>{PLATAFORMA.eslogan}</span>
            </div>
          </button>

          <nav className="ls-nav" aria-label="Secciones">
            {SECCIONES_MENU.map((s) => (
              <button key={s.id} type="button" onClick={() => irA(s.id)}>
                {s.texto}
              </button>
            ))}
          </nav>

          <div className="ls-acciones">
            <button
              type="button"
              className="ls-icono-btn"
              onClick={alternarTema}
              aria-label={esOscuro ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            >
              {esOscuro ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <button type="button" className="ls-acceso" onClick={onIniciarSesion}>
              <Lock size={16} />
              <span className="ls-acceso-largo">Ingresar / Cuenta</span>
              <span className="ls-acceso-corto">Ingresar</span>
            </button>
          </div>
        </div>

        <nav className="ls-nav-movil" aria-label="Secciones">
          {SECCIONES_MENU.map((s) => (
            <button key={s.id} type="button" onClick={() => irA(s.id)}>
              {s.texto}
            </button>
          ))}
        </nav>
      </header>

      <section id="inicio" className="ls-portada" onMouseMove={moverHero}>
        <div className="ls-portada-in">
          <div className="ls-hero">
            <div className="ls-kicker">Plataforma para talleres mecánicos</div>
            <h1>
              <span className="ls-palabra" style={{ '--i': 0 }}>
                Bienvenido
              </span>{' '}
              <span className="ls-palabra" style={{ '--i': 1 }}>
                a
              </span>{' '}
              <span className="ls-palabra" style={{ '--i': 2 }}>
                <em>{PLATAFORMA.nombre}</em>
              </span>
            </h1>
            <p>
              Ordena tu taller, controla tu inventario y deja que tus clientes sigan el avance de
              su vehículo en línea, sin llamadas ni planillas sueltas.
            </p>

            <div className="ls-botones">
              <button type="button" className="ls-boton-primario" onClick={() => irA('seguimiento')}>
                <Car size={18} />
                Consultar mi vehículo
              </button>
              <button type="button" className="ls-boton-sec" onClick={onIniciarSesion}>
                Soy un taller
                <ArrowRight size={16} />
              </button>
            </div>
          </div>

          <div
            className="ls-escena"
            aria-hidden="true"
            style={{ '--e': infoVista.color, '--x': `${xCoche}%` }}
          >
            <div className="ls-escena-cab">
              <span>Así avanza cada vehículo en tu taller</span>
              <span className="ls-detalles">
                {ETAPAS.map((etapa, i) => (
                  <span
                    key={etapa.nombre}
                    className="ls-chip"
                    style={{
                      '--e': etapa.color,
                      visibility: i === etapaVista ? 'visible' : 'hidden'
                    }}
                  >
                    {etapa.detalle}
                  </span>
                ))}
              </span>
            </div>

            <ol className="ls-nodos ls-estaciones">
              {ETAPAS.map((etapa, i) => {
                const Icono = etapa.icono
                const clases = [
                  'ls-nodo',
                  paso === 4 || i <= etapaVista ? 'hecho' : '',
                  i === etapaVista ? 'actual' : ''
                ]
                  .filter(Boolean)
                  .join(' ')
                return (
                  <li key={etapa.nombre} className={clases} style={{ '--c': etapa.color }}>
                    <div className="ls-punto">
                      <Icono size={17} />
                    </div>
                    <strong>{etapa.nombre}</strong>
                  </li>
                )
              })}
            </ol>

            <div className="ls-carretera">
              <div className="ls-asfalto" />
              <div className="ls-coche" style={paso === 5 ? { transition: 'none' } : undefined}>
                <svg viewBox="0 0 120 52" width="88" height="38">
                  <path
                    d="M6 36 L6 28 Q6 24 12 23 L30 20 L40 8 Q42 6 46 6 L76 6 Q80 6 83 9 L94 20 L108 23 Q114 24 114 30 L114 36 Z"
                    fill="currentColor"
                  />
                  <path d="M44 10 L76 10 L86 19 L36 19 Z" fill="rgba(255,255,255,0.88)" />
                  <rect x="59" y="10" width="3" height="9" fill="currentColor" />
                  <rect x="108" y="26" width="6" height="4" rx="2" fill="#fde68a" />
                  <g key={paso} className="ls-rueda">
                    <circle cx="30" cy="38" r="10" fill="#0b1220" />
                    <circle cx="30" cy="38" r="4" fill="#94a3b8" />
                    <line x1="30" y1="31" x2="30" y2="45" stroke="#0b1220" strokeWidth="2" />
                  </g>
                  <g key={`b${paso}`} className="ls-rueda">
                    <circle cx="90" cy="38" r="10" fill="#0b1220" />
                    <circle cx="90" cy="38" r="4" fill="#94a3b8" />
                    <line x1="90" y1="31" x2="90" y2="45" stroke="#0b1220" strokeWidth="2" />
                  </g>
                </svg>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="ls-cinta" aria-hidden="true">
        <div className="ls-cinta-pista">
          {[...CINTA, ...CINTA].map((texto, i) => (
            <span key={`${texto}-${i}`}>{texto}</span>
          ))}
        </div>
      </div>

      <section id="seguimiento" className="ls-seccion alt">
        <div className="ls-contenedor ls-seguir-in">
          <div className="ls-cabecera-seccion centro ls-rev">
            <div className="ls-kicker">Seguimiento por patente</div>
            <h2>¿Dejaste tu auto en el taller?</h2>
            <p>Ingresa la patente y mira en qué etapa va tu reparación o mantención.</p>
          </div>

          <div className="ls-rev">
            <form className="ls-formulario" onSubmit={consultar}>
              <label className="ls-placa" htmlFor="ls-input-patente">
                <span className="ls-placa-cab">
                  <i /> CHILE <i />
                </span>
                <input
                  id="ls-input-patente"
                  type="text"
                  value={formatearPatente(patente)}
                  onChange={(e) => setPatente(limpiarPatente(e.target.value))}
                  placeholder="BC-DF-12"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={LARGO_PATENTE + 2}
                  aria-label="Patente del vehículo"
                />
              </label>

              <input
                type="text"
                className="ls-codigo"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^0-9A-F]/g, '').slice(0, 8))}
                placeholder="Código de seguimiento"
                autoComplete="off"
                spellCheck={false}
                aria-label="Código de seguimiento"
              />

              <button type="submit" className="ls-consultar" disabled={cargando}>
                {cargando ? <Loader2 size={18} className="ls-girar" /> : <Search size={18} />}
                {cargando ? 'Consultando…' : 'Consultar estado'}
              </button>
            </form>

            <p className="ls-ayuda">Los guiones se agregan solos · BC-DF-12 o AB-12-34</p>

            {error && (
              <div className="ls-aviso" role="alert">
                <AlertCircle size={18} />
                <span>{error}</span>
              </div>
            )}

          </div>

          {resultado && (
            <div
              className={hayHistorial ? 'ls-resultado-fila con-historial' : 'ls-resultado-fila'}
              ref={refResultado}
              aria-live="polite"
            >
              <TicketOrden vehiculo={resultado.vehiculo} orden={orden} />

              {hayHistorial && (
                <div className="ls-historial">
                  <h3>Trabajos anteriores</h3>
                  <ul>
                    {resultado.historial.map((h) => {
                      const e = normalizarEtapa(h.etapa)
                      const info = e >= 0 ? ETAPAS[e] : null
                      return (
                        <li key={h.numero_orden}>
                          <div>
                            Orden N° {h.numero_orden} ·{' '}
                            <span>{formatearFecha(h.fecha_ingreso)}</span>
                          </div>
                          <span className="ls-chip" style={{ '--e': info?.color || '#64748b' }}>
                            {info?.nombre || h.estado || 'Sin estado'}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <section id="funciones" className="ls-seccion">
        <div className="ls-contenedor">
          <div className="ls-cabecera-seccion ls-rev">
            <div className="ls-kicker">01 / Funciones</div>
            <h2>Todo el taller, en una sola pantalla</h2>
            <p>Administra la operación diaria y mantén informado a cada cliente.</p>
          </div>

          <div className="ls-bento" onMouseMove={moverLuz}>
            {FUNCIONES_PLATAFORMA.map((f, i) => {
              const Icono = f.icono
              return (
                <article
                  key={f.id}
                  className={`ls-b ls-rev s${f.span}`}
                  style={{ '--c': f.color, '--d': `${(i % 3) * 0.08}s` }}
                >
                  <div className="ls-b-cab">
                    <div className="ls-b-icono">
                      <Icono size={20} strokeWidth={1.8} />
                    </div>
                    <div>
                      <h3>{f.nombre}</h3>
                      <p>{f.descripcion}</p>
                    </div>
                    <span className="ls-b-indice">0{i + 1}</span>
                  </div>
                  <MiniFuncion id={f.id} />
                </article>
              )
            })}
          </div>
          <p className="ls-nota">Las vistas de cada tarjeta son ejemplos ilustrativos.</p>
        </div>
      </section>

      <section id="como-funciona" className="ls-seccion alt">
        <div className="ls-contenedor">
          <div className="ls-cabecera-seccion ls-rev">
            <div className="ls-kicker">02 / Cómo funciona</div>
            <h2>Simple para el taller, claro para el cliente</h2>
            <p>Activa la cuenta de tu taller y centraliza el seguimiento.</p>
          </div>

          <ol className="ls-pasos-f">
            {PASOS.map((p, i) => {
              const Icono = p.icono
              return (
                <li key={p.titulo} className="ls-paso-f ls-rev" style={{ '--d': `${i * 0.1}s` }}>
                  <span className="ls-num" aria-hidden="true">
                    0{i + 1}
                  </span>
                  <h3>
                    <Icono size={20} />
                    {p.titulo}
                  </h3>
                  <p>{p.detalle}</p>
                </li>
              )
            })}
          </ol>

          <div className="ls-cta ls-rev">
            <button type="button" className="ls-boton-primario" onClick={() => irA('planes')}>
              Ver planes y activar mi cuenta
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </section>

      <section id="planes" className="ls-seccion">
        <div className="ls-contenedor">
          <div className="ls-cabecera-seccion ls-rev">
            <div className="ls-kicker">03 / Planes</div>
            <h2>Un plan para cada tamaño de taller</h2>
            <p>Prueba AutoAdmin sin compromiso y elige tu plan cuando estés listo.</p>
          </div>

          <div className="ls-prueba ls-rev">
            <Clock size={22} />
            <div>
              <strong>{DIAS_PRUEBA} días de prueba gratuita</strong>
              <p>
                Acceso a todas las funciones del plan Profesional. Sin tarjeta bancaria y sin cobros
                automáticos: al terminar, tú eliges un plan para continuar.
              </p>
            </div>
          </div>

          <div className="ls-facturacion ls-rev" role="group" aria-label="Modalidad de pago">
            <button
              type="button"
              className={facturacion === 'mensual' ? 'on' : ''}
              aria-pressed={facturacion === 'mensual'}
              onClick={() => setFacturacion('mensual')}
            >
              Mensual
            </button>
            <button
              type="button"
              className={facturacion === 'anual' ? 'on' : ''}
              aria-pressed={facturacion === 'anual'}
              onClick={() => setFacturacion('anual')}
            >
              Anual <em>≈ 5 % dto.</em>
            </button>
          </div>

          <div className="ls-planes-grid">
            {PLANES.map((p, i) => {
              const anual = facturacion === 'anual'
              const lista = [
                ...(anual ? ['Pago único anticipado por 12 meses', 'Precio garantizado durante ese periodo'] : []),
                `Hasta ${p.usuarios} usuarios`,
                p.otMes ? `${p.otMes} órdenes de trabajo al mes` : 'Órdenes de trabajo ilimitadas',
                ...p.items
              ]
              return (
                <article
                  key={p.id}
                  className={`ls-plan ls-rev${p.recomendado ? ' destacado' : ''}`}
                  style={{ '--d': `${i * 0.1}s` }}
                >
                  {p.recomendado && <span className="ls-plan-insignia">Recomendado</span>}
                  <h3>{p.nombre}</h3>
                  <p className="ls-plan-para">{p.para}</p>

                  <div className="ls-plan-precio">
                    <strong>{clp(anual ? p.precioAnual : p.precioMensual)}</strong>
                    <span>{anual ? '/año' : '/mes'} · IVA incluido</span>
                  </div>
                  <p className="ls-plan-anual">
                    {anual
                      ? `Ahorras ${clp(ahorroAnual(p))} al año (≈ ${descuentoAprox(p)} % dto.)`
                      : 'Sin permanencia mínima'}
                  </p>

                  <ul>
                    {lista.map((item) => (
                      <li key={item}>
                        <Check size={16} strokeWidth={2.4} />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <button type="button" className="ls-plan-boton" onClick={() => elegirPlan(p.id)}>
                    Probar {DIAS_PRUEBA} días gratis
                    <ArrowRight size={18} />
                  </button>
                </article>
              )
            })}
          </div>

          <ul className="ls-beneficios">
            {BENEFICIOS.map((b, i) => {
              const Icono = b.icono
              return (
                <li key={b.texto} className="ls-rev" style={{ '--d': `${(i % 3) * 0.08}s` }}>
                  <Icono size={18} />
                  <span>{b.texto}</span>
                </li>
              )
            })}
          </ul>
          <p className="ls-nota">Precios en pesos chilenos (CLP), IVA incluido.</p>
        </div>
      </section>

      <section id="nosotros" className="ls-seccion alt">
        <div className="ls-contenedor ls-nosotros">
          <div className="ls-nosotros-texto ls-rev">
            <div className="ls-kicker">04 / Sobre la plataforma</div>
            <h2>Software pensado para el trabajo real de un taller</h2>
            {PLATAFORMA.nosotros.map((parrafo) => (
              <p key={parrafo}>{parrafo}</p>
            ))}
          </div>

          <div className="ls-valores">
            {VALORES.map((v, i) => {
              const Icono = v.icono
              return (
                <div
                  key={v.titulo}
                  className="ls-valor ls-rev"
                  style={{ '--c': v.color, '--d': `${i * 0.1}s` }}
                >
                  <span className="ls-valor-n">0{i + 1}</span>
                  <div>
                    <h3>{v.titulo}</h3>
                    <p>{v.detalle}</p>
                  </div>
                  <Icono size={26} strokeWidth={1.6} />
                </div>
              )
            })}
          </div>
        </div>
      </section>

      <section id="contacto" className="ls-seccion">
        <div className="ls-contenedor">
          <div className="ls-contacto-bloque ls-rev">
            <div className="ls-kicker">05 / Contacto</div>
            <h2>¿Tienes dudas sobre el servicio?</h2>
            <p>Escríbenos por correo para consultas sobre cuentas y planes.</p>
            <a className="ls-correo" href={`mailto:${PLATAFORMA.correoSoporte}`}>
              <Mail size={26} />
              {PLATAFORMA.correoSoporte}
            </a>
          </div>
        </div>
      </section>

      <footer className="ls-pie">
        <div>
          {PLATAFORMA.nombre} · {PLATAFORMA.eslogan}
        </div>
        <div>
          ¿Administra un taller?{' '}
          <button type="button" onClick={onIniciarSesion}>
            Inicia sesión o crea tu cuenta aquí
          </button>
        </div>
      </footer>
    </div>
  )
}
