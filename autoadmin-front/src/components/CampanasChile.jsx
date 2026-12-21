import { useEffect, useState } from 'react'

import {
  ShieldAlert,
  ShieldCheck,
  Info,
  RefreshCw,
  ExternalLink
} from 'lucide-react'

// ==========================================
// FORMATO Y SEGURIDAD DE ENLACES
// ==========================================

const formatoFecha = valor =>
  /^\d{4}-\d{2}-\d{2}$/.test(valor || '')
    ? valor.split('-').reverse().join('/')
    : 'Fecha no verificada'

const enlaceSeguro = url =>
  /^https:\/\/(www\.)?sernac\.(cl|gob\.cl|gov\.cl)\/portal\/\d+\/w3-(article|propertyvalue)-\d+\.html$/
    .test(url || '')

// ==========================================
// COLORES
// ==========================================

const colores = {
  alerta: {
    fondo: '#fff7ed',
    borde: '#fdba74',
    titulo: '#c2410c',
    texto: '#9a3412'
  },

  informacion: {
    fondo: '#eff6ff',
    borde: '#bfdbfe',
    titulo: '#1d4ed8',
    texto: '#1e40af'
  },

  neutral: {
    fondo: '#f8fafc',
    borde: '#cbd5e1',
    titulo: '#475569',
    texto: '#64748b'
  }
}

const estiloEnlace = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 5,
  color: '#2563eb',
  fontSize: 12,
  fontWeight: 600,
  textDecoration: 'none'
}

// ==========================================
// DETALLE DE CAMPAÑAS
// ==========================================

function DetalleCampana({ campana }) {
  return (
    <div
      style={{
        paddingTop: 8,
        overflowWrap: 'anywhere',
        lineHeight: 1.6
      }}
    >
      <p>
        <strong>Alcance: </strong>

        {campana.alcance ||
          'Consultar la publicación oficial.'}
      </p>

      <p>
        <strong>Origen: </strong>

        {campana.origen === 'web_oficial'
          ? (
            campana.consulta_anterior
              ? 'Publicación oficial de una consulta anterior (sin revalidar)'
              : 'Publicación oficial consultada en línea'
          )
          : 'Catálogo local de respaldo'}
      </p>

      <p>
        <strong>Identificador: </strong>

        {campana.id || 'No disponible'}
      </p>

      <p>
        <strong>Estado: </strong>

        VIN no verificado.
      </p>

      {enlaceSeguro(campana.url) && (
        <a
          href={campana.url}
          target="_blank"
          rel="noopener noreferrer"
          style={estiloEnlace}
        >
          Consultar publicación oficial

          <ExternalLink size={12} />
        </a>
      )}
    </div>
  )
}

// ==========================================
// COMPONENTE PRINCIPAL
// ==========================================

export default function CampanasChile({
  datos,
  patente,
  consultarAPI
}) {
  const [resultado, setResultado] = useState(null)

  const [cargando, setCargando] = useState(true)

  const [reintento, setReintento] = useState(0)

  // ========================================
  // CONSULTAR CAMPAÑAS
  // ========================================

  useEffect(() => {
    setResultado(null)

    if (
      !patente ||
      !consultarAPI ||
      datos?.estado === 'datos_insuficientes'
    ) {
      setCargando(false)
      return
    }

    const controlador = new AbortController()

    setCargando(true)

    consultarAPI(
      '/api/consulta/campanas-en-linea',
      {
        method: 'POST',

        signal: controlador.signal,

        body: JSON.stringify({
          patente
        })
      }
    )

      .then(respuesta => {
        if (!controlador.signal.aborted) {
          setResultado(respuesta)
        }
      })

      .catch(() => {
        if (!controlador.signal.aborted) {
          setResultado({
            ...datos,

            estado_busqueda: 'no_disponible'
          })
        }
      })

      .finally(() => {
        if (!controlador.signal.aborted) {
          setCargando(false)
        }
      })

    return () => controlador.abort()

  }, [
    datos,
    patente,
    consultarAPI,
    reintento
  ])

  // ========================================
  // PROCESAR RESULTADOS
  // ========================================

  const actual = resultado || datos

  if (!actual) {
    return null
  }

  const campanas = Array.isArray(actual.campanas)
    ? actual.campanas
    : []

  const tieneCampanas = campanas.length > 0

  const referenciasPendientes = (
    Array.isArray(actual.referencias_pendientes)

      ? actual.referencias_pendientes

      : []
  ).filter(r =>
    r.origen === 'indice_brave' &&

    r.estado === 'pendiente_verificacion' &&

    enlaceSeguro(r.url)
  )

  const tienePendientes =
    referenciasPendientes.length > 0

  const datosInsuficientes =
    actual.estado === 'datos_insuficientes' ||

    actual.estado_busqueda ===
      'datos_insuficientes'

  const consultaLimitada =
    actual.estado_busqueda === 'no_disponible' ||

    actual.estado_busqueda === 'parcial' ||

    actual.estado === 'no_disponible'

  // ========================================
  // DEFINIR ESTADO VISUAL
  // ========================================

  let estilo = colores.informacion

  let titulo = 'Campañas de seguridad'

  let Icono = ShieldCheck

  let mensaje = ''

  if (tieneCampanas) {
    estilo = colores.alerta

    titulo = 'Alerta de seguridad'

    Icono = ShieldAlert

  } else if (cargando) {
    titulo = 'Consultando campañas de seguridad'

    Icono = RefreshCw

    mensaje = 'Verificando antecedentes oficiales.'

  } else if (tienePendientes) {
    estilo = colores.alerta

    titulo = 'Referencia de seguridad pendiente'

    Icono = ShieldAlert

    mensaje =
      'Se encontraron enlaces oficiales compatibles en el buscador, pero no se pudo verificar su contenido.'

  } else if (datosInsuficientes) {
    estilo = colores.neutral

    titulo = 'Verificación pendiente'

    Icono = Info

    mensaje =
      'Completa la marca, el modelo y el año del vehículo.'

  } else if (
    consultaLimitada ||

    actual.estado_busqueda !== 'consultada'
  ) {
    estilo = colores.neutral

    titulo = 'Consulta oficial limitada'

    Icono = Info

    mensaje =
      'No fue posible completar la verificación de campañas oficiales.'

  } else {
    mensaje =
      'No se encontraron campañas coincidentes en las fuentes consultadas.'
  }

  // ========================================
  // INTERFAZ
  // ========================================

  return (
    <section
      aria-label="Campañas oficiales de seguridad"
      className="aa-consulta-ia-tarjeta"

      style={{
        background: estilo.fondo,
        borderColor: estilo.borde,
        marginTop: 14,
        color: '#334155'
      }}
    >
      {/* TÍTULO */}

      <div
        className="aa-consulta-ia-tarjeta-titulo"

        style={{
          color: estilo.titulo
        }}
      >
        <Icono size={20} />

        <span>{titulo}</span>

        {campanas.length > 1 && (
          <span
            style={{
              marginLeft: 'auto',
              fontSize: 12
            }}
          >
            {campanas.length} referencias
          </span>
        )}
      </div>

      {/* MENSAJE DE ESTADO */}

      {!tieneCampanas && (
        <p role="status" aria-live="polite">
          {mensaje}
        </p>
      )}

      {/* CAMPAÑAS DOCUMENTADAS */}

      {campanas.map((campana, indice) => (
        <div

          key={
            campana.id ||
            campana.url ||
            indice
          }

          style={{
            marginTop: indice > 0 ? 12 : 0,

            paddingTop: indice > 0 ? 12 : 0,

            borderTop:
              indice > 0
                ? `1px solid ${estilo.borde}`
                : 'none'
          }}
        >
          <p>
            <strong>
              {campana.titulo ||
                `${campana.marca || ''} ${campana.modelo || ''}`.trim()
              }

              {!campana.titulo &&

                campana.desde &&

                campana.hasta && (
                  <>
                    {' '}

                    {campana.desde === campana.hasta

                      ? campana.desde

                      : `${campana.desde}–${campana.hasta}`}
                  </>
                )
              }

              {': '}
            </strong>

            {campana.defecto ||
              'Revisar la descripción en la publicación oficial.'}
          </p>

          {/* ESTADO DE VERIFICACIÓN */}

          <div
            style={{
              fontSize: 12,
              color: estilo.texto,
              marginTop: 7
            }}
          >
            {campana.estado === 'referencia_por_verificar'

              ? 'Referencia por comprobar'

              : 'Posible coincidencia'}

            {' · VIN no verificado'}

            {campana.consulta_anterior &&
              ' · Consulta anterior (sin revalidar)'}
          </div>

          {/* FUENTE Y FECHA */}

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 8,
              fontSize: 12,
              color: '#64748b',
              marginTop: 8
            }}
          >
            <span>
              SERNAC

              {' · '}

              {formatoFecha(campana.fecha)}
            </span>

            {enlaceSeguro(campana.url) && (
              <a
                href={campana.url}
                target="_blank"
                rel="noopener noreferrer"
                style={estiloEnlace}
              >
                Ver alerta

                <ExternalLink size={12} />
              </a>
            )}
          </div>

          {/* INFORMACIÓN DESPLEGABLE */}

          <details
            style={{
              marginTop: 8,
              fontSize: 12,
              color: estilo.texto
            }}
          >
            <summary
              style={{
                cursor: 'pointer',
                fontWeight: 600
              }}
            >
              Ver detalles
            </summary>

            <DetalleCampana
              campana={campana}
            />
          </details>
        </div>
      ))}

      {/* =================================
          RESPALDO DE REFERENCIAS DE BRAVE
          ================================= */}

      {tienePendientes && (
        <div
          style={{
            marginTop: tieneCampanas ? 14 : 8,

            borderTop: tieneCampanas
              ? `1px solid ${estilo.borde}`
              : 'none',

            paddingTop: tieneCampanas ? 12 : 0
          }}
        >
          {tieneCampanas && (
            <strong>
              Referencias pendientes de verificación
            </strong>
          )}

          {referenciasPendientes.map(r => (
            <div
              key={r.id || r.url}

              style={{
                marginTop: 8
              }}
            >
              <p
                style={{
                  margin: '0 0 4px',

                  overflowWrap: 'anywhere'
                }}
              >
                <strong>
                  {r.titulo}
                </strong>
              </p>

              <div
                style={{
                  fontSize: 12,

                  color: '#9a3412'
                }}
              >
                Pendiente de verificación oficial
                · VIN no verificado
              </div>

              <div
                style={{
                  fontSize: 12,

                  color: '#64748b',

                  marginTop: 4
                }}
              >
                SERNAC (enlace hallado por Brave)
                · Fecha de publicación no verificada
              </div>

              <a
                href={r.url}

                target="_blank"

                rel="noopener noreferrer"

                style={estiloEnlace}
              >
                Consultar alerta oficial

                <ExternalLink size={12} />
              </a>
            </div>
          ))}

          <p
            style={{
              fontSize: 12,

              margin: '8px 0 0',

              color: '#64748b'
            }}
          >
            El título coincide con los datos registrados.
            Confirme el contenido, la variante y el VIN
            en la publicación o con la marca.
          </p>
        </div>
      )}

      {/* BOTÓN DE REINTENTO */}

      {!cargando &&

        consultaLimitada &&

        !datosInsuficientes && (
          <button
            type="button"

            onClick={() =>
              setReintento(valor => valor + 1)
            }

            style={{
              background: 'transparent',

              border: 'none',

              color: '#2563eb',

              fontSize: 12,

              padding: 0,

              marginTop: 10,

              cursor: 'pointer',

              fontWeight: 600
            }}
          >
            {actual.desde_cache

              ? 'Consultar nuevamente (respeta caché)'

              : 'Reintentar consulta oficial'}
          </button>
        )}

      {/* INFORMACIÓN TÉCNICA DESPLEGABLE */}

      {!cargando && (
        <details
          style={{
            marginTop: 10,
            fontSize: 12,
            color: '#64748b'
          }}
        >
          <summary
            style={{
              cursor: 'pointer'
            }}
          >
            Información de la búsqueda
          </summary>

          <div
            style={{
              marginTop: 8,
              lineHeight: 1.6
            }}
          >
            <div>
              Fuente: SERNAC Chile.
            </div>

            {actual.fecha_consulta &&

              !Number.isNaN(
                new Date(
                  actual.fecha_consulta
                ).getTime()
              ) && (
                <div>
                  Última consulta:

                  {' '}

                  {new Date(
                    actual.fecha_consulta
                  ).toLocaleString('es-CL')}

                  {actual.desde_cache

                    ? ' · Resultado almacenado'

                    : ''}
                </div>
              )
            }

            <div>
              Referencias web documentadas
              (incluye consultas anteriores):

              {' '}

              {actual.resultados_web || 0}
            </div>

            {actual.diagnostico_busqueda && (
              <div>
                Brave: {actual.buscador || 'no disponible'}

                {' · '}resultados recibidos:
                {' '}
                {actual.diagnostico_busqueda.resultados_brave || 0}

                {' · '}artículos revisados:
                {' '}
                {actual.diagnostico_busqueda.candidatos_verificados || 0}

                {' · '}fallos de lectura:
                {' '}
                {actual.diagnostico_busqueda.fallos || 0}

                {' · '}índice SERNAC:
                {' '}
                {actual.indice || 'no disponible'}

                {' · '}enlaces pendientes visibles:
                {' '}
                {referenciasPendientes.length}
              </div>
            )}

            {actual.revision && (
              <div>
                Registros del catálogo local:

                {' '}

                {actual.total_catalogo || 0}
              </div>
            )}

            {actual.buscador === 'no_configurada' && (
              <div>
                Buscador ampliado no configurado.
              </div>
            )}

            <div
              style={{
                marginTop: 8
              }}
            >
              {actual.limitacion ||

                'La búsqueda es de cobertura parcial. No confirma ni descarta campañas aplicables a un VIN específico.'}
            </div>

            <div
              style={{
                marginTop: 8
              }}
            >
              No se envían datos personales, VIN,
              patentes ni órdenes de trabajo a los
              proveedores de búsqueda.
            </div>

            {/* ENLACES OFICIALES */}

            <div
              style={{
                display: 'flex',

                flexWrap: 'wrap',

                gap: 12,

                marginTop: 8
              }}
            >
              {enlaceSeguro(actual.portal) && (
                <a
                  href={actual.portal}

                  target="_blank"

                  rel="noopener noreferrer"

                  style={estiloEnlace}
                >
                  Portal SERNAC

                  <ExternalLink size={12} />
                </a>
              )}

              <a
                href="https://www.conaset.cl/area-vehiculos/alertas-de-seguridad-recalls/index.html"

                target="_blank"

                rel="noopener noreferrer"

                style={estiloEnlace}
              >
                CONASET

                <ExternalLink size={12} />
              </a>
            </div>
          </div>
        </details>
      )}

      {/* ADVERTENCIA SIN COINCIDENCIAS */}

      {!tieneCampanas &&

        !tienePendientes &&

        !cargando &&

        !consultaLimitada &&

        !datosInsuficientes &&

        actual.estado_busqueda === 'consultada' && (
          <div
            style={{
              color: '#64748b',

              fontSize: 12,

              marginTop: 6
            }}
          >
            La ausencia de coincidencias no garantiza
            que el vehículo esté libre de campañas.
          </div>
        )}
    </section>
  )
}