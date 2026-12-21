const db = require('../db');

const base = require('./campanasEnLineaBase');

const {
  consultarSernac
} = require('./sernacTransporte');

// ==========================================
// CONFIGURACIÓN
// ==========================================

const LIMITE = 950;
const AVISO = 800;

const TTL_OK = 86400;
const TTL_ERROR = 300;
const TTL_PARCIAL = 3600;

const VERSION_CACHE = 4;

const PENDIENTES_MAX = 4;
const pendientes = new Map();

// ==========================================
// NORMALIZACIÓN
// ==========================================

const normalizar = valor =>
  String(valor)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

// ==========================================
// IDENTIFICADOR DE CACHÉ
// ==========================================

function claveDe(
  v,
  tieneBrave,
  version = VERSION_CACHE
) {
  return JSON.stringify([
    version,
    normalizar(v.marca),
    normalizar(v.modelo),
    v.anio,
    tieneBrave
  ]);
}

// ==========================================
// IDENTIFICADOR DE PUBLICACIÓN
// ==========================================

function idArticulo(url) {
  return /\/w3-article-(\d+)\.html$/
    .exec(url || '')?.[1] || null;
}

// ==========================================
// DETECTAR PERIODO
// ==========================================

function periodoCampana(campana) {
  const desde = Number(campana.desde);
  const hasta = Number(campana.hasta);

  if (
    Number.isInteger(desde) &&
    Number.isInteger(hasta) &&
    desde >= 1886 &&
    hasta <= 2100 &&
    hasta >= desde
  ) {
    return {
      desde,
      hasta
    };
  }

  const titulo = String(campana.titulo || '')
    .replace(/[\s.,:;]+$/g, '');

  const coincidencia =
    /(?:^|[\s,(])((?:19|20)\d{2})\s*(?:[-–—]|\ba\b|\by\b)\s*((?:19|20)\d{2})(?:\s*\))?$/i
      .exec(titulo);

  if (!coincidencia) {
    return null;
  }

  const inicio = Number(coincidencia[1]);
  const termino = Number(coincidencia[2]);

  if (termino < inicio) {
    return null;
  }

  return {
    desde: inicio,
    hasta: termino
  };
}

// ==========================================
// FILTRAR RESULTADOS
// ==========================================

function depurarResultado(resultado, anio) {
  const registros = Array.isArray(resultado.campanas)
    ? resultado.campanas
    : [];

  // No reincorporar artículos descartados
  // durante la verificación actual.

  const rechazados = new Set(
    (
      Array.isArray(resultado.articulos_descartados)

        ? resultado.articulos_descartados

        : []
    )
      .filter(Boolean)
      .map(String)
  );

  const campanas = registros

    .filter(campana => {
      const id = idArticulo(campana.url);

      if (id && rechazados.has(id)) {
        return false;
      }

      const periodo = periodoCampana(campana);

      if (!periodo) {
        return true;
      }

      return (
        anio >= periodo.desde &&
        anio <= periodo.hasta
      );
    })

    .sort((a, b) => {
      const prioridad = campana =>
        campana.estado === 'posible_coincidencia'
          ? 0
          : 1;

      return (
        prioridad(a) - prioridad(b) ||

        String(b.fecha || '').localeCompare(
          String(a.fecha || '')
        )
      );
    });

  const documentadas = new Set(
    campanas
      .map(c => idArticulo(c.url))
      .filter(Boolean)
  );

  const vistos = new Set();

  // ========================================
  // REFERENCIAS PENDIENTES
  // ========================================

  const referencias_pendientes = (
    Array.isArray(resultado.referencias_pendientes)

      ? resultado.referencias_pendientes

      : []
  )

    .filter(r => {
      const id = idArticulo(r.url);

      const periodo = periodoCampana(r);

      if (
        r.origen !== 'indice_brave' ||
        r.estado !== 'pendiente_verificacion' ||
        !base.oficial(r.url) ||
        !id ||
        !periodo ||
        anio < periodo.desde ||
        anio > periodo.hasta ||
        documentadas.has(id) ||
        rechazados.has(id) ||
        vistos.has(id)
      ) {
        return false;
      }

      vistos.add(id);

      return true;
    })

    .map(r => ({
      ...r,

      fecha: null,

      defecto: null,

      vin_verificado: false
    }));

  // ========================================
  // ESTADO FINAL
  // ========================================

  let estado = resultado.estado;

  if (campanas.length) {
    estado = 'coincidencias_posibles';

  } else if (referencias_pendientes.length) {
    estado = 'referencias_pendientes';

  } else if (
    resultado.estado_busqueda === 'parcial' ||
    resultado.estado_busqueda === 'no_disponible'
  ) {
    estado = 'no_disponible';

  } else if (
    resultado.estado === 'coincidencias_posibles' ||
    resultado.estado === 'referencias_pendientes'
  ) {
    estado = 'sin_coincidencias';
  }

  return {
    ...resultado,

    campanas,

    referencias_pendientes,

    resultados_web: campanas.filter(
      campana => campana.origen === 'web_oficial'
    ).length,

    estado
  };
}

// ==========================================
// RESERVAR CONSULTA MENSUAL DE BRAVE
// ==========================================

async function reservarConsulta() {
  const resultado = await db.query(
    `
    INSERT INTO public.brave_consumo_mensual (
      periodo,
      consultas
    )

    VALUES (
      date_trunc(
        'month',
        now() AT TIME ZONE 'UTC'
      )::date,
      1
    )

    ON CONFLICT (periodo)

    DO UPDATE SET

      consultas =
        brave_consumo_mensual.consultas + 1

    WHERE

      brave_consumo_mensual.consultas < $1

    RETURNING consultas
    `,
    [LIMITE]
  );

  return resultado.rows.length

    ? Number(resultado.rows[0].consultas)

    : null;
}

// ==========================================
// BUSCAR CAMPAÑAS OFICIALES
// ==========================================

async function buscarCampanasEnLinea(
  vehiculo,
  opts = {}
) {
  // Compatibilidad con pruebas simuladas.

  if (opts.fetcher) {
    const respuesta =
      await base.buscarCampanasEnLinea(
        vehiculo,
        opts
      );

    const v = base.datosValidos(vehiculo);

    return v

      ? depurarResultado(respuesta, v.anio)

      : respuesta;
  }

  // ========================================
  // VALIDAR VEHÍCULO
  // ========================================

  const v = base.datosValidos(vehiculo);

  if (!v) {
    return base.buscarCampanasEnLinea(
      vehiculo,
      {
        braveKey: ''
      }
    );
  }

  const key = String(
    process.env.BRAVE_SEARCH_API_KEY || ''
  ).trim();

  const clave = claveDe(
    v,
    Boolean(key)
  );

  // ========================================
  // EVITAR CONSULTAS SIMULTÁNEAS
  // ========================================

  if (pendientes.has(clave)) {
    return pendientes.get(clave);
  }

  if (pendientes.size >= PENDIENTES_MAX) {
    const local = require('./campanasChile')
      .consultarCampanas(v);

    return depurarResultado(
      {
        ...local,

        estado_busqueda: 'no_disponible',

        buscador: 'no_disponible',

        resultados_web: 0,

        limitacion:
          'Consulta temporalmente ocupada. Se conserva el catálogo local. Verifique variante y VIN con el fabricante.'
      },
      v.anio
    );
  }

  const tarea = (async () => {

    let cacheDisponible = true;

    let anterior = null;

    let existeVersionActual = false;

    // ======================================
    // CACHÉ ACTUAL
    // ======================================

    try {
      const guardado = await db.query(
        `
        SELECT
          resultado,
          vence_en > now() AS vigente

        FROM public.cache_campanas_chile

        WHERE clave = $1
        `,
        [clave]
      );

      if (guardado.rows.length) {
        existeVersionActual = true;

        anterior = depurarResultado(
          guardado.rows[0].resultado,
          v.anio
        );
      }

      if (guardado.rows[0]?.vigente) {
        console.info(
          '[Campañas] Caché v4 reutilizada. Brave no fue consultado.'
        );

        return {
          ...anterior,

          desde_cache: true
        };
      }

      // ====================================
      // RECUPERAR VERSIONES ANTERIORES
      // ====================================

      // Las versiones 2 y 3 solamente se
      // consultan durante la primera búsqueda v4.
      //
      // Esto evita recuperar información antigua
      // que una consulta v4 ya haya descartado.

      if (!existeVersionActual) {
        for (const version of [3, 2]) {
          if (
            anterior?.campanas?.some(
              c => c.origen === 'web_oficial'
            )
          ) {
            break;
          }

          const legado = await db.query(
            `
            SELECT resultado

            FROM public.cache_campanas_chile

            WHERE clave = $1
            `,
            [
              claveDe(
                v,
                Boolean(key),
                version
              )
            ]
          );

          if (legado.rows.length) {
            anterior = depurarResultado(
              legado.rows[0].resultado,

              v.anio
            );
          }
        }
      }

    } catch {
      cacheDisponible = false;

      console.warn(
        '[Campañas] Caché persistente no disponible.'
      );
    }

    // ======================================
    // CONTROL DE BRAVE
    // ======================================

    let estadoControl = key

      ? 'disponible'

      : 'no_configurada';

    let consultas = null;

    // ======================================
    // TRANSPORTE HTTP
    // ======================================

    const fetchControlado = async (
      url,
      opciones = {}
    ) => {
      const destino = new URL(url);

      // ====================================
      // ACCESO A SERNAC MEDIANTE CLOUDFLARE
      // ====================================

      if (
        destino.origin !==
        'https://api.search.brave.com'
      ) {
        const oficial = base.oficial(url);

        if (!oficial) {
          throw new Error(
            'Fuente externa no permitida'
          );
        }

        return consultarSernac(
          oficial,
          opciones
        );
      }

      // ====================================
      // CONTROL DE PRESUPUESTO DE BRAVE
      // ====================================

      if (!cacheDisponible) {
        estadoControl = 'control_no_disponible';

        return new Response(null, {
          status: 503
        });
      }

      if (opciones.signal?.aborted) {
        throw new Error(
          'Consulta cancelada'
        );
      }

      try {
        consultas = await reservarConsulta();

      } catch {
        estadoControl = 'control_no_disponible';

        console.warn(
          '[Brave] Contador no disponible. Solicitud bloqueada.'
        );

        return new Response(null, {
          status: 503
        });
      }

      if (consultas === null) {
        estadoControl = 'limite_mensual';

        console.info(
          '[Brave] Límite mensual alcanzado.'
        );

        return new Response(null, {
          status: 429
        });
      }

      console.info(
        `[Brave] Solicitud mensual ${consultas}/${LIMITE}`
      );

      if (consultas === AVISO) {
        console.warn(
          '[Brave] Aviso: 800 solicitudes alcanzadas.'
        );
      }

      if (consultas === LIMITE) {
        console.warn(
          '[Brave] Límite de 950 solicitudes alcanzado.'
        );
      }

      // ====================================
      // CONSULTA REAL DE BRAVE
      // ====================================

      try {
        const respuesta = await fetch(
          url,
          opciones
        );

        if (!respuesta.ok) {
          estadoControl =
            'proveedor_no_disponible';
        }

        return respuesta;

      } catch (error) {
        estadoControl =
          'proveedor_no_disponible';

        throw error;
      }
    };

    // ======================================
    // BÚSQUEDA Y VERIFICACIÓN
    // ======================================

    const resultado =
      await base.buscarCampanasEnLinea(
        v,
        {
          braveKey: key,

          fetcher: fetchControlado,

          cacheIndice: true
        }
      );

    const filtrado = depurarResultado(
      resultado,
      v.anio
    );

    console.info(
      '[Campañas] Diagnóstico:',

      resultado.diagnostico_busqueda || {},

      'Brave:',

      resultado.buscador,

      'Índice:',

      resultado.indice
    );

    console.info(
      `[Campañas] ${resultado.campanas?.length || 0} referencias encontradas. ${filtrado.campanas.length} conservadas después del filtro.`
    );

    // ======================================
    // AVISOS
    // ======================================

    const avisos = {
      limite_mensual:
        'Límite mensual interno de Brave alcanzado. Se utilizaron las fuentes alternativas disponibles.',

      control_no_disponible:
        'La búsqueda ampliada fue desactivada porque no fue posible comprobar el presupuesto de solicitudes.',

      proveedor_no_disponible:
        'Brave no respondió correctamente. Se mantienen las fuentes alternativas disponibles.'
    };

    const aviso =
      avisos[estadoControl] ||

      (
        consultas !== null &&
        consultas >= AVISO

          ? `Aviso: al realizar esta búsqueda se habían reservado ${consultas} de ${LIMITE} solicitudes del mes.`

          : ''
      );

    let valor = {
      ...filtrado,

      desde_cache: false,

      control_brave: estadoControl,

      limitacion: [
        resultado.limitacion,
        aviso
      ]
        .filter(Boolean)
        .join(' ')
    };

    // ======================================
    // TIEMPOS DE CACHÉ
    // ======================================

    const braveCompletado = [
      'consultada',
      'sin_resultados'
    ].includes(resultado.buscador);

    const ttl =
      estadoControl === 'limite_mensual'

        ? TTL_PARCIAL

        : [
          'control_no_disponible',
          'proveedor_no_disponible'
        ].includes(estadoControl)

          ? TTL_ERROR

          : resultado.estado_busqueda === 'consultada'

            ? TTL_OK

            : braveCompletado

              ? TTL_PARCIAL

              : TTL_ERROR;

    // ======================================
    // RECUPERACIÓN SEGURA DE RESPALDOS
    // ======================================

    const rechazados = new Set(
      (
        Array.isArray(resultado.articulos_descartados)

          ? resultado.articulos_descartados

          : []
      )
        .filter(Boolean)
        .map(String)
    );

    if (
      resultado.estado_busqueda !== 'consultada' &&

      anterior?.campanas?.some(
        c => c.origen === 'web_oficial'
      )
    ) {
      const previas = anterior.campanas.filter(
        c => {
          if (c.origen !== 'web_oficial') {
            return false;
          }

          const id = idArticulo(c.url);

          // Nunca recuperar una campaña que
          // acaba de ser descartada.

          if (id && rechazados.has(id)) {
            return false;
          }

          // Evitar duplicados.

          return !valor.campanas.some(n =>
            n.url === c.url ||

            (
              id &&
              idArticulo(n.url) === id
            )
          );
        }
      );

      if (previas.length) {
        valor = depurarResultado(
          {
            ...valor,

            campanas: [
              ...valor.campanas,

              ...previas.map(c => ({
                ...c,

                consulta_anterior: true,

                alcance: c.consulta_anterior

                  ? c.alcance

                  : 'Referencia recuperada de una consulta anterior; no se pudo volver a comprobar. ' +
                    c.alcance
              }))
            ],

            limitacion:
              valor.limitacion +
              ' Algunas referencias proceden de una consulta anterior y no se revalidaron.'
          },

          v.anio
        );
      }
    }

    // ======================================
    // ALMACENAR RESULTADO V4
    // ======================================

    if (cacheDisponible) {
      try {
        await db.query(
          `
          INSERT INTO public.cache_campanas_chile (
            clave,
            resultado,
            vence_en
          )

          VALUES (
            $1,
            $2::jsonb,
            now() + $3::int * interval '1 second'
          )

          ON CONFLICT (clave)

          DO UPDATE SET

            resultado = EXCLUDED.resultado,

            vence_en = EXCLUDED.vence_en
          `,
          [
            clave,

            JSON.stringify(valor),

            ttl
          ]
        );

        console.info(
          '[Campañas] Resultado v4 guardado en caché persistente.'
        );

      } catch {
        console.warn(
          '[Campañas] No se pudo almacenar la consulta.'
        );
      }
    }

    return valor;

  })();

  pendientes.set(clave, tarea);

  try {
    return await tarea;

  } finally {
    pendientes.delete(clave);
  }
}

// ==========================================
// EXPORTAR FUNCIONES
// ==========================================

module.exports = {
  ...base,

  buscarCampanasEnLinea,

  depurarResultado
};