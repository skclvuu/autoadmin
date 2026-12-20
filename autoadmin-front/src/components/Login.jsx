import { useState } from 'react'
import { CLAVE_PLAN, PLANES_REGISTRO } from '../suscripcion/planes'
import {
  Wrench,
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowLeft,
  Loader2,
  ShieldCheck,
  Moon,
  Sun,
  ClipboardList,
  Car,
  Package,
  Bot,
  ArrowRight,
  Building2,
  Phone,
  MapPin,
  FileText,
  CheckCircle2
} from 'lucide-react'

const CLAVE_TEMA = 'temaMenuAutoAdmin'

const TEMAS = {
  oscuro: {
    fondo: '#070b14',
    tarjeta: '#121a29',
    borde: '#1f2b40',
    texto: '#f8fafc',
    secundario: '#94a3b8',
    boton: '#162033',
    campo: '#0d1424',
    sombra: '0 24px 60px rgba(0, 0, 0, 0.45)',
    insigniaFondo: '#111c30',
    insigniaBorde: '#1e3254',
    insigniaTexto: '#60a5fa',
    brillo: 'rgba(37, 99, 235, 0.25)'
  },
  claro: {
    fondo: '#f1f5f9',
    tarjeta: '#ffffff',
    borde: '#dbe3ee',
    texto: '#0f172a',
    secundario: '#64748b',
    boton: '#e2e8f0',
    campo: '#f8fafc',
    sombra: '0 24px 60px rgba(15, 23, 42, 0.12)',
    insigniaFondo: '#dbeafe',
    insigniaBorde: '#bfdbfe',
    insigniaTexto: '#1d4ed8',
    brillo: 'rgba(37, 99, 235, 0.18)'
  }
}

const FUNCIONES = [
  { texto: 'Órdenes de trabajo y seguimiento por patente', icono: ClipboardList },
  { texto: 'Clientes y vehículos por taller', icono: Car },
  { texto: 'Control de stock y alertas semanales por correo', icono: Package },
  { texto: 'Asistente administrativo con IA', icono: Bot }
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

const ESTILOS = `
.lg-root {
  min-height: 100vh;
  min-height: 100dvh;
  width: 100%;
  display: flex; flex-direction: column;
  background:
    radial-gradient(800px 420px at 12% -5%, var(--brillo), transparent 70%),
    radial-gradient(700px 380px at 95% 105%, color-mix(in srgb, #0891b2 20%, transparent), transparent 70%),
    var(--fondo);
  color: var(--texto);
  transition: background-color 0.25s ease, color 0.25s ease;
  font-family: inherit;
  overflow-x: clip;
}
.lg-root *, .lg-root *::before, .lg-root *::after { box-sizing: border-box; }
.lg-root button, .lg-root input { font-family: inherit; -webkit-tap-highlight-color: transparent; }

.lg-top {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 16px clamp(14px, 4vw, 40px);
}
.lg-volver, .lg-icono-btn {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 44px; border-radius: 10px;
  border: 1px solid var(--borde); background-color: var(--tarjeta);
  color: var(--texto); cursor: pointer; font-size: 13px; font-weight: 600;
}
.lg-volver { padding: 0 16px; }
.lg-volver svg { color: #2563eb; }
.lg-icono-btn { width: 44px; background-color: var(--boton); color: var(--secundario); }

.lg-centro {
  flex: 1;
  display: flex; align-items: center; justify-content: center;
  padding: 8px clamp(14px, 4vw, 40px) 40px;
}
.lg-card {
  width: 100%; max-width: 460px;
  display: grid; grid-template-columns: 1fr;
  background-color: var(--tarjeta);
  border: 1px solid var(--borde);
  border-radius: 24px;
  box-shadow: var(--sombra);
  overflow: hidden;
}

.lg-marca {
  display: none;
  position: relative; overflow: hidden;
  padding: 40px 36px;
  color: #ffffff;
  background: linear-gradient(160deg, #0f2a63 0%, #1d4ed8 55%, #0891b2 130%);
  flex-direction: column; justify-content: space-between; gap: 32px;
}
.lg-marca::before, .lg-marca::after {
  content: ''; position: absolute; border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.14);
  pointer-events: none;
}
.lg-marca::before { width: 340px; height: 340px; right: -120px; top: -100px; }
.lg-marca::after  { width: 240px; height: 240px; left: -90px; bottom: -80px; background: rgba(255, 255, 255, 0.04); }
.lg-marca-logo { display: flex; align-items: center; gap: 14px; position: relative; z-index: 1; }
.lg-logo {
  width: 48px; height: 48px; border-radius: 14px; flex-shrink: 0;
  background-color: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.25);
  display: flex; align-items: center; justify-content: center;
}
.lg-marca-logo strong { display: block; font-size: 24px; letter-spacing: -0.4px; line-height: 1.2; }
.lg-marca-logo span { font-size: 13px; color: #cbd5e1; }
.lg-marca-texto { position: relative; z-index: 1; }
.lg-marca-texto h2 { margin: 0 0 10px; font-size: 26px; line-height: 1.25; letter-spacing: -0.4px; }
.lg-marca-texto p { margin: 0 0 22px; font-size: 14px; line-height: 1.6; color: #dbeafe; }
.lg-funciones { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.lg-funciones li {
  display: flex; align-items: center; gap: 12px;
  font-size: 14px; font-weight: 500;
}
.lg-funciones li div {
  width: 34px; height: 34px; border-radius: 10px; flex-shrink: 0;
  background-color: rgba(255, 255, 255, 0.14);
  display: flex; align-items: center; justify-content: center;
}

.lg-form-panel { padding: clamp(26px, 5vw, 40px) clamp(20px, 5vw, 40px); }
.lg-marca-movil { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.lg-marca-movil .lg-logo { background-color: #2563eb; border: none; box-shadow: 0 6px 16px rgba(37, 99, 235, 0.35); width: 44px; height: 44px; }
.lg-marca-movil strong { display: block; font-size: 20px; letter-spacing: -0.4px; line-height: 1.2; }
.lg-marca-movil span { font-size: 12px; color: var(--secundario); }

.lg-tabs {
  display: grid; grid-template-columns: 1fr 1fr; gap: 6px;
  padding: 4px; margin-bottom: 20px;
  background-color: var(--campo);
  border: 1px solid var(--borde);
  border-radius: 12px;
}
.lg-tab {
  min-height: 38px; border: none; border-radius: 9px;
  background: transparent; color: var(--secundario);
  font-size: 13px; font-weight: 700; cursor: pointer;
  transition: background-color 0.2s ease, color 0.2s ease;
}
.lg-tab.activa {
  background-color: #2563eb;
  color: #ffffff;
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.28);
}

.lg-insignia {
  display: inline-flex; align-items: center; gap: 8px;
  background-color: var(--insignia-fondo); border: 1px solid var(--insignia-borde);
  color: var(--insignia-texto);
  padding: 6px 12px; border-radius: 999px;
  font-size: 12px; font-weight: 600; margin-bottom: 12px;
}
.lg-form-panel h1 { margin: 0 0 8px; font-size: clamp(24px, 5vw, 30px); font-weight: 800; letter-spacing: -0.6px; line-height: 1.15; }
.lg-subtitulo { margin: 0 0 18px; color: var(--secundario); font-size: 14px; line-height: 1.55; }

.lg-form { display: grid; gap: 13px; }
.lg-fila-doble {
  display: grid; grid-template-columns: 1fr; gap: 13px;
}
@media (min-width: 520px) {
  .lg-fila-doble { grid-template-columns: 1fr 1fr; }
}

.lg-campo-etiqueta { display: block; font-size: 12px; font-weight: 600; color: var(--secundario); margin-bottom: 6px; }
.lg-campo {
  display: flex; align-items: center; gap: 10px;
  min-height: 48px; padding: 0 14px;
  background-color: var(--campo); border: 1px solid var(--borde);
  border-radius: 12px;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}
.lg-campo:focus-within {
  border-color: #2563eb;
  box-shadow: 0 0 0 4px color-mix(in srgb, #2563eb 20%, transparent);
}
.lg-campo > svg { color: var(--secundario); flex-shrink: 0; }
.lg-campo input {
  flex: 1; min-width: 0; width: 100%;
  background: transparent; border: none; outline: none;
  color: var(--texto); font-size: 14px;
}
.lg-campo input::placeholder { color: var(--secundario); opacity: 1; }
.lg-campo input:-webkit-autofill {
  -webkit-text-fill-color: var(--texto);
  transition: background-color 9999s ease-out 0s;
}
.lg-ojo {
  width: 38px; height: 38px; margin-right: -8px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  background: none; border: none; border-radius: 8px;
  color: var(--secundario); cursor: pointer;
}

.lg-error {
  display: flex; align-items: flex-start; gap: 10px;
  padding: 12px 14px; border-radius: 12px; margin-bottom: 14px;
  font-size: 13px; line-height: 1.45;
  background-color: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.35);
  color: #ef4444;
}
.lg-error svg { flex-shrink: 0; margin-top: 1px; }

.lg-enviar {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  width: 100%; min-height: 50px; margin-top: 4px;
  border: none; border-radius: 12px;
  background-color: #2563eb; color: #ffffff;
  font-size: 15px; font-weight: 700; cursor: pointer;
  box-shadow: 0 8px 20px rgba(37, 99, 235, 0.3);
  transition: background-color 0.2s ease, transform 0.1s ease;
}
.lg-enviar:active:not(:disabled) { transform: scale(0.98); }
.lg-enviar:disabled { opacity: 0.65; cursor: not-allowed; }

.lg-planes { margin: 2px 0 16px; }
.lg-planes-cab { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 8px; }
.lg-mini-toggle { display: inline-flex; gap: 3px; padding: 3px; border: 1px solid var(--borde); border-radius: 10px; background-color: var(--campo); }
.lg-mini-toggle button { border: none; background: none; color: var(--secundario); font-size: 11px; font-weight: 700; padding: 5px 10px; border-radius: 7px; cursor: pointer; }
.lg-mini-toggle button.on { background-color: #2563eb; color: #ffffff; }
.lg-planes-grid { display: grid; grid-template-columns: 1fr; gap: 8px; }
@media (min-width: 520px) { .lg-planes-grid { grid-template-columns: 1fr 1fr; } }
.lg-plan-op { display: flex; gap: 10px; align-items: flex-start; width: 100%; text-align: left; padding: 11px 12px; border: 1px solid var(--borde); border-radius: 12px; background-color: var(--campo); color: var(--texto); cursor: pointer; font-family: inherit; }
.lg-plan-op.sel { border-color: #2563eb; box-shadow: 0 0 0 1px #2563eb; }
.lg-radio { position: relative; flex-shrink: 0; width: 16px; height: 16px; margin-top: 2px; border-radius: 50%; border: 2px solid var(--secundario); }
.lg-plan-op.sel .lg-radio { border-color: #2563eb; }
.lg-plan-op.sel .lg-radio::after { content: ''; position: absolute; inset: 2px; border-radius: 50%; background-color: #2563eb; }
.lg-plan-tx { display: grid; gap: 2px; min-width: 0; }
.lg-plan-tx strong { font-size: 14px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.lg-plan-tx em { font-style: normal; font-size: 10px; font-weight: 700; letter-spacing: 0.6px; text-transform: uppercase; padding: 2px 7px; border-radius: 999px; background-color: #2563eb; color: #ffffff; }
.lg-plan-precio { font-size: 13px; font-weight: 600; }
.lg-plan-resumen { font-size: 12px; color: var(--secundario); }
.lg-plan-nota { margin: 8px 2px 0; font-size: 12px; line-height: 1.5; color: var(--secundario); }

.lg-nota {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  margin: 18px 0 0; color: var(--secundario); font-size: 12px; text-align: center; line-height: 1.5;
}
.lg-nota svg { flex-shrink: 0; color: #059669; }

.lg-olvido-fila { display: flex; justify-content: flex-end; margin-top: -4px; }
.lg-enlace {
  background: none; border: none; padding: 6px 0; min-height: 32px;
  color: var(--insignia-texto); font-size: 13px; font-weight: 600; cursor: pointer;
}
.lg-enlace-centro { display: block; margin: 14px auto 0; }
.lg-exito {
  display: flex; align-items: flex-start; gap: 10px;
  padding: 12px 14px; border-radius: 12px; margin-bottom: 14px;
  font-size: 13px; line-height: 1.45;
  background-color: rgba(16, 185, 129, 0.1); border: 1px solid rgba(16, 185, 129, 0.35);
  color: #059669;
}
.lg-exito svg { flex-shrink: 0; margin-top: 1px; }

.lg-girar { animation: lg-girar 0.9s linear infinite; }
@keyframes lg-girar { to { transform: rotate(360deg); } }

@media (hover: hover) {
  .lg-volver:hover, .lg-icono-btn:hover { border-color: #2563eb; }
  .lg-enviar:hover:not(:disabled) { background-color: #1d4ed8; }
  .lg-ojo:hover { color: var(--texto); background-color: var(--boton); }
  .lg-tab:not(.activa):hover { color: var(--texto); }
}

@media (min-width: 900px) {
  .lg-card { max-width: 980px; grid-template-columns: 1.02fr 1.05fr; }
  .lg-marca { display: flex; }
  .lg-marca-movil { display: none; }
  .lg-form-panel { display: flex; flex-direction: column; justify-content: center; }
}

@media (prefers-reduced-motion: reduce) {
  .lg-root, .lg-campo, .lg-enviar, .lg-tab { transition: none; }
  .lg-girar { animation: none; }
}
`

const formatoClp = (n) => '$' + n.toLocaleString('es-CL')

// Plan y modalidad que la persona eligió en la página pública (si los hay)
function leerEleccionPlan() {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE_PLAN) || 'null')
    return {
      plan: PLANES_REGISTRO.some((p) => p.codigo === g?.plan) ? g.plan : 'profesional',
      facturacion: g?.facturacion === 'anual' ? 'anual' : 'mensual'
    }
  } catch {
    return { plan: 'profesional', facturacion: 'mensual' }
  }
}

export default function Login({ onLoginSuccess, onVolver, modoInicial = 'login', tokenInicial = '' }) {
  const [tema, setTema] = useState(leerTemaInicial)
  const [modo, setModo] = useState(modoInicial) // 'login' | 'registro' | 'olvido' | 'restablecer'

  // Campos compartidos
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mostrarClave, setMostrarClave] = useState(false)

  // Campos de creación de cuenta (taller)
  const [nombreTaller, setNombreTaller] = useState('')
  const [rutTaller, setRutTaller] = useState('')
  const [telefonoTaller, setTelefonoTaller] = useState('')
  const [direccionTaller, setDireccionTaller] = useState('')
  const [confirmarPassword, setConfirmarPassword] = useState('')

  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)
  const [exito, setExito] = useState('')

  // Plan elegido para después de la prueba gratuita (viene marcado desde la página pública)
  const [eleccion, setEleccion] = useState(leerEleccionPlan)
  const elegir = (cambio) => {
    const nueva = { ...eleccion, ...cambio }
    setEleccion(nueva)
    try {
      localStorage.setItem(CLAVE_PLAN, JSON.stringify(nueva))
    } catch {
      // Ignorar errores de almacenamiento
    }
  }

  const colores = TEMAS[tema]
  const esOscuro = tema === 'oscuro'
  const esRegistro = modo === 'registro'
  const esOlvido = modo === 'olvido'
  const esRestablecer = modo === 'restablecer'
  const esRecuperacion = esOlvido || esRestablecer

  const textoCargando = esRegistro
    ? 'Creando cuenta…'
    : esOlvido
      ? 'Enviando…'
      : esRestablecer
        ? 'Guardando…'
        : 'Ingresando…'
  const textoEnviar = esRegistro
    ? 'Crear cuenta y entrar'
    : esOlvido
      ? 'Enviar enlace de recuperación'
      : esRestablecer
        ? 'Guardar nueva contraseña'
        : 'Ingresar'

  const variablesTema = {
    '--fondo': colores.fondo,
    '--tarjeta': colores.tarjeta,
    '--borde': colores.borde,
    '--texto': colores.texto,
    '--secundario': colores.secundario,
    '--boton': colores.boton,
    '--campo': colores.campo,
    '--sombra': colores.sombra,
    '--brillo': colores.brillo,
    '--insignia-fondo': colores.insigniaFondo,
    '--insignia-borde': colores.insigniaBorde,
    '--insignia-texto': colores.insigniaTexto
  }

  const alternarTema = () => {
    const nuevo = esOscuro ? 'claro' : 'oscuro'
    setTema(nuevo)
    guardarTema(nuevo)
  }

  const cambiarModo = (nuevoModo) => {
    setModo(nuevoModo)
    setError('')
    setExito('')
    setMostrarClave(false)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setExito('')

    // 1) Pedir el enlace de recuperación
    if (esOlvido) {
      setCargando(true)
      try {
        const response = await fetch('/api/auth/olvide-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim() })
        })
        const data = await response.json().catch(() => ({}))
        if (!response.ok) {
          throw new Error(data.error || 'No se pudo enviar el correo de recuperación.')
        }
        setExito(
          data.mensaje ||
            'Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña. Revisa también la carpeta de spam.'
        )
      } catch (err) {
        setError(err.message || 'Ocurrió un error al procesar la solicitud.')
      } finally {
        setCargando(false)
      }
      return
    }

    // 2) Guardar la nueva contraseña (llega desde el enlace del correo)
    if (esRestablecer) {
      if (password.length < 6) {
        setError('La contraseña debe tener al menos 6 caracteres.')
        return
      }
      if (password !== confirmarPassword) {
        setError('Las contraseñas no coinciden.')
        return
      }
      setCargando(true)
      try {
        const response = await fetch('/api/auth/restablecer-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: tokenInicial, password })
        })
        const data = await response.json().catch(() => ({}))
        if (!response.ok) {
          throw new Error(data.error || 'El enlace no es válido o ya venció. Solicita uno nuevo.')
        }
        setPassword('')
        setConfirmarPassword('')
        setExito('Tu contraseña fue actualizada. Ya puedes iniciar sesión.')
        // Quita el token de la dirección para que no quede en el historial
        window.history.replaceState({}, '', window.location.pathname)
      } catch (err) {
        setError(err.message || 'Ocurrió un error al procesar la solicitud.')
      } finally {
        setCargando(false)
      }
      return
    }

    if (esRegistro) {
      if (!nombreTaller.trim()) {
        setError('Debes ingresar el nombre de tu taller.')
        return
      }
      if (password.length < 6) {
        setError('La contraseña debe tener al menos 6 caracteres.')
        return
      }
      if (password !== confirmarPassword) {
        setError('Las contraseñas no coinciden.')
        return
      }
    }

    setCargando(true)

    try {
      const endpoint = esRegistro ? '/api/auth/registro-taller' : '/api/auth/login'
      const payload = esRegistro
        ? {
            nombre_taller: nombreTaller.trim(),
            rut_taller: rutTaller.trim() || null,
            telefono_taller: telefonoTaller.trim() || null,
            direccion_taller: direccionTaller.trim() || null,
            email: email.trim(),
            password,
            plan: eleccion.plan,
            facturacion: eleccion.facturacion
          }
        : {
            email: email.trim(),
            password
          }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(
          data.error || (esRegistro ? 'No se pudo crear la cuenta del taller' : 'Credenciales inválidas')
        )
      }

      localStorage.setItem('token', data.token)
      localStorage.setItem('user', JSON.stringify(data.user))
      if (esRegistro) {
        try {
          localStorage.removeItem(CLAVE_PLAN)
        } catch {
          // Ignorar errores de almacenamiento
        }
      }
      onLoginSuccess(data.user)
    } catch (err) {
      setError(err.message || 'Ocurrió un error al procesar la solicitud.')
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="lg-root" style={variablesTema}>
      <style>{ESTILOS}</style>

      <div className="lg-top">
        {onVolver ? (
          <button type="button" className="lg-volver" onClick={onVolver}>
            <ArrowLeft size={16} />
            Volver al inicio
          </button>
        ) : (
          <span />
        )}

        <button
          type="button"
          className="lg-icono-btn"
          onClick={alternarTema}
          aria-label={esOscuro ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
        >
          {esOscuro ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>

      <div className="lg-centro">
        <div className="lg-card">
          <aside className="lg-marca" aria-hidden="true">
            <div className="lg-marca-logo">
              <div className="lg-logo">
                <Wrench size={24} color="#ffffff" />
              </div>
              <div>
                <strong>AutoAdmin</strong>
                <span>Plataforma de Gestión para Talleres Mecánicos</span>
              </div>
            </div>

            <div className="lg-marca-texto">
              <h2>Tu taller mecánico, ordenado y conectado</h2>
              <p>Gestiona las operaciones de tu taller y recibe resúmenes semanales de stock.</p>

              <ul className="lg-funciones">
                {FUNCIONES.map((f) => {
                  const Icono = f.icono
                  return (
                    <li key={f.texto}>
                      <div>
                        <Icono size={17} />
                      </div>
                      {f.texto}
                    </li>
                  )
                })}
              </ul>
            </div>
          </aside>

          <section className="lg-form-panel">
            <div className="lg-marca-movil">
              <div className="lg-logo">
                <Wrench size={22} color="#ffffff" />
              </div>
              <div>
                <strong>AutoAdmin</strong>
                <span>Plataforma para Talleres Mecánicos</span>
              </div>
            </div>

            {!esRecuperacion && (
            <div className="lg-tabs" role="tablist" aria-label="Modo de acceso">
              <button
                type="button"
                role="tab"
                aria-selected={!esRegistro}
                className={`lg-tab ${!esRegistro ? 'activa' : ''}`}
                onClick={() => cambiarModo('login')}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={esRegistro}
                className={`lg-tab ${esRegistro ? 'activa' : ''}`}
                onClick={() => cambiarModo('registro')}
              >
                Crear cuenta
              </button>
            </div>
            )}

            <div>
              <div className="lg-insignia">
                <ShieldCheck size={14} />
                {esRegistro ? 'Registro de nuevo taller mecánico' : esRecuperacion ? 'Recuperación de acceso' : 'Acceso para talleres registrados'}
              </div>
              <h1>{esRegistro ? 'Crear cuenta' : esOlvido ? 'Recuperar contraseña' : esRestablecer ? 'Nueva contraseña' : 'Bienvenido'}</h1>
              <p className="lg-subtitulo">
                {esRegistro
                  ? 'Registra tu taller para comenzar a administrar clientes, vehículos, órdenes e inventario.'
                  : esOlvido
                    ? 'Ingresa el correo de tu cuenta y te enviaremos un enlace para crear una nueva contraseña.'
                    : esRestablecer
                      ? 'Elige una nueva contraseña para tu cuenta.'
                      : 'Ingresa con tu cuenta para administrar tu taller mecánico.'}
              </p>
            </div>

            {error && (
              <div className="lg-error" role="alert">
                <AlertCircle size={18} />
                <span>{error}</span>
              </div>
            )}

            {exito && (
              <div className="lg-exito" role="status">
                <CheckCircle2 size={18} />
                <span>{exito}</span>
              </div>
            )}

            {exito && esRecuperacion ? (
              <button type="button" className="lg-enviar" onClick={() => cambiarModo('login')}>
                Ir a iniciar sesión
                <ArrowRight size={18} />
              </button>
            ) : (
            <>
            <form className="lg-form" onSubmit={handleSubmit}>
              {esRegistro && (
                <>
                  <div>
                    <label htmlFor="lg-nombre-taller" className="lg-campo-etiqueta">
                      Nombre del taller *
                    </label>
                    <div className="lg-campo">
                      <Building2 size={18} />
                      <input
                        id="lg-nombre-taller"
                        type="text"
                        value={nombreTaller}
                        onChange={(e) => setNombreTaller(e.target.value)}
                        placeholder="Ej: Taller Mecánico Los Andes"
                        required
                      />
                    </div>
                  </div>

                  <div className="lg-fila-doble">
                    <div>
                      <label htmlFor="lg-rut-taller" className="lg-campo-etiqueta">
                        RUT taller (opcional)
                      </label>
                      <div className="lg-campo">
                        <FileText size={18} />
                        <input
                          id="lg-rut-taller"
                          type="text"
                          value={rutTaller}
                          onChange={(e) => setRutTaller(e.target.value)}
                          placeholder="76.123.456-7"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="lg-tel-taller" className="lg-campo-etiqueta">
                        Teléfono (opcional)
                      </label>
                      <div className="lg-campo">
                        <Phone size={18} />
                        <input
                          id="lg-tel-taller"
                          type="tel"
                          value={telefonoTaller}
                          onChange={(e) => setTelefonoTaller(e.target.value)}
                          placeholder="+56 9 1234 5678"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="lg-dir-taller" className="lg-campo-etiqueta">
                      Dirección (opcional)
                    </label>
                    <div className="lg-campo">
                      <MapPin size={18} />
                      <input
                        id="lg-dir-taller"
                        type="text"
                        value={direccionTaller}
                        onChange={(e) => setDireccionTaller(e.target.value)}
                        placeholder="Av. Principal 123, Comuna"
                      />
                    </div>
                  </div>
                </>
              )}

              {!esRestablecer && (
              <div>
                <label htmlFor="lg-email" className="lg-campo-etiqueta">
                  {esRegistro ? 'Correo del administrador *' : 'Correo de acceso'}
                </label>
                <div className="lg-campo">
                  <Mail size={19} />
                  <input
                    id="lg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Correo electrónico"
                    autoComplete={esRegistro ? 'email' : 'username'}
                    required
                  />
                </div>
              </div>
              )}

              {!esOlvido && (
              <div className={esRegistro || esRestablecer ? 'lg-fila-doble' : undefined}>
                <div>
                  <label htmlFor="lg-clave" className="lg-campo-etiqueta">
                    {esRegistro ? 'Contraseña (mín. 6) *' : esRestablecer ? 'Nueva contraseña (mín. 6) *' : 'Contraseña'}
                  </label>
                  <div className="lg-campo">
                    <Lock size={19} />
                    <input
                      id="lg-clave"
                      type={mostrarClave ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Contraseña"
                      autoComplete={esRegistro || esRestablecer ? 'new-password' : 'current-password'}
                      required
                    />
                    <button
                      type="button"
                      className="lg-ojo"
                      onClick={() => setMostrarClave((v) => !v)}
                      aria-label={mostrarClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    >
                      {mostrarClave ? <EyeOff size={19} /> : <Eye size={19} />}
                    </button>
                  </div>
                </div>

                {(esRegistro || esRestablecer) && (
                  <div>
                    <label htmlFor="lg-clave-confirmar" className="lg-campo-etiqueta">
                      Confirmar contraseña *
                    </label>
                    <div className="lg-campo">
                      <Lock size={19} />
                      <input
                        id="lg-clave-confirmar"
                        type={mostrarClave ? 'text' : 'password'}
                        value={confirmarPassword}
                        onChange={(e) => setConfirmarPassword(e.target.value)}
                        placeholder="Repite la contraseña"
                        autoComplete="new-password"
                        required
                      />
                    </div>
                  </div>
                )}
              </div>
              )}

              {modo === 'login' && (
                <div className="lg-olvido-fila">
                  <button type="button" className="lg-enlace" onClick={() => cambiarModo('olvido')}>
                    ¿Olvidaste tu contraseña?
                  </button>
                </div>
              )}

              {esRegistro && (
                <div className="lg-planes">
                  <div className="lg-planes-cab">
                    <span className="lg-campo-etiqueta" style={{ margin: 0 }}>Plan para después de la prueba</span>
                    <div className="lg-mini-toggle" role="group" aria-label="Modalidad de pago">
                      <button type="button" className={eleccion.facturacion === 'mensual' ? 'on' : ''} onClick={() => elegir({ facturacion: 'mensual' })}>
                        Mensual
                      </button>
                      <button type="button" className={eleccion.facturacion === 'anual' ? 'on' : ''} onClick={() => elegir({ facturacion: 'anual' })}>
                        Anual ≈ 5 % dto.
                      </button>
                    </div>
                  </div>
                  <div className="lg-planes-grid" role="radiogroup" aria-label="Plan">
                    {PLANES_REGISTRO.map((p) => {
                      const anual = eleccion.facturacion === 'anual'
                      const sel = eleccion.plan === p.codigo
                      return (
                        <button
                          key={p.codigo}
                          type="button"
                          role="radio"
                          aria-checked={sel}
                          className={`lg-plan-op${sel ? ' sel' : ''}`}
                          onClick={() => elegir({ plan: p.codigo })}
                        >
                          <span className="lg-radio" />
                          <span className="lg-plan-tx">
                            <strong>{p.nombre}{p.recomendado && <em>Recomendado</em>}</strong>
                            <span className="lg-plan-precio">{formatoClp(anual ? p.anual : p.mensual)} {anual ? '/año' : '/mes'} · IVA incluido</span>
                            <span className="lg-plan-resumen">{p.resumen}</span>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  <p className="lg-plan-nota">
                    14 días gratis con todas las funciones del plan Profesional. Sin tarjeta y sin cobros
                    automáticos: al terminar, continúas con el plan que elijas.
                  </p>
                </div>
              )}

              <button type="submit" className="lg-enviar" disabled={cargando}>
                {cargando ? (
                  <>
                    <Loader2 size={18} className="lg-girar" />
                    {textoCargando}
                  </>
                ) : (
                  <>
                    {textoEnviar}
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </form>
            {esRecuperacion && (
              <button type="button" className="lg-enlace lg-enlace-centro" onClick={() => cambiarModo('login')}>
                Volver a iniciar sesión
              </button>
            )}
            </>
            )}

            <p className="lg-nota">
              <ShieldCheck size={15} />
              AutoAdmin © 2026 · Plataforma de Gestión para Talleres Mecánicos
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}