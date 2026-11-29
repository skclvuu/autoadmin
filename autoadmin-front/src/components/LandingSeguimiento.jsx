import { useRef, useState } from 'react'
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
  MapPin,
  Phone,
  Mail,
  MessageCircle,
  ArrowRight
} from 'lucide-react'

/* ======================================================================
   CONTENIDO EDITABLE
   Cambia aquí los textos y datos reales del taller. No hace falta tocar
   el resto del archivo.
   ====================================================================== */

const TALLER = {
  nombre: 'AutoAdmin',
  eslogan: 'Gestión Integral de Talleres Mecánicos',
  nosotros: [
    'Somos un taller mecánico que combina la experiencia en reparación y mantención con un sistema propio de gestión, para que cada cliente sepa en todo momento qué pasa con su vehículo.',
    'Registramos cada ingreso, diagnóstico y trabajo realizado, de modo que trabajamos con orden, sin sorpresas y con información clara para ti.'
  ],
  direccion: 'Tu dirección aquí, Ciudad',
  telefono: '+56 9 0000 0000',
  whatsapp: '56900000000', // solo números, con código de país
  correo: 'contacto@autoadmin.cl',
  horario: [
    { dias: 'Lunes a viernes', horas: '09:00 – 18:00' },
    { dias: 'Sábado', horas: '09:00 – 13:00' },
    { dias: 'Domingo y festivos', horas: 'Cerrado' }
  ]
}

const SERVICIOS = [
  {
    nombre: 'Mantención preventiva',
    descripcion: 'Cambio de aceite, filtros y revisión de niveles para evitar fallas.',
    icono: Wrench,
    color: '#2563eb'
  },
  {
    nombre: 'Diagnóstico',
    descripcion: 'Detectamos el origen de la falla antes de reparar.',
    icono: Gauge,
    color: '#0891b2'
  },
  {
    nombre: 'Frenos',
    descripcion: 'Revisión y cambio de pastillas, discos y líquido de frenos.',
    icono: ShieldCheck,
    color: '#ea580c'
  },
  {
    nombre: 'Motor y transmisión',
    descripcion: 'Reparación y ajuste de motor, embrague y caja de cambios.',
    icono: Cog,
    color: '#7c3aed'
  },
  {
    nombre: 'Sistema eléctrico',
    descripcion: 'Batería, alternador, luces y fallas eléctricas.',
    icono: Zap,
    color: '#d97706'
  },
  {
    nombre: 'Suspensión y dirección',
    descripcion: 'Amortiguadores, alineación y componentes de dirección.',
    icono: Car,
    color: '#059669'
  }
]

const PASOS = [
  {
    titulo: 'Ingresas tu vehículo',
    detalle: 'Lo recibimos, lo registramos y revisamos qué necesita.',
    icono: ClipboardList
  },
  {
    titulo: 'Trabajamos en él',
    detalle: 'Cada etapa queda registrada en nuestro sistema.',
    icono: Wrench
  },
  {
    titulo: 'Tú lo sigues en línea',
    detalle: 'Con solo la patente ves el estado desde tu celular.',
    icono: Smartphone
  }
]

const VALORES = [
  {
    titulo: 'Transparencia',
    detalle: 'Sabes en qué etapa está tu vehículo, sin tener que llamar.',
    icono: Eye,
    color: '#2563eb'
  },
  {
    titulo: 'Orden y rapidez',
    detalle: 'Un sistema de gestión propio nos ayuda a no perder ningún detalle.',
    icono: Zap,
    color: '#ea580c'
  },
  {
    titulo: 'Confianza',
    detalle: 'Trabajo documentado y claro para cada cliente.',
    icono: ShieldCheck,
    color: '#059669'
  }
]

const SECCIONES_MENU = [
  { id: 'inicio', texto: 'Inicio' },
  { id: 'servicios', texto: 'Servicios' },
  { id: 'como-funciona', texto: 'Cómo funciona' },
  { id: 'nosotros', texto: 'Nosotros' },
  { id: 'contacto', texto: 'Contacto' }
]

/* ====================================================================== */

// Misma clave que MenuInicio: el tema elegido se mantiene en todo el sistema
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

// Etapas del seguimiento (índice = etapa que devuelve el backend)
const ETAPAS = [
  { nombre: 'Ingresado', detalle: 'Recibimos tu vehículo', icono: ClipboardList, color: '#2563eb' },
  { nombre: 'Pendiente', detalle: 'En espera de ser atendido', icono: Clock, color: '#d97706' },
  { nombre: 'En proceso', detalle: 'Estamos trabajando en él', icono: Cog, color: '#ea580c' },
  { nombre: 'Terminado', detalle: 'Listo para retirar', icono: CheckCircle2, color: '#059669' }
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

const LARGO_PATENTE = 6 // patentes chilenas: 6 caracteres (XX-XX-XX)

function limpiarPatente(valor) {
  return String(valor || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, LARGO_PATENTE)
}

// Solo visual: "ABCD12" -> "AB-CD-12". El valor que se consulta nunca lleva guiones.
function formatearPatente(valor) {
  return String(valor || '').replace(/(.{2})(?=.)/g, '$1-')
}

function formatearFecha(valor) {
  if (!valor) return 'Sin fecha'
  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) return 'Sin fecha'
  return fecha.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' })
}

const ESTILOS = `
.ls-root {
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

/* ---------- Encabezado fijo ---------- */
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
  background-color: #2563eb;
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.35);
}
.ls-marca strong { display: block; font-size: 20px; font-weight: 700; letter-spacing: -0.4px; line-height: 1.2; }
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
.ls-acceso svg { color: #2563eb; }

/* Menú en celular: franja con scroll horizontal */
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

/* ---------- Secciones ---------- */
.ls-seccion { padding: clamp(40px, 7vw, 88px) clamp(14px, 4vw, 36px); }
.ls-seccion.alt { background-color: var(--fondoAlt); border-top: 1px solid var(--borde); border-bottom: 1px solid var(--borde); }
.ls-contenedor { max-width: 1100px; margin: 0 auto; }
.ls-cabecera-seccion { text-align: center; margin-bottom: clamp(24px, 4vw, 44px); }
.ls-etiqueta {
  display: inline-flex; align-items: center; gap: 8px;
  background-color: var(--insignia-fondo); border: 1px solid var(--insignia-borde);
  color: var(--insignia-texto);
  padding: 6px 14px; border-radius: 999px;
  font-size: 12px; font-weight: 600; margin-bottom: 14px;
}
.ls-cabecera-seccion h2 {
  margin: 0 0 10px;
  font-size: clamp(24px, 4.5vw, 34px); font-weight: 700; letter-spacing: -0.5px; line-height: 1.2;
}
.ls-cabecera-seccion p { margin: 0 auto; max-width: 560px; color: var(--secundario); font-size: 15px; line-height: 1.6; }

/* ---------- Portada / seguimiento ---------- */
.ls-portada {
  padding: clamp(36px, 7vw, 84px) clamp(14px, 4vw, 36px) clamp(40px, 7vw, 72px);
  background:
    radial-gradient(900px 380px at 50% -10%, color-mix(in srgb, #2563eb 22%, transparent), transparent 70%),
    var(--fondo);
}
.ls-portada-in { max-width: 860px; margin: 0 auto; }
.ls-hero { text-align: center; margin-bottom: clamp(22px, 4vw, 36px); }
.ls-hero h1 {
  margin: 0 0 14px;
  font-size: clamp(28px, 6.5vw, 48px); font-weight: 800;
  letter-spacing: -0.8px; line-height: 1.1;
}
.ls-hero h1 em { font-style: normal; color: #2563eb; }
.ls-hero p {
  margin: 0 auto; max-width: 580px;
  color: var(--secundario); font-size: 16px; line-height: 1.6;
}

.ls-buscador {
  display: flex; gap: 10px; flex-wrap: wrap;
  background-color: var(--tarjeta); border: 1px solid var(--borde);
  border-radius: 16px; padding: 12px; box-shadow: var(--sombra);
}
.ls-campo {
  flex: 1 1 200px; min-width: 0;
  display: flex; align-items: center; gap: 10px;
  background-color: var(--campo); border: 1px solid var(--borde);
  border-radius: 12px; padding: 0 14px; min-height: 52px;
}
.ls-campo:focus-within { border-color: #2563eb; }
.ls-campo svg { color: var(--secundario); flex-shrink: 0; }
.ls-campo input {
  flex: 1; min-width: 0; width: 100%;
  background: transparent; border: none; outline: none;
  color: var(--texto);
  font-size: 20px; font-weight: 700; letter-spacing: 3px; text-transform: uppercase;
}
.ls-campo input::placeholder { color: var(--secundario); letter-spacing: 1px; font-weight: 500; font-size: 15px; }
.ls-consultar {
  flex: 1 1 140px;
  display: flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 52px; padding: 0 22px;
  border: none; border-radius: 12px;
  background-color: #2563eb; color: #ffffff;
  font-size: 15px; font-weight: 700; cursor: pointer;
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.3);
}
.ls-consultar:disabled { opacity: 0.6; cursor: not-allowed; }
.ls-ayuda { text-align: center; color: var(--secundario); font-size: 12px; margin: 12px 0 0; }

.ls-girar { animation: ls-girar 0.9s linear infinite; }
@keyframes ls-girar { to { transform: rotate(360deg); } }

.ls-aviso {
  margin-top: 20px; display: flex; align-items: flex-start; gap: 10px;
  padding: 14px 16px; border-radius: 12px;
  background-color: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.35);
  color: #ef4444; font-size: 14px; line-height: 1.45;
}
.ls-aviso svg { flex-shrink: 0; margin-top: 1px; }

/* ---------- Resultado ---------- */
.ls-resultado { margin-top: 24px; display: grid; gap: 16px; scroll-margin-top: 130px; }
.ls-tarjeta {
  background-color: var(--tarjeta); border: 1px solid var(--borde);
  border-radius: 16px; padding: clamp(16px, 3vw, 24px); box-shadow: var(--sombra);
}
.ls-vehiculo { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.ls-vehiculo-icono {
  width: 52px; height: 52px; border-radius: 14px; flex-shrink: 0;
  background-color: #0891b2;
  display: flex; align-items: center; justify-content: center;
}
.ls-vehiculo-datos { min-width: 0; flex: 1; }
.ls-vehiculo-datos strong { display: block; font-size: 17px; line-height: 1.3; overflow-wrap: anywhere; }
.ls-vehiculo-datos span { color: var(--secundario); font-size: 13px; }
.ls-patente {
  padding: 6px 14px; border-radius: 8px;
  background-color: var(--campo); border: 2px solid var(--borde);
  font-size: 18px; font-weight: 800; letter-spacing: 3px;
}

.ls-estado {
  margin-top: 18px; padding: 16px; border-radius: 14px;
  display: flex; align-items: center; gap: 14px;
  background-color: color-mix(in srgb, var(--e) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--e) 40%, transparent);
}
.ls-estado-icono {
  width: 48px; height: 48px; border-radius: 12px; flex-shrink: 0;
  background-color: var(--e); color: #ffffff;
  display: flex; align-items: center; justify-content: center;
}
.ls-estado small { display: block; color: var(--secundario); font-size: 12px; }
.ls-estado strong { display: block; font-size: 20px; color: var(--e); line-height: 1.25; }
.ls-estado span { color: var(--secundario); font-size: 13px; }

.ls-pasos { list-style: none; margin: 22px 0 0; padding: 0; display: grid; gap: 0; }
.ls-paso { position: relative; display: flex; gap: 14px; padding-bottom: 20px; }
.ls-paso:last-child { padding-bottom: 0; }
.ls-paso::before {
  content: ''; position: absolute; left: 17px; top: 38px; bottom: 0; width: 2px;
  background-color: var(--borde);
}
.ls-paso:last-child::before { display: none; }
.ls-paso.hecho::before { background-color: var(--c); }
.ls-punto {
  width: 36px; height: 36px; border-radius: 50%; flex-shrink: 0; z-index: 1;
  display: flex; align-items: center; justify-content: center;
  background-color: var(--campo); border: 2px solid var(--borde); color: var(--secundario);
}
.ls-paso.hecho .ls-punto { background-color: var(--c); border-color: var(--c); color: #ffffff; }
.ls-paso.actual .ls-punto { box-shadow: 0 0 0 5px color-mix(in srgb, var(--c) 25%, transparent); }
.ls-paso-texto { padding-top: 2px; min-width: 0; }
.ls-paso-texto strong { display: block; font-size: 14px; }
.ls-paso-texto span { color: var(--secundario); font-size: 12px; }
.ls-paso:not(.hecho) .ls-paso-texto strong { color: var(--secundario); font-weight: 600; }

.ls-historial h3 { margin: 0 0 12px; font-size: 14px; }
.ls-historial ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.ls-historial li {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
  padding: 10px 12px; border-radius: 10px;
  background-color: var(--campo); border: 1px solid var(--borde);
  font-size: 13px;
}
.ls-historial li span { color: var(--secundario); }
.ls-chip {
  padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 700;
  color: var(--e); background-color: color-mix(in srgb, var(--e) 14%, transparent);
}

/* ---------- Tarjetas de servicios / valores ---------- */
.ls-grid-servicios { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.ls-servicio {
  --c: #2563eb;
  background-color: var(--tarjeta); border: 1px solid var(--borde);
  border-radius: 16px; padding: 18px 14px; box-shadow: var(--sombra);
  transition: transform 0.2s ease, border-color 0.2s ease;
  min-width: 0;
}
.ls-servicio-icono {
  width: 46px; height: 46px; border-radius: 12px; margin-bottom: 12px;
  background-color: var(--c); color: #ffffff;
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 8px 20px color-mix(in srgb, var(--c) 25%, transparent);
}
.ls-servicio h3 { margin: 0 0 6px; font-size: 14px; line-height: 1.3; }
.ls-servicio p { margin: 0; color: var(--secundario); font-size: 12px; line-height: 1.5; }

/* ---------- Cómo funciona ---------- */
.ls-grid-pasos { display: grid; gap: 14px; counter-reset: paso; }
.ls-info-paso {
  position: relative; display: flex; align-items: flex-start; gap: 14px;
  background-color: var(--tarjeta); border: 1px solid var(--borde);
  border-radius: 16px; padding: 18px; box-shadow: var(--sombra);
}
.ls-info-paso-icono {
  width: 48px; height: 48px; border-radius: 12px; flex-shrink: 0;
  background-color: #2563eb; color: #ffffff;
  display: flex; align-items: center; justify-content: center;
}
.ls-info-paso small { color: #2563eb; font-size: 12px; font-weight: 700; }
.ls-info-paso h3 { margin: 2px 0 4px; font-size: 16px; }
.ls-info-paso p { margin: 0; color: var(--secundario); font-size: 13px; line-height: 1.5; }
.ls-cta { display: flex; justify-content: center; margin-top: 28px; }
.ls-boton-primario {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 48px; padding: 0 24px; border: none; border-radius: 12px;
  background-color: #2563eb; color: #ffffff; font-size: 15px; font-weight: 700; cursor: pointer;
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.3);
}

/* ---------- Nosotros ---------- */
.ls-nosotros { display: grid; gap: 28px; align-items: start; }
.ls-nosotros-texto h2 { margin: 0 0 14px; font-size: clamp(24px, 4.5vw, 34px); letter-spacing: -0.5px; line-height: 1.2; }
.ls-nosotros-texto p { margin: 0 0 12px; color: var(--secundario); font-size: 15px; line-height: 1.7; }
.ls-valores { display: grid; gap: 12px; }
.ls-valor {
  display: flex; align-items: flex-start; gap: 14px;
  background-color: var(--tarjeta); border: 1px solid var(--borde);
  border-radius: 16px; padding: 16px; box-shadow: var(--sombra);
}
.ls-valor-icono {
  width: 44px; height: 44px; border-radius: 12px; flex-shrink: 0;
  background-color: var(--c); color: #ffffff;
  display: flex; align-items: center; justify-content: center;
}
.ls-valor h3 { margin: 0 0 4px; font-size: 15px; }
.ls-valor p { margin: 0; color: var(--secundario); font-size: 13px; line-height: 1.5; }

/* ---------- Contacto ---------- */
.ls-contacto { display: grid; gap: 14px; }
.ls-dato {
  display: flex; align-items: flex-start; gap: 14px;
  background-color: var(--tarjeta); border: 1px solid var(--borde);
  border-radius: 16px; padding: 16px; box-shadow: var(--sombra);
  color: inherit; text-decoration: none; min-width: 0;
}
.ls-dato-icono {
  width: 42px; height: 42px; border-radius: 12px; flex-shrink: 0;
  background-color: var(--insignia-fondo); color: var(--insignia-texto);
  display: flex; align-items: center; justify-content: center;
}
.ls-dato small { display: block; color: var(--secundario); font-size: 12px; margin-bottom: 2px; }
.ls-dato strong { font-size: 14px; line-height: 1.4; overflow-wrap: anywhere; }
.ls-horario { list-style: none; margin: 6px 0 0; padding: 0; display: grid; gap: 6px; }
.ls-horario li { display: flex; justify-content: space-between; gap: 12px; font-size: 13px; }
.ls-horario li span { color: var(--secundario); }
.ls-contacto-acciones { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 4px; }
.ls-boton-sec {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 44px; padding: 0 18px; border-radius: 10px;
  border: 1px solid var(--borde); background-color: var(--tarjeta); color: var(--texto);
  font-size: 13px; font-weight: 600; text-decoration: none; cursor: pointer; flex: 1 1 140px;
}
.ls-boton-wsp { background-color: #16a34a; border-color: #16a34a; color: #ffffff; }

/* ---------- Pie ---------- */
.ls-pie {
  border-top: 1px solid var(--borde);
  padding: 22px clamp(14px, 4vw, 48px);
  padding-bottom: calc(22px + 80px + env(safe-area-inset-bottom, 0px)); /* deja libre el botón flotante del chat */
  text-align: center; color: var(--secundario); font-size: 12px; line-height: 1.7;
}
.ls-pie button {
  background: none; border: none; padding: 0; color: #2563eb;
  font-size: 12px; font-weight: 600; cursor: pointer; text-decoration: underline;
}

@media (hover: hover) {
  .ls-acceso:hover, .ls-icono-btn:hover { border-color: #2563eb; }
  .ls-nav button:hover { color: var(--texto); background-color: var(--boton); }
  .ls-consultar:not(:disabled):hover, .ls-boton-primario:hover { background-color: #1d4ed8; }
  .ls-servicio:hover { transform: translateY(-4px); border-color: var(--c); }
  .ls-boton-sec:not(.ls-boton-wsp):hover { border-color: #2563eb; }
}

@media (max-width: 480px) {
  .ls-marca span { display: none; }
  .ls-acceso { padding: 9px 12px; }
  .ls-campo input { font-size: 18px; letter-spacing: 2px; }
  .ls-estado strong { font-size: 18px; }
}
@media (max-width: 340px) {
  .ls-acceso span { display: none; }
}

@media (min-width: 600px) {
  .ls-grid-servicios { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
  .ls-servicio { padding: 22px 18px; }
  .ls-servicio h3 { font-size: 15px; }
  .ls-servicio p { font-size: 13px; }
}

@media (min-width: 720px) {
  .ls-pasos { grid-template-columns: repeat(4, 1fr); }
  .ls-paso { flex-direction: column; align-items: center; text-align: center; padding-bottom: 0; gap: 10px; }
  .ls-paso::before { left: calc(50% + 24px); right: calc(-50% + 24px); top: 17px; bottom: auto; width: auto; height: 2px; }
  .ls-paso-texto { padding-top: 0; }
  .ls-grid-pasos { grid-template-columns: repeat(3, 1fr); }
  .ls-info-paso { flex-direction: column; }
}

@media (min-width: 900px) {
  .ls-nav { display: flex; }
  .ls-nav-movil { display: none; }
  .ls-root section { scroll-margin-top: 80px; }
  .ls-resultado { scroll-margin-top: 90px; }
  .ls-nosotros { grid-template-columns: 1fr 1fr; gap: 48px; }
  .ls-contacto { grid-template-columns: 1fr 1fr; }
}

@media (prefers-reduced-motion: reduce) {
  .ls-root, .ls-servicio { transition: none; }
  .ls-girar { animation: none; }
}
`

export default function LandingSeguimiento({ onIniciarSesion }) {
  const [tema, setTema] = useState(leerTemaInicial)
  const [patente, setPatente] = useState('')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [resultado, setResultado] = useState(null)
  const refResultado = useRef(null)
  const refPortada = useRef(null)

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

  const alternarTema = () => {
    const nuevo = esOscuro ? 'claro' : 'oscuro'
    setTema(nuevo)
    guardarTema(nuevo)
  }

  const irA = (id) => {
    const destino = document.getElementById(id)
    if (destino) destino.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const irAlBuscador = () => {
    irA('inicio')
    setTimeout(() => document.getElementById('ls-input-patente')?.focus({ preventScroll: true }), 450)
  }

  const consultar = async (evento) => {
    evento.preventDefault()
    const consulta = limpiarPatente(patente)

    if (consulta.length !== LARGO_PATENTE) {
      setError('Ingresa una patente válida.')
      setResultado(null)
      return
    }

    setCargando(true)
    setError('')
    setResultado(null)

    try {
      const respuesta = await fetch(`/api/seguimiento/${encodeURIComponent(consulta)}`)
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
  const etapa = orden ? orden.etapa : -1
  const infoEtapa = etapa >= 0 ? ETAPAS[etapa] : null
  const IconoEstado = infoEtapa?.icono || ClipboardList

  const enlaceMapa = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    TALLER.direccion
  )}`

  return (
    <div className="ls-root" style={variablesTema}>
      <style>{ESTILOS}</style>

      {/* ENCABEZADO FIJO */}
      <header className="ls-header">
        <div className="ls-header-fila">
          <button type="button" className="ls-marca" onClick={() => irA('inicio')} aria-label="Ir al inicio">
            <div className="ls-logo">
              <Wrench size={22} color="#ffffff" />
            </div>
            <div style={{ minWidth: 0 }}>
              <strong>{TALLER.nombre}</strong>
              <span>{TALLER.eslogan}</span>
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
              <span>Acceso personal</span>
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

      {/* PORTADA + SEGUIMIENTO */}
      <section id="inicio" className="ls-portada" ref={refPortada}>
        <div className="ls-portada-in">
          <div className="ls-hero">
            <div className="ls-etiqueta">
              <Search size={14} />
              Seguimiento de trabajo
            </div>
            <h1>
              Conoce el estado de <em>tu vehículo</em>
            </h1>
            <p>
              Ingresa la patente y revisa en qué etapa va la reparación o mantención, sin llamar ni
              venir al taller.
            </p>
          </div>

          <form className="ls-buscador" onSubmit={consultar}>
            <label className="ls-campo">
              <Car size={20} />
              <input
                id="ls-input-patente"
                type="text"
                value={formatearPatente(patente)}
                onChange={(e) => setPatente(limpiarPatente(e.target.value))}
                placeholder="Ingrese su patente"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={LARGO_PATENTE + 2}
                aria-label="Patente del vehículo"
              />
            </label>

            <button type="submit" className="ls-consultar" disabled={cargando}>
              {cargando ? <Loader2 size={18} className="ls-girar" /> : <Search size={18} />}
              {cargando ? 'Consultando…' : 'Consultar'}
            </button>
          </form>

          <p className="ls-ayuda">Escribe la patente sin guiones ni espacios.</p>

          {error && (
            <div className="ls-aviso" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {resultado && (
            <div className="ls-resultado" ref={refResultado}>
              <div className="ls-tarjeta">
                <div className="ls-vehiculo">
                  <div className="ls-vehiculo-icono">
                    <Car size={26} color="#ffffff" />
                  </div>
                  <div className="ls-vehiculo-datos">
                    <strong>
                      {[resultado.vehiculo.marca, resultado.vehiculo.modelo]
                        .filter(Boolean)
                        .join(' ') || 'Vehículo'}
                    </strong>
                    <span>{resultado.vehiculo.anio ? `Año ${resultado.vehiculo.anio}` : ' '}</span>
                  </div>
                  <div className="ls-patente">{formatearPatente(limpiarPatente(resultado.vehiculo.patente))}</div>
                </div>

                {!orden && (
                  <div className="ls-aviso" style={{ marginTop: 18 }}>
                    <AlertCircle size={18} />
                    <span>Este vehículo aún no tiene trabajos registrados en el taller.</span>
                  </div>
                )}

                {orden && (
                  <>
                    <div className="ls-estado" style={{ '--e': infoEtapa?.color || '#64748b' }}>
                      <div className="ls-estado-icono">
                        <IconoEstado size={24} />
                      </div>
                      <div>
                        <small>Estado actual · Orden N° {orden.numero_orden}</small>
                        <strong>{infoEtapa?.nombre || orden.estado || 'Sin estado'}</strong>
                        <span>
                          {infoEtapa?.detalle || 'Consulta con el taller para más detalles'} ·
                          Ingreso: {formatearFecha(orden.fecha_ingreso)}
                        </span>
                      </div>
                    </div>

                    {etapa >= 0 && (
                      <ol className="ls-pasos">
                        {ETAPAS.map((paso, i) => {
                          const Icono = paso.icono
                          const clases = [
                            'ls-paso',
                            i <= etapa ? 'hecho' : '',
                            i === etapa ? 'actual' : ''
                          ]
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
                                <Icono size={18} />
                              </div>
                              <div className="ls-paso-texto">
                                <strong>{paso.nombre}</strong>
                                <span>{paso.detalle}</span>
                              </div>
                            </li>
                          )
                        })}
                      </ol>
                    )}
                  </>
                )}
              </div>

              {resultado.historial?.length > 0 && (
                <div className="ls-tarjeta ls-historial">
                  <h3>Trabajos anteriores</h3>
                  <ul>
                    {resultado.historial.map((h) => {
                      const info = h.etapa >= 0 ? ETAPAS[h.etapa] : null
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

      {/* SERVICIOS */}
      <section id="servicios" className="ls-seccion alt">
        <div className="ls-contenedor">
          <div className="ls-cabecera-seccion">
            <div className="ls-etiqueta">
              <Wrench size={14} />
              Servicios
            </div>
            <h2>Lo que hacemos por tu vehículo</h2>
            <p>Cuidamos tu auto con trabajos claros, documentados y a tiempo.</p>
          </div>

          <div className="ls-grid-servicios">
            {SERVICIOS.map((s) => {
              const Icono = s.icono
              return (
                <article key={s.nombre} className="ls-servicio" style={{ '--c': s.color }}>
                  <div className="ls-servicio-icono">
                    <Icono size={22} strokeWidth={1.8} />
                  </div>
                  <h3>{s.nombre}</h3>
                  <p>{s.descripcion}</p>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      {/* CÓMO FUNCIONA */}
      <section id="como-funciona" className="ls-seccion">
        <div className="ls-contenedor">
          <div className="ls-cabecera-seccion">
            <div className="ls-etiqueta">
              <Smartphone size={14} />
              Cómo funciona
            </div>
            <h2>Seguimiento simple, en 3 pasos</h2>
            <p>Siempre informado, desde donde estés.</p>
          </div>

          <div className="ls-grid-pasos">
            {PASOS.map((p, i) => {
              const Icono = p.icono
              return (
                <div key={p.titulo} className="ls-info-paso">
                  <div className="ls-info-paso-icono">
                    <Icono size={22} />
                  </div>
                  <div>
                    <small>Paso {i + 1}</small>
                    <h3>{p.titulo}</h3>
                    <p>{p.detalle}</p>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="ls-cta">
            <button type="button" className="ls-boton-primario" onClick={irAlBuscador}>
              Consultar mi vehículo
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </section>

      {/* NOSOTROS */}
      <section id="nosotros" className="ls-seccion alt">
        <div className="ls-contenedor ls-nosotros">
          <div className="ls-nosotros-texto">
            <div className="ls-etiqueta">
              <ShieldCheck size={14} />
              Sobre nosotros
            </div>
            <h2>Un taller que trabaja con orden y transparencia</h2>
            {TALLER.nosotros.map((parrafo) => (
              <p key={parrafo}>{parrafo}</p>
            ))}
          </div>

          <div className="ls-valores">
            {VALORES.map((v) => {
              const Icono = v.icono
              return (
                <div key={v.titulo} className="ls-valor" style={{ '--c': v.color }}>
                  <div className="ls-valor-icono">
                    <Icono size={22} />
                  </div>
                  <div>
                    <h3>{v.titulo}</h3>
                    <p>{v.detalle}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* CONTACTO */}
      <section id="contacto" className="ls-seccion">
        <div className="ls-contenedor">
          <div className="ls-cabecera-seccion">
            <div className="ls-etiqueta">
              <Phone size={14} />
              Contacto
            </div>
            <h2>Visítanos o escríbenos</h2>
            <p>Estamos para ayudarte con tu vehículo.</p>
          </div>

          <div className="ls-contacto">
            <a className="ls-dato" href={enlaceMapa} target="_blank" rel="noreferrer">
              <div className="ls-dato-icono">
                <MapPin size={20} />
              </div>
              <div>
                <small>Dirección</small>
                <strong>{TALLER.direccion}</strong>
              </div>
            </a>

            <a className="ls-dato" href={`tel:${TALLER.telefono.replace(/\s/g, '')}`}>
              <div className="ls-dato-icono">
                <Phone size={20} />
              </div>
              <div>
                <small>Teléfono</small>
                <strong>{TALLER.telefono}</strong>
              </div>
            </a>

            <a className="ls-dato" href={`mailto:${TALLER.correo}`}>
              <div className="ls-dato-icono">
                <Mail size={20} />
              </div>
              <div>
                <small>Correo</small>
                <strong>{TALLER.correo}</strong>
              </div>
            </a>

            <div className="ls-dato">
              <div className="ls-dato-icono">
                <Clock size={20} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <small>Horario de atención</small>
                <ul className="ls-horario">
                  {TALLER.horario.map((h) => (
                    <li key={h.dias}>
                      {h.dias} <span>{h.horas}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="ls-contacto-acciones" style={{ marginTop: 16 }}>
            <a
              className="ls-boton-sec ls-boton-wsp"
              href={`https://wa.me/${TALLER.whatsapp}`}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={18} />
              Escribir por WhatsApp
            </a>
            <a className="ls-boton-sec" href={enlaceMapa} target="_blank" rel="noreferrer">
              <MapPin size={18} />
              Cómo llegar
            </a>
          </div>
        </div>
      </section>

      {/* PIE */}
      <footer className="ls-pie">
        <div>
          {TALLER.nombre} · {TALLER.eslogan}
        </div>
        <div>
          ¿Eres parte del equipo del taller?{' '}
          <button type="button" onClick={onIniciarSesion}>
            Inicia sesión aquí
          </button>
        </div>
      </footer>
    </div>
  )
}
