import { useEffect, useRef, useState } from 'react'
import CampanasChile from './CampanasChile'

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
  Trash2,
  Database
} from 'lucide-react'

const STORAGE_KEY = 'autoadmin_historial_patentes'

// ==========================================
// FUNCIONES DE FORMATO
// ==========================================

const dinero = valor =>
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

  if (
    valor.includes('termin') ||
    valor.includes('finaliz')
  ) {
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
        ? {
            Authorization: `Bearer ${token}`
          }
        : {}),

      ...(opciones.body
        ? {
            'Content-Type': 'application/json'
          }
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
// COMPONENTES AUXILIARES
// ==========================================

function Ficha({ campos }) {
  return (
    <div className="aa-consulta-ficha">
      {campos.map(([etiqueta, valor]) => (
        <div
          key={etiqueta}
          className="aa-consulta-ficha-item"
        >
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

function MensajeError({ mensaje }) {
  if (!mensaje) return null

  return (
    <div
      role="alert"
      className="aa-consulta-ia-error"
    >
      <AlertCircle
        size={18}
        style={{ flexShrink: 0 }}
      />

      <span>{mensaje}</span>
    </div>
  )
}

function EstadoVacio({ children }) {
  return (
    <div className="aa-consulta-vacio">
      {children}
    </div>
  )
}

// ==========================================
// COMPONENTE PRINCIPAL
// ==========================================

export default function ConsultaPatente({
  seccionActiva = 'consultar',
  onCambiarSeccion,
  patenteInicial = '',
  modoModal = false
}) {
  const [patente, setPatente] = useState('')

  const [datos, setDatos] = useState(null)

  const [cargando, setCargando] = useState(false)

  const [error, setError] = useState('')

  const [cargandoIA, setCargandoIA] = useState(false)

  const [recomendacionIA, setRecomendacionIA] =
    useState('')

  const [errorIA, setErrorIA] = useState('')

  const [informacionIA, setInformacionIA] =
    useState(null)

  // Las campañas oficiales solamente se consultan
  // después de presionar el botón de análisis.

  const [analisisSolicitado, setAnalisisSolicitado] =
    useState(false)

  const [historialConsultas, setHistorialConsultas] =
    useState(() => {
      try {
        const guardado =
          localStorage.getItem(STORAGE_KEY)

        const registros = guardado
          ? JSON.parse(guardado)
          : []

        return Array.isArray(registros)
          ? registros
          : []

      } catch {
        return []
      }
    })

  const [busquedaHistorial, setBusquedaHistorial] =
    useState('')

  const controladorConsultaRef = useRef(null)

  const controladorIARef = useRef(null)

  const ultimaConsultaRef = useRef(0)

  // ========================================
  // HISTORIAL LOCAL
  // ========================================

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(historialConsultas)
      )
    } catch {
      // Almacenamiento local no disponible.
    }
  }, [historialConsultas])

  useEffect(() => {
    return () => {
      controladorConsultaRef.current?.abort()
      controladorIARef.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (patenteInicial) {
      buscarPatente(null, patenteInicial)
    }
  }, [patenteInicial])

  const registrarEnHistorial = (
    patenteConsultada,
    vehiculoEncontrado,
    detalleError = ''
  ) => {
    const patenteLimpia = String(
      patenteConsultada || ''
    )
      .trim()
      .toUpperCase()

    const resumen = vehiculoEncontrado
      ? [
          vehiculoEncontrado.marca,
          vehiculoEncontrado.modelo,

          vehiculoEncontrado.anio
            ? `(${vehiculoEncontrado.anio})`
            : ''
        ]
          .filter(Boolean)
          .join(' ')

      : detalleError || 'No encontrado'

    const nuevoRegistro = {
      id: `${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 7)}`,

      patente:
        vehiculoEncontrado?.patente ||
        patenteLimpia,

      resumen:
        resumen || 'Sin datos registrados',

      cliente:
        vehiculoEncontrado?.nombre_cliente ||
        vehiculoEncontrado?.cliente ||
        '-',

      fecha: new Date().toLocaleString('es-CL')
    }

    setHistorialConsultas(prev =>
      [
        nuevoRegistro,

        ...prev.filter(
          item =>
            item.patente !== nuevoRegistro.patente
        )
      ].slice(0, 100)
    )
  }

  const limpiarHistorialConsultas = () => {
    setHistorialConsultas([])

    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Almacenamiento local no disponible.
    }
  }

  // ========================================
  // CONSULTAR VEHÍCULO
  // ========================================

  const buscarPatente = async (
    evento,
    patenteForzada = null
  ) => {
    if (evento) evento.preventDefault()

    const patenteBuscada = String(
      patenteForzada ?? patente
    )
      .trim()
      .toUpperCase()

    if (!patenteBuscada) return

    setPatente(patenteBuscada)

    if (
      onCambiarSeccion &&
      seccionActiva !== 'consultar'
    ) {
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

    // Ocultar las campañas al consultar otro vehículo.

    setAnalisisSolicitado(false)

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

      if (controlador.signal.aborted) return

      setDatos({
        vehiculo: resultado.vehiculo,

        campanas: resultado.campanas_chile,

        analisisPermitido:
          resultado.analisis_permitido === true,

        historial: Array.isArray(resultado.historial)
          ? resultado.historial
          : []
      })

      registrarEnHistorial(
        patenteBuscada,
        resultado.vehiculo
      )

    } catch (err) {
      if (
        err.name !== 'AbortError' &&
        !controlador.signal.aborted
      ) {
        setError(
          err.message ||
          'Error al comunicarse con el servidor.'
        )

        registrarEnHistorial(
          patenteBuscada,
          null,
          'No encontrado'
        )
      }

    } finally {
      if (!controlador.signal.aborted) {
        setCargando(false)
      }
    }
  }

  // ========================================
  // ANÁLISIS DIRECTO CON GEMINI
  // ========================================

  const analizarHistorial = async () => {
    const vehiculoActual = datos?.vehiculo

    if (
      !vehiculoActual?.patente ||
      cargandoIA ||
      !datos?.analisisPermitido
    ) {
      return
    }

    controladorIARef.current?.abort()

    const controlador = new AbortController()

    controladorIARef.current = controlador

    const numeroConsulta =
      ++ultimaConsultaRef.current

    setCargandoIA(true)

    setErrorIA('')
    setRecomendacionIA('')
    setInformacionIA(null)

    // Activar la búsqueda de campañas oficiales.
    // No se activa al buscar solamente la patente.

    setAnalisisSolicitado(true)

    try {
      const resultado = await consultarAPI(
        '/api/ia/analizar-vehiculo',
        {
          method: 'POST',

          signal: controlador.signal,

          body: JSON.stringify({
            patente: vehiculoActual.patente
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
        estado: resultado.estado,

        modelo: resultado.modelo,

        ordenes: resultado.ordenes_analizadas,

        fecha: resultado.fecha_analisis,

        desdeCache: resultado.desde_cache === true
      })

    } catch (err) {
      if (
        err.name !== 'AbortError' &&
        numeroConsulta === ultimaConsultaRef.current
      ) {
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

  const recomendacion =
    separarRecomendacion(recomendacionIA)

  // ========================================
  // ESTILOS
  // ========================================

  const estilos = (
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

      .aa-consulta-patente * {
        box-sizing: border-box;
      }

      .aa-consulta-titulo {
        font-size: 24px;
        font-weight: 700;
        margin: 0 0 7px;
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
      }

      .aa-consulta-patente h3 {
        font-size: 17px;
        color: var(--text-main, #0f172a);
        margin: 0;
      }

      .aa-consulta-formulario {
        display: flex;
        gap: 12px;
        flex-wrap: wrap;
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
        color: var(--text-main, #0f172a);
        background: transparent;
        text-transform: uppercase;
        font-weight: 600;
      }

      .aa-consulta-input-historial {
        text-transform: none;
        font-weight: 400;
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
        font-weight: 600;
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
        gap: 6px;
        padding: 7px 12px;
        background: #eff6ff;
        color: #1d4ed8;
        border: 1px solid #bfdbfe;
        border-radius: 7px;
        cursor: pointer;
        font-size: 12px;
        font-weight: 600;
      }

      .aa-consulta-boton-peligro {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 9px 14px;
        background: transparent;
        color: #dc2626;
        border: 1px solid #fecaca;
        border-radius: 8px;
        cursor: pointer;
        font-size: 13px;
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
        overflow-wrap: anywhere;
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
      }

      .aa-consulta-badge {
        background: #eff6ff;
        color: #1d4ed8;
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 12px;
      }

      .aa-consulta-tabla-wrap {
        width: 100%;
        overflow-x: auto;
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
        white-space: nowrap;
      }

      .aa-consulta-tabla td {
        padding: 13px 10px;
        border-bottom: 1px solid var(--border-color, #e2e8f0);
        vertical-align: middle;
        overflow-wrap: anywhere;
      }

      .aa-consulta-vacio {
        border: 1px dashed var(--border-color, #cbd5e1);
        border-radius: 9px;
        padding: 24px;
        text-align: center;
        color: var(--text-muted, #64748b);
      }

      /* ====================================
         ASISTENTE IA
         ==================================== */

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
        background: linear-gradient(
          90deg,
          #2563eb,
          #8b5cf6,
          #ec4899
        );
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

      .aa-consulta-ia-cabecera strong {
        display: block;
        font-size: 15px;
        overflow-wrap: anywhere;
      }

      .aa-consulta-ia-cabecera > div > span {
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

      .aa-consulta-ia-falla
      .aa-consulta-ia-tarjeta-titulo {
        color: #92400e;
      }

      .aa-consulta-ia-revision
      .aa-consulta-ia-tarjeta-titulo {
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
        padding: 14px;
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
        gap: 10px 16px;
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
        margin-top: 16px;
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
        }

        .aa-consulta-formulario,
        .aa-consulta-ia-cabecera {
          flex-direction: column;
          align-items: stretch;
        }

        .aa-consulta-input,
        .aa-consulta-boton {
          width: 100%;
        }

        .aa-consulta-ficha {
          grid-template-columns: 1fr;
        }

        .aa-consulta-ia-tarjeta {
          padding: 14px;
        }

      }

    `}</style>
  )

  // ========================================
  // VISTA DEL HISTORIAL DE CONSULTAS
  // ========================================

  if (
    seccionActiva === 'historial' ||
    seccionActiva === 'realizadas'
  ) {
    const q = busquedaHistorial
      .trim()
      .toLowerCase()

    const filtradas = historialConsultas.filter(
      item =>
        [
          item.patente,
          item.resumen,
          item.cliente,
          item.fecha
        ].some(valor =>
          String(valor || '')
            .toLowerCase()
            .includes(q)
        )
    )

    return (
      <div className="aa-consulta-patente">

        {estilos}

        <h2 className="aa-consulta-titulo">
          Historial de consultas
        </h2>

        <p className="aa-consulta-subtitulo">
          Patentes consultadas en este equipo.
        </p>

        <div className="aa-consulta-tarjeta">

          <div className="aa-consulta-historial-top">

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10
              }}
            >
              <History
                size={20}
                color="#2563eb"
              />

              <h3>Patentes consultadas</h3>

              <span className="aa-consulta-badge">
                {filtradas.length}
              </span>
            </div>

            <div className="aa-consulta-historial-controles">

              <input
                type="text"

                className="aa-consulta-input aa-consulta-input-historial"

                placeholder="Buscar por patente, vehículo o cliente..."

                value={busquedaHistorial}

                onChange={evento =>
                  setBusquedaHistorial(
                    evento.target.value
                  )
                }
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

                  {filtradas.map(item => (
                    <tr key={item.id}>

                      <td
                        style={{
                          color: '#2563eb',
                          fontWeight: 700,
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {item.patente}
                      </td>

                      <td>{item.resumen}</td>

                      <td>{item.cliente}</td>

                      <td>{item.fecha}</td>

                      <td>
                        <button
                          type="button"

                          className="aa-consulta-boton-secundario"

                          onClick={() =>
                            buscarPatente(
                              null,
                              item.patente
                            )
                          }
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

            <EstadoVacio>
              No hay consultas registradas.
            </EstadoVacio>

          )}

        </div>

      </div>
    )
  }

  // ========================================
  // VISTA PRINCIPAL
  // ========================================

  return (
    <div className="aa-consulta-patente">

      {estilos}

      {modoModal ? (

        <>
          {cargando && (
            <p className="aa-consulta-subtitulo">
              Consultando vehículo...
            </p>
          )}

          <MensajeError mensaje={error} />
        </>

      ) : (

        <>

          <h2 className="aa-consulta-titulo">
            Consulta por patente
          </h2>

          <p className="aa-consulta-subtitulo">
            Consulta el historial y los antecedentes
            técnicos de un vehículo.
          </p>

          <div className="aa-consulta-tarjeta">

            <div className="aa-consulta-seccion-titulo">

              <Search
                size={21}
                color="#2563eb"
              />

              <h3>Buscar vehículo</h3>

            </div>

            <form
              className="aa-consulta-formulario"

              onSubmit={evento =>
                buscarPatente(evento)
              }
            >

              <input
                className="aa-consulta-input"

                type="text"

                value={patente}

                onChange={evento =>
                  setPatente(
                    evento.target.value.toUpperCase()
                  )
                }

                placeholder="Ej.: BBCD30"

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

            <MensajeError mensaje={error} />

          </div>

        </>

      )}

      {vehiculo && (

        <>

          {/* FICHA DEL VEHÍCULO Y PROPIETARIO */}

          <div className="aa-consulta-grid">

            <div className="aa-consulta-tarjeta">

              <div className="aa-consulta-seccion-titulo">

                <CarFront
                  size={22}
                  color="#2563eb"
                />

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

                <UserRound
                  size={22}
                  color="#2563eb"
                />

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

          {/* =================================
              ASISTENTE IA AUTOADMIN
              ================================= */}

          {datos.analisisPermitido && (

            <div className="aa-consulta-ia">

              <div className="aa-consulta-seccion-titulo">

                <Bot
                  size={23}
                  color="#7c3aed"
                />

                <h3>Asistente IA AutoAdmin</h3>

              </div>

              {/* AVISO DE PRIVACIDAD ACTUALIZADO */}

              <div className="aa-consulta-ia-estado">

                <ShieldCheck
                  size={19}
                  style={{ flexShrink: 0 }}
                />

                <span>
                  Análisis mediante Gemini y consulta
                  de campañas oficiales. Se utilizan
                  antecedentes técnicos del vehículo,
                  sin enviar la ficha personal del
                  propietario.
                </span>

              </div>

              {/* CABECERA */}

              <div className="aa-consulta-ia-cabecera">

                <div>

                  <strong>

                    {vehiculo.marca}

                    {' '}

                    {vehiculo.modelo}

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

              {/* ESTADO DE ERROR */}

              <MensajeError mensaje={errorIA} />

              {/* ESTADO DE CARGA */}

              {cargandoIA && (

                <div
                  role="status"

                  className="aa-consulta-ia-cargando"
                >

                  Consultando los antecedentes
                  técnicos del vehículo...

                </div>

              )}

              {/* RESULTADOS DE GEMINI */}

              {!cargandoIA && recomendacionIA && (

                <div className="aa-consulta-ia-resultado">

                  {/* TARJETA AMARILLA */}

                  {recomendacion.falla && (

                    <div className="aa-consulta-ia-tarjeta aa-consulta-ia-falla">

                      <div className="aa-consulta-ia-tarjeta-titulo">

                        <AlertTriangle size={20} />

                        <span>
                          Posible falla futura
                        </span>

                      </div>

                      <p>
                        {recomendacion.falla}
                      </p>

                    </div>

                  )}

                  {/* TARJETA VERDE */}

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

              )}

              {/* =================================
                  ALERTAS OFICIALES DENTRO DEL PANEL

                  Solo se monta este componente
                  después de presionar Analizar.
                  ================================= */}

              {analisisSolicitado && (

                <CampanasChile

                  key={vehiculo.patente}

                  datos={datos.campanas}

                  patente={vehiculo.patente}

                  consultarAPI={consultarAPI}

                />

              )}

              {/* TRAZABILIDAD DEL ANÁLISIS */}

              {!cargandoIA &&
                recomendacionIA &&
                informacionIA && (

                  <div className="aa-consulta-ia-pie">

                    <span>

                      <ClipboardList size={15} />

                      {informacionIA.ordenes ?? 0}

                      {' '}

                      {informacionIA.ordenes === 1
                        ? 'orden analizada'
                        : 'órdenes analizadas'}

                    </span>

                    <span>

                      <Bot size={15} />

                      {informacionIA.estado === 'gemini'
                        ? informacionIA.modelo
                        : informacionIA.estado === 'sin_historial'
                          ? 'Sin historial suficiente'
                          : 'Gemini no disponible'}

                    </span>

                    {informacionIA.fecha && (

                      <span>

                        <Clock3 size={15} />

                        {new Date(
                          informacionIA.fecha
                        ).toLocaleString('es-CL')}

                      </span>

                    )}

                    {informacionIA.estado === 'gemini' && (

                      <span
                        style={{
                          color: informacionIA.desdeCache
                            ? '#22c55e'
                            : '#818cf8'
                        }}
                      >

                        {informacionIA.desdeCache
                          ? <Database size={15} />
                          : <Sparkles size={15} />}

                        {informacionIA.desdeCache
                          ? 'Análisis almacenado'
                          : 'Nuevo análisis'}

                      </span>

                    )}

                  </div>

                )}

              {/* ESTADO INICIAL */}

              {!analisisSolicitado &&
                !cargandoIA &&
                !errorIA && (

                  <div className="aa-consulta-ia-cargando">

                    Presiona

                    {' '}

                    <strong>
                      Analizar historial con IA
                    </strong>

                    {' '}

                    para consultar recomendaciones
                    preventivas y campañas oficiales
                    de seguridad.

                  </div>

                )}

              {/* AVISO TÉCNICO */}

              <div className="aa-consulta-ia-aviso">

                <Info
                  size={16}
                  style={{ flexShrink: 0 }}
                />

                <span>
                  El análisis es orientativo.
                  Las recomendaciones deben ser
                  verificadas por un mecánico.
                </span>

              </div>

            </div>

          )}

          {/* =================================
              HISTORIAL DE ÓRDENES
              ================================= */}

          <div className="aa-consulta-tarjeta">

            <div className="aa-consulta-seccion-titulo">

              <ClipboardList
                size={22}
                color="#2563eb"
              />

              <h3>

                Historial de órdenes

                {' ('}

                {historialOrdenes.length}

                {')'}

              </h3>

            </div>

            {historialOrdenes.length === 0 ? (

              <EstadoVacio>

                Este vehículo no tiene órdenes
                de trabajo registradas en el taller.

              </EstadoVacio>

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

                    {historialOrdenes.map(orden => {

                      const colores =
                        coloresEstado(orden.estado)

                      return (

                        <tr key={orden.id_orden}>

                          <td>
                            <strong>
                              #{orden.id_orden}
                            </strong>
                          </td>

                          <td
                            style={{
                              whiteSpace: 'nowrap'
                            }}
                          >

                            {fechaChile(
                              orden.fecha_ingreso
                            )}

                          </td>

                          <td
                            style={{
                              minWidth: 180,
                              whiteSpace: 'pre-wrap'
                            }}
                          >

                            {orden.descripcion_falla ||
                              'Sin diagnóstico'}

                          </td>

                          <td
                            style={{
                              fontWeight: 600,
                              whiteSpace: 'nowrap'
                            }}
                          >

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

                              {orden.estado ||
                                'Sin estado'}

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