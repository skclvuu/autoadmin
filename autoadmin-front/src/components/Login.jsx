import { useState } from 'react'
import {
  Wrench,
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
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
  BellRing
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

.lg-form-panel { padding: clamp(26px, 5vw, 44px) clamp(20px, 5vw, 40px); }
.lg-marca-movil { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.lg-marca-movil .lg-logo { background-color: #2563eb; border: none; box-shadow: 0 6px 16px rgba(37, 99, 235, 0.35); width: 44px; height: 44px; }
.lg-marca-movil strong { display: block; font-size: 20px; letter-spacing: -0.4px; line-height: 1.2; }
.lg-marca-movil span { font-size: 12px; color: var(--secundario); }

.lg-tabs {
  display: grid; grid-template-columns: 1fr 1fr; gap: 6px;
  padding: 4px; border-radius: 12px;
  background-color: var(--campo); border: 1px solid var(--borde);
  margin-bottom: 18px;
}
.lg-tab {
  min-height: 40px; border: none; border-radius: 9px;
  background: transparent; color: var(--secundario);
  font-size: 13px; font-weight: 700; cursor: pointer;
}
.lg-tab.activa {
  background-color: #2563eb; color: #ffffff;
}

.lg-insignia {
  display: inline-flex; align-items: center; gap: 8px;
  background-color: var(--insignia-fondo); border: 1px solid var(--insignia-borde);
  color: var(--insignia-texto);
  padding: 6px 12px; border-radius: 999px;
  font-size: 12px; font-weight: 600; margin-bottom: 12px;
}
.lg-form-panel h1 { margin: 0 0 8px; font-size: clamp(24px, 5vw, 30px); font-weight: 800; letter-spacing: -0.6px; line-height: 1.15; }
.lg-subtitulo { margin: 0 0 20px; color: var(--secundario); font-size: 14px; line-height: 1.55; }

.lg-form { display: grid; gap: 14px; }
.lg-campo-etiqueta { display: block; font-size: 12px; font-weight: 600; color: var(--secundario); margin-bottom: 6px; }
.lg-campo {
  display: flex; align-items: center; gap: 10px;
  min-height: 50px; padding: 0 14px;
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
  color: var(--texto); font-size: 15px;
}
.lg-campo input::placeholder { color: var(--secundario); opacity: 1; }
.lg-campo input:-webkit-autofill {
  -webkit-text-fill-color: var(--texto);
  transition: background-color 9999s ease-out 0s;
}
.lg-ojo {
  width: 40px; height: 40px; margin-right: -8px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  background: none; border: none; border-radius: 8px;
  color: var(--secundario); cursor: pointer;
}

.lg-check {
  display: flex; align-items: flex-start; gap: 10px;
  font-size: 13px; color: var(--secundario); line-height: 1.45; cursor: pointer;
}
.lg-check input { margin-top: 2px; accent-color: #2563eb; width: 16px; height: 16px; flex-shrink: 0; }

.lg-error, .lg-exito {
  display: flex; align-items: flex-start; gap: 10px;
  padding: 12px 14px; border-radius: 12px; margin-bottom: 14px;
  font-size: 13.5px; line-height: 1.45;
}
.lg-error {
  background-color: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.35);
  color: #ef4444;
}
.lg-exito {
  background-color: rgba(5, 150, 105, 0.12); border: 1px solid rgba(5, 150, 105, 0.35);
  color: #10b981;
}
.lg-error svg, .lg-exito svg { flex-shrink: 0; margin-top: 1px; }

.lg-enviar {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  width: 100%; min-height: 52px; margin-top: 4px;
  border: none; border-radius: 12px;
  background-color: #2563eb; color: #ffffff;
  font-size: 15px; font-weight: 700; cursor: pointer;
  box-shadow: 0 8px 20px rgba(37, 99, 235, 0.3);
  transition: background-color 0.2s ease, transform 0.1s ease;
}
.lg-enviar:active:not(:disabled) { transform: scale(0.98); }
.lg-enviar:disabled { opacity: 0.65; cursor: not-allowed; }

.lg-nota {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  margin: 18px 0 0; color: var(--secundario); font-size: 12px; text-align: center; line-height: 1.5;
}
.lg-nota svg { flex-shrink: 0; color: #059669; }

.lg-girar { animation: lg-girar 0.9s linear infinite; }
@keyframes lg-girar { to { transform: rotate(360deg); } }

@media (hover: hover) {
  .lg-volver:hover, .lg-icono-btn:hover { border-color: #2563eb; }
  .lg-enviar:hover:not(:disabled) { background-color: #1d4ed8; }
  .lg-ojo:hover { color: var(--texto); background-color: var(--boton); }
}

@media (min-width: 900px) {
  .lg-card { max-width: 980px; grid-template-columns: 1.05fr 1fr; }
  .lg-marca { display: flex; }
  .lg-marca-movil { display: none; }
  .lg-form-panel { display: flex; flex-direction: column; justify-content: center; }
}

@media (prefers-reduced-motion: reduce) {
  .lg-root, .lg-campo, .lg-enviar { transition: none; }
  .lg-girar { animation: none; }
}
`

export default function Login({ onLoginSuccess, onVolver }) {
  const [tema, setTema] = useState(leerTemaInicial)
  const [modo, setModo] = useState('login') // 'login' | 'registro'
  const [nombreTaller, setNombreTaller] = useState('')
  const [email, setEmail] = useState('')
  const [correoStock, setCorreoStock] = useState('')
  const [mismoCorreoStock, setMismoCorreoStock] = useState(true)
  const [password, setPassword] = useState('')
  const [mostrarClave, setMostrarClave] = useState(false)
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')
  const [cargando, setCargando] = useState(false)

  const colores = TEMAS[tema]
  const esOscuro = tema === 'oscuro'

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
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setExito('')
    setCargando(true)

    const correoLimpio = email.trim()
    const correoAlertaStock = mismoCorreoStock ? correoLimpio : correoStock.trim()

    try {
      if (modo === 'registro') {
        if (!nombreTaller.trim()) {
          throw new Error('Ingresa el nombre de tu taller.')
        }
        if (!correoAlertaStock) {
          throw new Error('Ingresa el correo del taller para las notificaciones semanales de stock.')
        }

        const response = await fetch('/api/auth/registro', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nombre_taller: nombreTaller.trim(),
            email: correoLimpio,
            correo_stock: correoAlertaStock,
            notificacion_stock_semanal: true,
            plan: 'pago',
            password
          })
        })

        const data = await response.json().catch(() => ({}))

        if (!response.ok) {
          throw new Error(data.error || 'No se pudo crear la cuenta del taller.')
        }

        if (data.token && data.user) {
          localStorage.setItem('token', data.token)
          localStorage.setItem('user', JSON.stringify(data.user))
          onLoginSuccess(data.user)
          return
        }

        setExito('Cuenta creada. Revisa tu correo o inicia sesión con tus credenciales.')
        setModo('login')
        setPassword('')
        return
      }

      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: correoLimpio, password })
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(data.error || 'Credenciales inválidas')
      }

      localStorage.setItem('token', data.token)
      localStorage.setItem('user', JSON.stringify(data.user))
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
              <p>Contrata el servicio para tu taller, gestiona operaciones y recibe resúmenes semanales de stock.</p>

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

            <div className="lg-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={modo === 'login'}
                className={`lg-tab ${modo === 'login' ? 'activa' : ''}`}
                onClick={() => cambiarModo('login')}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={modo === 'registro'}
                className={`lg-tab ${modo === 'registro' ? 'activa' : ''}`}
                onClick={() => cambiarModo('registro')}
              >
                Crear cuenta / Plan
              </button>
            </div>

            <div>
              <div className="lg-insignia">
                <ShieldCheck size={14} />
                {modo === 'registro' ? 'Cuenta de pago · Notificación semanal de stock' : 'Acceso para talleres registrados'}
              </div>
              <h1>{modo === 'registro' ? 'Registra tu taller' : 'Bienvenido'}</h1>
              <p className="lg-subtitulo">
                {modo === 'registro'
                  ? 'Crea tu cuenta y define el correo donde llegará el reporte semanal de inventario.'
                  : 'Ingresa con tu cuenta para administrar tu taller mecánico.'}
              </p>
            </div>

            {exito && (
              <div className="lg-exito" role="status">
                <CheckCircle2 size={18} />
                <span>{exito}</span>
              </div>
            )}

            {error && (
              <div className="lg-error" role="alert">
                <AlertCircle size={18} />
                <span>{error}</span>
              </div>
            )}

            <form className="lg-form" onSubmit={handleSubmit}>
              {modo === 'registro' && (
                <div>
                  <label htmlFor="lg-taller" className="lg-campo-etiqueta">
                    Nombre del taller
                  </label>
                  <div className="lg-campo">
                    <Building2 size={19} />
                    <input
                      id="lg-taller"
                      type="text"
                      value={nombreTaller}
                      onChange={(e) => setNombreTaller(e.target.value)}
                      placeholder="Ej: Taller Mecánico Central"
                      required
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="lg-email" className="lg-campo-etiqueta">
                  Correo de acceso
                </label>
                <div className="lg-campo">
                  <Mail size={19} />
                  <input
                    id="lg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Correo electrónico"
                    autoComplete="username"
                    required
                  />
                </div>
              </div>

              {modo === 'registro' && (
                <div>
                  <label className="lg-check">
                    <input
                      type="checkbox"
                      checked={mismoCorreoStock}
                      onChange={(e) => setMismoCorreoStock(e.target.checked)}
                    />
                    <span>Usar este mismo correo para la notificación semanal de stock</span>
                  </label>

                  {!mismoCorreoStock && (
                    <div style={{ marginTop: 10 }}>
                      <label htmlFor="lg-correo-stock" className="lg-campo-etiqueta">
                        Correo del taller para alerta semanal de stock
                      </label>
                      <div className="lg-campo">
                        <BellRing size={19} />
                        <input
                          id="lg-correo-stock"
                          type="email"
                          value={correoStock}
                          onChange={(e) => setCorreoStock(e.target.value)}
                          placeholder="stock@taller.cl"
                          required
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label htmlFor="lg-clave" className="lg-campo-etiqueta">
                  Contraseña
                </label>
                <div className="lg-campo">
                  <Lock size={19} />
                  <input
                    id="lg-clave"
                    type={mostrarClave ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Contraseña"
                    autoComplete={modo === 'registro' ? 'new-password' : 'current-password'}
                    minLength={modo === 'registro' ? 6 : undefined}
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

              <button type="submit" className="lg-enviar" disabled={cargando}>
                {cargando ? (
                  <>
                    <Loader2 size={18} className="lg-girar" />
                    {modo === 'registro' ? 'Creando cuenta…' : 'Ingresando…'}
                  </>
                ) : (
                  <>
                    {modo === 'registro' ? 'Crear cuenta y activar' : 'Ingresar'}
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </form>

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