const db = require('../db');

const base = require('./campanasEnLineaBase');

// ==========================================
// CONFIGURACIÓN
// ==========================================

const LIMITE = 950;

const AVISO = 800;

const TTL_OK = 86400;

const TTL_ERROR = 300;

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

function claveDe(v, tieneBrave) {
  return JSON.stringify([
    2,
    normalizar(v.marca),
    normalizar(v.modelo),
    v.anio,
    tieneBrave
  ]);
}

// ==========================================
// DETECTAR PERIODO DE LA CAMPAÑA
// ==========================================

function periodoCampana(campana) {
  const desde = Number(campana.desde);

  const hasta = Number(campana.hasta);

  // Utilizar los años previamente identificados
  // por el catálogo o el servicio base.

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

  // Detectar rangos al final del título,
  // incluso cuando no contienen "años".
  //
  // Ejemplos:
  // Toyota Corolla 2001-2003
  // Nissan Versa 2019 - 2022
  // Mazda BT-50, años 2020-2023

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
// FILTRAR Y ORDENAR CAMPAÑAS
// ==========================================

function depurarResultado(resultado, anio) {
  const registros = Array.isArray(resultado.campanas)
    ? resultado.campanas
    : [];

  const campanas = registros

    .filter(campana => {
      const periodo = periodoCampana(campana);

      // Si la publicación no permite comprobar
      // el periodo, conservarla como referencia.

      if (!periodo) {
        return true;
      }

      // Excluir los rangos incompatibles
      // con el año registrado del vehículo.

      return (
        anio >= periodo.desde &&
        anio <= periodo.hasta
      );
    })

    .sort((a, b) => {
      // Mostrar primero las posibles coincidencias
      // más específicas, antes que las referencias
      // que requieren comprobaciones adicionales.

      const prioridad = campana =>
        campana.estado === 'posible_coincidencia'
          ? 0
          : 1;

      return (

        prioridad(a) - prioridad(b) ||

        String(b.fecha || '')
          .localeCompare(
            String(a.fecha || '')
          )

      );
    });

  return {
    ...resultado,

    campanas,

    resultados_web:
      campanas.filter(
        campana => campana.origen === 'web_oficial'
      ).length,

    estado: campanas.length

      ? 'coincidencias_posibles'

      : resultado.estado === 'coincidencias_posibles'

        ? 'sin_coincidencias'

        : resultado.estado
  };
}

// ==========================================
// RESERVAR CONSULTA MENSUAL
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
  // EVITAR CONSULTAS SIMULTÁNEAS REPETIDAS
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
          'Consulta temporalmente ocupada. Se mantiene el catálogo local. Verifique variante y VIN con el fabricante.'
      },
      v.anio
    );
  }

  // ========================================
  // INICIAR CONSULTA CONTROLADA
  // ========================================

  const tarea = (async () => {

    let cacheDisponible = true;
    let anterior = null;

    // ======================================
    // BUSCAR RESULTADO ALMACENADO
    // ======================================

    try {
      const guardado = await db.query(
        `
        SELECT resultado, vence_en > now() AS vigente

        FROM public.cache_campanas_chile

        WHERE clave = $1

        `,
        [clave]
      );

      if (guardado.rows.length) anterior = depurarResultado(guardado.rows[0].resultado, v.anio);
      if (guardado.rows[0]?.vigente) {

        // Aplicar el nuevo filtro incluso
        // sobre respuestas almacenadas antes
        // de esta actualización.

        const filtrado = depurarResultado(
          guardado.rows[0].resultado,
          v.anio
        );

        console.info(
          '[Campañas] Resultado recuperado y filtrado desde la caché. Brave no fue consultado.'
        );

        return {
          ...filtrado,

          desde_cache: true
        };
      }

    } catch {
      cacheDisponible = false;

      console.warn(
        '[Campañas] Caché persistente no disponible.'
      );
    }

    // ======================================
    // ESTADO DEL CONTROL
    // ======================================

    let estadoControl = key

      ? 'disponible'

      : 'no_configurada';

    let consultas = null;

    // ======================================
    // CONTROLAR SOLICITUDES HTTP
    // ======================================

    const fetchControlado = async (
      url,
      opciones = {}
    ) => {
      const destino = new URL(url);

      // Permitir consultas oficiales realizadas
      // por el servicio base sin consumir Brave.

      if (
        destino.origin !==
        'https://api.search.brave.com'
      ) {
        return fetch(url, opciones);
      }

      // Bloquear consumo si no es posible
      // consultar el almacenamiento.

      if (!cacheDisponible) {

        estadoControl =
          'control_no_disponible';

        return new Response(null, {
          status: 503
        });
      }

      if (opciones.signal?.aborted) {
        throw new Error(
          'Consulta cancelada'
        );
      }

      // ====================================
      // RESERVAR SOLICITUD MENSUAL
      // ====================================

      try {
        consultas = await reservarConsulta();

      } catch {

        estadoControl =
          'control_no_disponible';

        console.warn(
          '[Brave] Contador no disponible. Solicitud bloqueada.'
        );

        return new Response(null, {
          status: 503
        });
      }

      // ====================================
      // BLOQUEAR AL ALCANZAR EL LÍMITE
      // ====================================

      if (consultas === null) {

        estadoControl =
          'limite_mensual';

        console.info(
          '[Brave] Límite mensual alcanzado. Se utilizan fuentes alternativas.'
        );

        return new Response(null, {
          status: 429
        });
      }

      // ====================================
      // INFORMAR CONSUMO
      // ====================================

      console.info(
        `[Brave] Solicitud mensual ${consultas}/${LIMITE}`
      );

      if (consultas === AVISO) {
        console.warn(
          '[Brave] Aviso: se alcanzaron las 800 solicitudes mensuales.'
        );
      }

      if (consultas === LIMITE) {
        console.warn(
          '[Brave] Se alcanzó el límite de 950 solicitudes.'
        );
      }

      // ====================================
      // EJECUTAR BÚSQUEDA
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
    // CONSULTAR FUENTES OFICIALES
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

    // ======================================
    // FILTRAR SEGÚN AÑO DEL VEHÍCULO
    // ======================================

    const filtrado = depurarResultado(
      resultado,
      v.anio
    );

    console.info('[Campañas] Diagnóstico:', resultado.diagnostico_busqueda || {}, 'Brave:', resultado.buscador, 'Índice:', resultado.indice);
    console.info(
      `[Campañas] ${resultado.campanas?.length || 0} referencias encontradas. ${filtrado.campanas.length} conservadas después del filtro.`
    );

    // ======================================
    // MENSAJES DE CONTINUIDAD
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

    // ======================================
    // PREPARAR RESULTADO
    // ======================================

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
    // VIGENCIA DE CACHÉ
    // ======================================

    // No gastar una consulta cada cinco minutos cuando Brave funciona pero
    // el índice público es parcial. Los fallos de lectura sí permiten reintento.
    const d = resultado.diagnostico_busqueda || {};
    const braveCompletado = ['consultada','sin_resultados'].includes(resultado.buscador);
    const ttl = (resultado.estado_busqueda === 'consultada' || (braveCompletado && !d.fallos))
      && !['control_no_disponible','proveedor_no_disponible'].includes(estadoControl)
      ? TTL_OK : estadoControl === 'limite_mensual' ? 3600 : TTL_ERROR;

    // Conservar referencias anteriormente verificadas si las fuentes fallan.
    // No presentar información histórica como si se hubiera verificado hoy.
    if (resultado.estado_busqueda !== 'consultada' && anterior?.campanas?.some(c=>c.origen==='web_oficial')) {
      const previas = anterior.campanas.filter(c=>c.origen==='web_oficial' &&
        !valor.campanas.some(n=>n.url===c.url));
      if(previas.length) {
        valor = depurarResultado({...valor,
          campanas:[...valor.campanas,...previas.map(c=>({...c,consulta_anterior:true,
            alcance: c.consulta_anterior ? c.alcance : 'Referencia recuperada de una consulta anterior; no se pudo volver a comprobar. '+c.alcance}))],
          limitacion:valor.limitacion+' Algunas referencias proceden de una consulta anterior y no se revalidaron.'
        },v.anio);
      }
    }

    // ======================================
    // ALMACENAR RESULTADOS FILTRADOS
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
          '[Campañas] Resultado filtrado guardado en caché persistente.'
        );

      } catch {

        console.warn(
          '[Campañas] No se pudo guardar el resultado en la caché.'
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
// EXPORTAR SERVICIO
// ==========================================

module.exports = {

  ...base,

  buscarCampanasEnLinea,

  depurarResultado

};