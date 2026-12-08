import { useEffect, useRef, useState } from 'react'
import {
  Search,
  CarFront,
  UserRound,
  ClipboardList,
  Bot,
  RefreshCw,
  AlertCircle,
  AlertTriangle,
  Info,
  Sparkles,
  ShieldCheck,
  Clock3,
  Wrench,
  History,
  Trash2
} from 'lucide-react'

const STORAGE_KEY = 'autoadmin_historial_patentes'

// ==========================================
// FUNCIONES DE FORMATO
// ==========================================

const dinero = (valor) =>
  new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0
  }).format(Number(valor) || 0)

function fechaChile(valor) {
  if (!valor) return 'Sin fecha'

  const fecha = new Date(valor)

  if (Number.isNaN(fecha.getTime())) {
    return 'Sin fecha'
  }

  return fecha.toLocaleDateString('es-CL', {
    timeZone: 'UTC'
  })
}

function coloresEstado(estado) {
  const valor = String(estado || '').toLowerCase()

  if (valor.includes('termin') || valor.includes('finaliz')) {
    return {
      fondo: '#dcfce7',
      texto: '#166534'
    }
  }

  if (valor.includes('proceso')) {
    return {
      fondo: '#dbeafe',
      texto: '#1d4ed8'
    }
  }

  if (valor.includes('pendiente')) {
    return {
      fondo: '#ffedd5',
      texto: '#c2410c'
    }
  }

  if (valor.includes('ingres')) {
    return {
      fondo: '#fef3c7',
      texto: '#92400e'
    }
  }

  return {
    fondo: '#e2e8f0',
    texto: '#475569'
  }
}

function mostrarDato(valor) {
  return valor === null ||
    valor === undefined ||
    valor === ''
    ? 'Sin registrar'
    : valor
}

// ==========================================
// SEPARAR RESPUESTA DE GEMINI
// ==========================================

function separarRecomendacion(texto) {
  const contenido = String(texto || '')
    .replace(/\r\n/g, '\n')
    .replace(/\*\*/g, '')
    .trim()

  if (!contenido) {
    return {
      falla: '',
      recomendacion: ''
    }
  }

  const coincidencia = contenido.match(
    /posible falla futura\s*:\s*([\s\S]*?)\s*se recomienda\s*:\s*([\s\S]*)/i
  )

  if (coincidencia) {
    return {
      falla: coincidencia[1].trim(),
      recomendacion: coincidencia[2].trim()
    }
  }

  return {
    falla: '',
    recomendacion: contenido
  }
}

// ==========================================
// CONSULTAS AL BACKEND
// ==========================================

async function consultarAPI(ruta, opciones = {}) {
  const token = localStorage.getItem('token')

  const respuesta = await fetch(ruta, {
    ...opciones,
    headers: {
      Accept: 'application/json',
      ...(token
        ? { Authorization: `Bearer ${token}` }
        : {}),
      ...(opciones.body
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...opciones.headers
    }
  })

  const datos = await respuesta
    .json()
    .catch(() => ({}))

  if (!respuesta.ok) {
    if (respuesta.status === 401) {
      throw new Error(
        'Tu sesión ha expirado. Vuelve a iniciar sesión.'
      )
    }

    throw new Error(
      datos.error ||
      datos.mensaje ||
      `Error HTTP ${respuesta.status}`
    )
  }

  return datos
}

// ==========================================
// FICHA DE DATOS
// ==========================================

function Ficha({ campos }) {
  return (
    <div className="aa-consulta-ficha">
      {campos.map(([etiqueta, valor]) => (
        <div key={etiqueta} className="aa-consulta-ficha-item">
          <span className="aa-consulta-etiqueta">
            {etiqueta}
          </span>

          <strong className="aa-consulta-valor">
            {mostrarDato(valor)}
          </strong>
        </div>
      ))}
    </div>
  )
}

// ==========================================
// COMPONENTE PRINCIPAL
// ==========================================

export default function ConsultaPatente({
  seccionActiva = 'consultar',
  onCambiarSeccion,
  // Modo ventana flotante (buscador de la pantalla de inicio): consulta sola al abrir y sin título ni formulario
  patenteInicial = '',
  modoModal = false
}) {
  const [patente, setPatente] = useState('')
  const [datos, setDatos] = useState(null)

  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')

  const [cargandoIA, setCargandoIA] = useState(false)
  const [recomendacionIA, setRecomendacionIA] = useState('')
  const [errorIA, setErrorIA] = useState('')
  const [informacionIA, setInformacionIA] = useState(null)

  const [historialConsultas, setHistorialConsultas] = useState(() => {
    try {
      const guardado = localStorage.getItem(STORAGE_KEY)
      return guardado ? JSON.parse(guardado) : []
    } catch {
      return []
    }
  })
  const [busquedaHistorial, setBusquedaHistorial] = useState('')

  const controladorConsultaRef = useRef(null)
  const controladorIARef = useRef(null)
  const ultimaConsultaRef = useRef(0)

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(historialConsultas)
      )
    } catch {
      // Ignorar si localStorage no está disponible
    }
  }, [historialConsultas])

  useEffect(() => {
    return () => {
      controladorConsultaRef.current?.abort()
      controladorIARef.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (patenteInicial) buscarPatente(null, patenteInicial)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patenteInicial])

  const registrarEnHistorial = (patenteConsultada, vehiculoEncontrado, detalleError = '') => {
    const patenteLimpia = String(patenteConsultada || '').trim().toUpperCase()
    const resumen = vehiculoEncontrado
      ? `${vehiculoEncontrado.marca || ''} ${vehiculoEncontrado.modelo || ''} ${vehiculoEncontrado.anio ? `(${vehiculoEncontrado.anio})` : ''}`.trim()
      : detalleError || 'No encontrado'

    const cliente =
      vehiculoEncontrado?.nombre_cliente ||
      vehiculoEncontrado?.cliente ||
      '-'

    const nuevoRegistro = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      patente: vehiculoEncontrado?.patente || patenteLimpia,
      resumen: resumen || 'Sin datos registrados',
      cliente,
      fecha: new Date().toLocaleString('es-CL')
    }

    setHistorialConsultas((prev) =>
      [nuevoRegistro, ...prev.filter((item) => item.patente !== nuevoRegistro.patente)].slice(0, 100)
    )
  }

  const limpiarHistorialConsultas = () => {
    setHistorialConsultas([])
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Ignorar errores de almacenamiento
    }
  }

  // ==========================================
  // BUSCAR VEHÍCULO
  // ==========================================

  const buscarPatente = async (evento, patenteForzada = null) => {
    if (evento) evento.preventDefault()

    const patenteBuscada = (patenteForzada ?? patente).trim().toUpperCase()

    if (!patenteBuscada) return

    setPatente(patenteBuscada)

    if (onCambiarSeccion && seccionActiva !== 'consultar') {
      onCambiarSeccion('consultar')
    }

    controladorConsultaRef.current?.abort()
    controladorIARef.current?.abort()

    const controlador = new AbortController()
    controladorConsultaRef.current = controlador

    ultimaConsultaRef.current += 1

    setCargando(true)
    setCargandoIA(false)
    setError('')
    setErrorIA('')
    setDatos(null)
    setRecomendacionIA('')
    setInformacionIA(null)

    try {
      const resultado = await consultarAPI(
        `/api/consulta/${encodeURIComponent(patenteBuscada)}`,
        {
          method: 'GET',
          signal: controlador.signal
        }
      )

      if (!resultado?.vehiculo) {
        throw new Error(
          'El servidor no devolvió información del vehículo.'
        )
      }

      if (!controlador.signal.aborted) {
        setDatos({
          vehiculo: resultado.vehiculo,
          historial: Array.isArray(resultado.historial)
            ? resultado.historial
            : []
        })
        registrarEnHistorial(patenteBuscada, resultado.vehiculo)
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error(
          'Error al consultar patente:',
          err
        )

        setError(
          err.message ||
          'Error al comunicarse con el servidor.'
        )
        registrarEnHistorial(patenteBuscada, null, 'No encontrado')
      }
    } finally {
      if (!controlador.signal.aborted) {
        setCargando(false)
      }
    }
  }

  // ==========================================
  // SOLICITAR RECOMENDACIÓN A GEMINI
  // ==========================================

  const analizarHistorial = async () => {
    const vehiculo = datos?.vehiculo

    if (!vehiculo?.patente || cargandoIA) return

    controladorIARef.current?.abort()

    const controlador = new AbortController()
    controladorIARef.current = controlador

    const numeroConsulta = ++ultimaConsultaRef.current

    setCargandoIA(true)
    setErrorIA('')
    setRecomendacionIA('')
    setInformacionIA(null)

    try {
      const resultado = await consultarAPI(
        '/api/ia/analizar-vehiculo',
        {
          method: 'POST',
          signal: controlador.signal,
          body: JSON.stringify({
            patente: vehiculo.patente
          })
        }
      )

      if (
        controlador.signal.aborted ||
        numeroConsulta !== ultimaConsultaRef.current
      ) {
        return
      }

      if (!resultado?.analisis) {
        throw new Error(
          'Gemini no devolvió una recomendación válida.'
        )
      }

      setRecomendacionIA(resultado.analisis)

      setInformacionIA({
        modelo: resultado.modelo,
        ordenes: resultado.ordenes_analizadas,
        fecha: resultado.fecha_analisis
      })
    } catch (err) {
      if (
        err.name !== 'AbortError' &&
        numeroConsulta === ultimaConsultaRef.current
      ) {
        console.error(
          'Error al consultar Gemini:',
          err
        )

        setErrorIA(
          err.message ||
          'No fue posible obtener la recomendación.'
        )
      }
    } finally {
      if (
        !controlador.signal.aborted &&
        numeroConsulta === ultimaConsultaRef.current
      ) {
        setCargandoIA(false)
      }
    }
  }

  const historialOrdenes = datos?.historial || []
  const vehiculo = datos?.vehiculo
  const recomendacion = separarRecomendacion(recomendacionIA)

  const estilosComunes = (
    <style>{`
      .aa-consulta-patente {
        width: 100%;
        max-width: 100%;
        min-width: 0;
        font-family: Inter, "Segoe UI", Arial, sans-serif;
        font-size: 14px;
        color: var(--text-main, #0f172a);
        padding-bottom: 96px;
      }

      .aa-consulta-patente *,
      .aa-consulta-patente *::before,
      .aa-consulta-patente *::after {
        box-sizing: border-box;
      }

      .aa-consulta-titulo {
        font-size: clamp(20px, 2.4vw, 24px);
        font-weight: 700;
        color: var(--text-main, #0f172a);
        margin: 0 0 7px;
        line-height: 1.25;
      }

      .aa-consulta-subtitulo {
        color: var(--text-muted, #64748b);
        font-size: 13px;
        margin: 0 0 22px;
        line-height: 1.5;
      }

      .aa-consulta-tarjeta,
      .aa-consulta-ia {
        width: 100%;
        min-width: 0;
        background: var(--bg-card, #ffffff);
        border: 1px solid var(--border-color, #e2e8f0);
        border-radius: 12px;
        padding: 22px;
        margin-bottom: 20px;
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05);
      }

      .aa-consulta-tarjeta h3,
      .aa-consulta-ia h3 {
        font-size: 17px;
        color: var(--text-main, #0f172a);
        margin: 0;
        line-height: 1.3;
      }

      .aa-consulta-formulario {
        display: flex;
        gap: 12px;
        flex-wrap: wrap;
        align-items: stretch;
        margin-top: 18px;
      }

      .aa-consulta-input {
        flex: 1 1 220px;
        min-width: 0;
        width: 100%;
        padding: 12px 15px;
        border: 1px solid var(--border-color, #cbd5e1);
        border-radius: 8px;
        font: inherit;
        font-size: 15px;
        color: var(--text-main, #0f172a);
        background: transparent;
        text-transform: uppercase;
        letter-spacing: 1px;
        font-weight: 600;
      }

      .aa-consulta-input:focus {
        outline: 2px solid #93c5fd;
        border-color: #2563eb;
      }

      .aa-consulta-input-historial {
        text-transform: none;
        letter-spacing: normal;
        font-weight: 400;
        font-size: 14px;
        padding: 9px 13px;
      }

      .aa-consulta-boton {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 9px;
        padding: 12px 20px;
        background: #2563eb;
        color: #ffffff;
        border: 1px solid #2563eb;
        border-radius: 8px;
        cursor: pointer;
        font: inherit;
        font-size: 14px;
        font-weight: 600;
        white-space: nowrap;
      }

      .aa-consulta-boton:disabled {
        opacity: .6;
        cursor: not-allowed;
      }

      .aa-consulta-boton-ia {
        background: #7c3aed;
        border-color: #7c3aed;
      }

      .aa-consulta-boton-secundario {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 7px 12px;
        background: #eff6ff;
        color: #1d4ed8;
        border: 1px solid #bfdbfe;
        border-radius: 7px;
        cursor: pointer;
        font: inherit;
        font-size: 12px;
        font-weight: 600;
        white-space: nowrap;
      }

      .aa-consulta-boton-peligro {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 9px 14px;
        background: transparent;
        color: #dc2626;
        border: 1px solid #fecaca;
        border-radius: 8px;
        cursor: pointer;
        font: inherit;
        font-size: 13px;
        font-weight: 600;
        white-space: nowrap;
      }

      .aa-consulta-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 20px;
        margin-bottom: 20px;
      }

      .aa-consulta-grid .aa-consulta-tarjeta {
        margin-bottom: 0;
      }

      .aa-consulta-ficha {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 16px 20px;
        margin-top: 16px;
      }

      .aa-consulta-ficha-item {
        min-width: 0;
      }

      .aa-consulta-etiqueta {
        display: block;
        color: var(--text-muted, #64748b);
        font-size: 12px;
        margin-bottom: 4px;
      }

      .aa-consulta-valor {
        display: block;
        font-size: 14px;
        font-weight: 600;
        color: var(--text-main, #0f172a);
        overflow-wrap: anywhere;
        word-break: break-word;
      }

      .aa-consulta-seccion-titulo {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-bottom: 16px;
      }

      .aa-consulta-historial-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 12px;
        margin-bottom: 18px;
      }

      .aa-consulta-historial-controles {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 10px;
        flex: 1 1 300px;
        justify-content: flex-end;
      }

      .aa-consulta-badge {
        background: #eff6ff;
        color: #1d4ed8;
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 600;
      }

      .aa-consulta-tabla-wrap {
        width: 100%;
        max-width: 100%;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
      }

      .aa-consulta-tabla {
        width: 100%;
        min-width: 580px;
        border-collapse: collapse;
        text-align: left;
        font-size: 13px;
      }

      .aa-consulta-tabla th {
        padding: 12px 10px;
        color: var(--text-muted, #64748b);
        border-bottom: 2px solid var(--border-color, #e2e8f0);
        font-weight: 600;
        white-space: nowrap;
      }

      .aa-consulta-tabla td {
        padding: 13px 10px;
        border-bottom: 1px solid var(--border-color, #e2e8f0);
        vertical-align: middle;
      }

      /* ASISTENTE IA */

      .aa-consulta-ia {
        position: relative;
        overflow: hidden;
      }

      .aa-consulta-ia::before {
        content: "";
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 4px;
        background: linear-gradient(90deg, #2563eb, #8b5cf6, #ec4899);
      }

      .aa-consulta-ia-estado {
        display: flex;
        align-items: flex-start;
        gap: 9px;
        padding: 13px 15px;
        border: 1px solid #ddd6fe;
        background: #f5f3ff;
        border-radius: 9px;
        color: #6d28d9;
        font-size: 13px;
        line-height: 1.55;
        margin-bottom: 16px;
      }

      .aa-consulta-ia-cabecera {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 14px;
        margin-bottom: 16px;
      }

      .aa-consulta-ia-cabecera > div {
        min-width: 0;
      }

      .aa-consulta-ia-cabecera strong {
        display: block;
        font-size: 15px;
        overflow-wrap: anywhere;
      }

      .aa-consulta-ia-cabecera span {
        display: block;
        margin-top: 4px;
        color: var(--text-muted, #64748b);
        font-size: 12px;
      }

      .aa-consulta-ia-resultado {
        display: grid;
        gap: 14px;
      }

      .aa-consulta-ia-tarjeta {
        padding: 18px;
        border-radius: 12px;
        border: 1px solid var(--border-color, #e2e8f0);
        min-width: 0;
      }

      .aa-consulta-ia-falla {
        background: #fffbeb;
        border-color: #fde68a;
      }

      .aa-consulta-ia-revision {
        background: #f0fdf4;
        border-color: #bbf7d0;
      }

      .aa-consulta-ia-tarjeta-titulo {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-bottom: 10px;
        font-size: 15px;
        font-weight: 700;
      }

      .aa-consulta-ia-falla .aa-consulta-ia-tarjeta-titulo {
        color: #92400e;
      }

      .aa-consulta-ia-revision .aa-consulta-ia-tarjeta-titulo {
        color: #166534;
      }

      .aa-consulta-ia-tarjeta p {
        margin: 0;
        font-size: 14px;
        color: #334155;
        line-height: 1.65;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }

      .aa-consulta-ia-cargando {
        padding: 18px;
        background: transparent;
        border: 1px dashed var(--border-color, #cbd5e1);
        border-radius: 10px;
        color: var(--text-muted, #64748b);
        font-size: 13px;
        line-height: 1.6;
      }

      .aa-consulta-ia-error {
        display: flex;
        align-items: flex-start;
        gap: 9px;
        padding: 13px 14px;
        margin: 14px 0 0;
        border-radius: 8px;
        background: #fee2e2;
        color: #991b1b;
        font-size: 13px;
        overflow-wrap: anywhere;
      }

      .aa-consulta-ia-pie {
        display: flex;
        gap: 12px 18px;
        flex-wrap: wrap;
        margin-top: 16px;
        font-size: 12px;
        color: var(--text-muted, #64748b);
      }

      .aa-consulta-ia-pie span {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }

      .aa-consulta-ia-aviso {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        color: var(--text-muted, #64748b);
        font-size: 12px;
        line-height: 1.55;
        margin-top: 18px;
      }

      @media (max-width: 900px) {
        .aa-consulta-grid {
          grid-template-columns: 1fr;
        }
      }

      @media (max-width: 600px) {
        .aa-consulta-tarjeta,
        .aa-consulta-ia {
          padding: 16px;
          border-radius: 10px;
          margin-bottom: 16px;
        }

        .aa-consulta-grid {
          gap: 16px;
          margin-bottom: 16px;
        }

        .aa-consulta-formulario {
          flex-direction: column;
          gap: 10px;
          margin-top: 14px;
        }

        .aa-consulta-input,
        .aa-consulta-boton,
        .aa-consulta-boton-peligro {
          width: 100%;
        }

        .aa-consulta-ficha {
          grid-template-columns: 1fr;
          gap: 12px;
        }

        .aa-consulta-ia-cabecera {
          flex-direction: column;
          align-items: stretch;
        }

        .aa-consulta-boton-ia {
          width: 100%;
        }

        .aa-consulta-ia-tarjeta {
          padding: 14px;
        }

        .aa-consulta-historial-controles {
          width: 100%;
          justify-content: stretch;
        }
      }
    `}</style>
  )

  // ==========================================
  // VISTA: HISTORIAL DE CONSULTAS
  // ==========================================

  if (seccionActiva === 'historial' || seccionActiva === 'realizadas') {
    const q = busquedaHistorial.trim().toLowerCase()
    const filtradas = historialConsultas.filter((item) => {
      if (!q) return true
      return (
        String(item.patente || '').toLowerCase().includes(q) ||
        String(item.resumen || '').toLowerCase().includes(q) ||
        String(item.cliente || '').toLowerCase().includes(q) ||
        String(item.fecha || '').toLowerCase().includes(q)
      )
    })

    return (
      <div className="aa-consulta-patente">
        {estilosComunes}

        <h2 className="aa-consulta-titulo">
          Historial de consultas
        </h2>

        <p className="aa-consulta-subtitulo">
          Buscador integrado de patentes consultadas en este equipo.
        </p>

        <div className="aa-consulta-tarjeta">
          <div className="aa-consulta-historial-top">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <History size={20} color="#2563eb" />
              <h3>Patentes consultadas</h3>
              <span className="aa-consulta-badge">
                {filtradas.length} {filtradas.length === 1 ? 'consulta' : 'consultas'}
              </span>
            </div>

            <div className="aa-consulta-historial-controles">
              <input
                type="text"
                className="aa-consulta-input aa-consulta-input-historial"
                placeholder="Buscar por patente, vehículo o cliente..."
                value={busquedaHistorial}
                onChange={(e) => setBusquedaHistorial(e.target.value)}
              />

              {historialConsultas.length > 0 && (
                <button
                  type="button"
                  className="aa-consulta-boton-peligro"
                  onClick={limpiarHistorialConsultas}
                >
                  <Trash2 size={15} />
                  Limpiar historial
                </button>
              )}
            </div>
          </div>

          {filtradas.length > 0 ? (
            <div className="aa-consulta-tabla-wrap">
              <table className="aa-consulta-tabla">
                <thead>
                  <tr>
                    <th>Patente</th>
                    <th>Vehículo</th>
                    <th>Cliente</th>
                    <th>Fecha / Hora</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filtradas.map((item) => (
                    <tr key={item.id}>
                      <td style={{ fontWeight: 700, color: '#2563eb', whiteSpace: 'nowrap' }}>
                        {item.patente}
                      </td>
                      <td>{item.resumen}</td>
                      <td style={{ color: 'var(--text-muted, #64748b)' }}>{item.cliente}</td>
                      <td style={{ color: 'var(--text-muted, #64748b)', whiteSpace: 'nowrap' }}>
                        {item.fecha}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="aa-consulta-boton-secundario"
                          onClick={() => buscarPatente(null, item.patente)}
                        >
                          <Search size={13} />
                          Consultar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div
              style={{
                border: '1px dashed var(--border-color, #cbd5e1)',
                borderRadius: 9,
                padding: 24,
                textAlign: 'center',
                color: 'var(--text-muted, #64748b)'
              }}
            >
              No hay consultas registradas en el historial.
            </div>
          )}
        </div>
      </div>
    )
  }

  // ==========================================
  // VISTA: CONSULTAR PATENTE
  // ==========================================

  return (
    <div className="aa-consulta-patente">
      {estilosComunes}

      {modoModal ? (
        <>
          {cargando && (
            <p className="aa-consulta-subtitulo">Consultando vehículo...</p>
          )}
          {!cargando && error && (
            <div role="alert" className="aa-consulta-ia-error">
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}
        </>
      ) : (
        <>
      {/* ENCABEZADO */}
      <h2 className="aa-consulta-titulo">
        Consulta por patente
      </h2>

      <p className="aa-consulta-subtitulo">
        Busca un vehículo, revisa su historial de
        reparaciones y obtiene recomendaciones
        preventivas mediante inteligencia artificial.
      </p>

      {/* BUSCADOR */}
      <div className="aa-consulta-tarjeta">
        <div className="aa-consulta-seccion-titulo">
          <Search size={21} color="#2563eb" />
          <h3>Buscar vehículo</h3>
        </div>

        <form
          className="aa-consulta-formulario"
          onSubmit={(e) => buscarPatente(e)}
        >
          <input
            className="aa-consulta-input"
            type="text"
            value={patente}
            onChange={(evento) =>
              setPatente(evento.target.value.toUpperCase())
            }
            placeholder="Ej.: PRUEBA01"
            aria-label="Patente del vehículo"
            required
            maxLength={12}
          />

          <button
            className="aa-consulta-boton"
            type="submit"
            disabled={cargando}
          >
            {cargando
              ? <RefreshCw size={18} />
              : <Search size={18} />}

            {cargando
              ? 'Buscando...'
              : 'Consultar patente'}
          </button>
        </form>

        {error && (
          <div
            role="alert"
            className="aa-consulta-ia-error"
          >
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}
      </div>
        </>
      )}

      {/* DATOS Y RESULTADOS */}
      {vehiculo && (
        <>
          {/* VEHÍCULO Y PROPIETARIO */}
          <div className="aa-consulta-grid">
            <div className="aa-consulta-tarjeta">
              <div className="aa-consulta-seccion-titulo">
                <CarFront size={22} color="#2563eb" />
                <h3>Datos del vehículo</h3>
              </div>

              <Ficha campos={[
                ['Patente', vehiculo.patente],
                ['Marca', vehiculo.marca],
                ['Modelo', vehiculo.modelo],
                ['Año', vehiculo.anio]
              ]} />
            </div>

            <div className="aa-consulta-tarjeta">
              <div className="aa-consulta-seccion-titulo">
                <UserRound size={22} color="#2563eb" />
                <h3>Propietario registrado</h3>
              </div>

              <Ficha campos={[
                ['Nombre', vehiculo.nombre_cliente],
                ['RUT', vehiculo.rut],
                ['Teléfono', vehiculo.telefono],
                ['Correo', vehiculo.email]
              ]} />
            </div>
          </div>

          {/* ASISTENTE IA */}
          <div className="aa-consulta-ia">
            <div className="aa-consulta-seccion-titulo">
              <Bot size={23} color="#7c3aed" />
              <h3>Asistente IA AutoAdmin</h3>
            </div>

            <div className="aa-consulta-ia-estado">
              <ShieldCheck
                size={19}
                style={{ flexShrink: 0 }}
              />

              <span>
                Análisis mediante Gemini. Se utilizan
                datos técnicos del vehículo y las
                descripciones de sus órdenes de trabajo.
                No se envía la ficha personal del propietario.
              </span>
            </div>

            <div className="aa-consulta-ia-cabecera">
              <div>
                <strong>
                  {vehiculo.marca} {vehiculo.modelo}
                  {' · '}
                  {vehiculo.patente}
                </strong>

                <span>
                  {historialOrdenes.length}
                  {' '}
                  {historialOrdenes.length === 1
                    ? 'orden registrada'
                    : 'órdenes registradas'}
                </span>
              </div>

              <button
                className="aa-consulta-boton aa-consulta-boton-ia"
                type="button"
                disabled={cargandoIA || cargando}
                onClick={analizarHistorial}
              >
                {cargandoIA
                  ? <RefreshCw size={18} />
                  : <Sparkles size={18} />}

                {cargandoIA
                  ? 'Analizando historial...'
                  : recomendacionIA
                    ? 'Volver a analizar'
                    : 'Analizar historial con IA'}
              </button>
            </div>

            {/* ERROR DE GEMINI */}
            {errorIA && (
              <div
                role="alert"
                className="aa-consulta-ia-error"
              >
                <AlertCircle
                  size={18}
                  style={{ flexShrink: 0 }}
                />
                <span>{errorIA}</span>
              </div>
            )}

            {/* ESTADO DE CARGA */}
            {cargandoIA && (
              <div
                role="status"
                className="aa-consulta-ia-cargando"
              >
                <RefreshCw
                  size={17}
                  style={{
                    display: 'inline-block',
                    verticalAlign: 'middle',
                    marginRight: 10
                  }}
                />

                Gemini está revisando el historial
                del vehículo y preparando una
                recomendación preventiva.
              </div>
            )}

            {/* RECOMENDACIÓN FINAL */}
            {!cargandoIA && recomendacionIA && (
              <>
                <div className="aa-consulta-ia-resultado">
                  {recomendacion.falla && (
                    <div className="aa-consulta-ia-tarjeta aa-consulta-ia-falla">
                      <div className="aa-consulta-ia-tarjeta-titulo">
                        <AlertTriangle size={20} />
                        <span>
                          Posible falla futura
                        </span>
                      </div>

                      <p>{recomendacion.falla}</p>
                    </div>
                  )}

                  {recomendacion.recomendacion && (
                    <div className="aa-consulta-ia-tarjeta aa-consulta-ia-revision">
                      <div className="aa-consulta-ia-tarjeta-titulo">
                        <Wrench size={20} />
                        <span>
                          Se recomienda
                        </span>
                      </div>

                      <p>
                        {recomendacion.recomendacion}
                      </p>
                    </div>
                  )}
                </div>

                <div className="aa-consulta-ia-pie">
                  <span>
                    <ClipboardList size={15} />
                    {informacionIA?.ordenes ?? historialOrdenes.length}
                    {' '}
                    órdenes analizadas
                  </span>

                  <span>
                    <Bot size={15} />
                    {informacionIA?.modelo || 'Gemini'}
                  </span>

                  {informacionIA?.fecha && (
                    <span>
                      <Clock3 size={15} />
                      {new Date(
                        informacionIA.fecha
                      ).toLocaleString('es-CL')}
                    </span>
                  )}
                </div>
              </>
            )}

            {/* ESTADO INICIAL */}
            {!cargandoIA &&
              !recomendacionIA &&
              !errorIA && (
                <div className="aa-consulta-ia-cargando">
                  Presiona
                  {' '}
                  <strong>
                    Analizar historial con IA
                  </strong>
                  {' '}
                  para obtener una posible falla
                  futura y una recomendación
                  de inspección preventiva.
                </div>
              )}

            <div className="aa-consulta-ia-aviso">
              <Info
                size={16}
                style={{ flexShrink: 0 }}
              />

              <span>
                La recomendación es orientativa,
                no representa una falla confirmada
                ni una predicción estadística.
                Debe ser verificada por un mecánico.
              </span>
            </div>
          </div>

          {/* HISTORIAL DE ÓRDENES */}
          <div className="aa-consulta-tarjeta">
            <div className="aa-consulta-seccion-titulo">
              <ClipboardList
                size={22}
                color="#2563eb"
              />

              <h3>
                Historial de órdenes ({historialOrdenes.length})
              </h3>
            </div>

            {historialOrdenes.length === 0 ? (
              <div style={{
                border: '1px dashed var(--border-color, #cbd5e1)',
                borderRadius: 9,
                padding: 24,
                textAlign: 'center',
                color: 'var(--text-muted, #64748b)'
              }}>
                Este vehículo no tiene órdenes de
                trabajo registradas en el taller.
              </div>
            ) : (
              <div className="aa-consulta-tabla-wrap">
                <table className="aa-consulta-tabla">
                  <thead>
                    <tr>
                      <th>N.º orden</th>
                      <th>Fecha</th>
                      <th>Diagnóstico / trabajo</th>
                      <th>Total estimado</th>
                      <th>Estado</th>
                    </tr>
                  </thead>

                  <tbody>
                    {historialOrdenes.map((orden) => {
                      const colores = coloresEstado(
                        orden.estado
                      )

                      return (
                        <tr key={orden.id_orden}>
                          <td>
                            <strong>
                              #{orden.id_orden}
                            </strong>
                          </td>

                          <td style={{
                            whiteSpace: 'nowrap'
                          }}>
                            {fechaChile(
                              orden.fecha_ingreso
                            )}
                          </td>

                          <td style={{
                            minWidth: '180px',
                            overflowWrap: 'anywhere',
                            whiteSpace: 'pre-wrap'
                          }}>
                            {orden.descripcion_falla ||
                              'Sin diagnóstico'}
                          </td>

                          <td style={{
                            fontWeight: 600,
                            whiteSpace: 'nowrap'
                          }}>
                            {dinero(
                              orden.total_estimado
                            )}
                          </td>

                          <td>
                            <span style={{
                              display: 'inline-block',
                              padding: '5px 10px',
                              borderRadius: 20,
                              fontSize: 12,
                              fontWeight: 600,
                              background: colores.fondo,
                              color: colores.texto,
                              whiteSpace: 'nowrap'
                            }}>
                              {orden.estado || 'Sin estado'}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <p style={{
              color: 'var(--text-muted, #64748b)',
              fontSize: 12,
              margin: '16px 0 0'
            }}>
              Se incluyen las órdenes registradas,
              tanto pendientes como finalizadas.
            </p>
          </div>
        </>
      )}
    </div>
  )
}