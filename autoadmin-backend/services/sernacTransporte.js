const { setTimeout: esperar } =
  require('node:timers/promises');

// ==========================================
// CONFIGURACIÓN
// ==========================================

const HOSTS_PERMITIDOS = new Set([
  'www.sernac.cl',
  'sernac.cl',
  'www.sernac.gob.cl',
  'sernac.gob.cl',
  'www.sernac.gov.cl',
  'sernac.gov.cl'
]);

const MAX_INTENTOS = 2;

const TIEMPOS_INTENTO = [
  8000,
  11000
];

// ==========================================
// VALIDAR URL OFICIAL
// ==========================================

function esOficial(valor) {
  try {
    const url = new URL(valor);

    return (
      url.protocol === 'https:' &&
      HOSTS_PERMITIDOS.has(url.hostname) &&
      !url.port &&
      !url.username &&
      !url.password &&
      /^\/portal\/\d+\/w3-(article|propertyvalue)-\d+\.html$/
        .test(url.pathname)
    );

  } catch {
    return false;
  }
}

// ==========================================
// CONFIGURACIÓN PRIVADA DEL WORKER
// ==========================================

function obtenerConfiguracion() {
  const direccion = String(
    process.env.SERNAC_WORKER_URL || ''
  ).trim();

  const token = String(
    process.env.SERNAC_WORKER_TOKEN || ''
  ).trim();

  if (!direccion || !token) {
    return null;
  }

  try {
    const url = new URL(direccion);

    if (
      url.protocol !== 'https:' ||
      !url.hostname.endsWith('.workers.dev') ||
      url.username ||
      url.password ||
      url.port ||
      url.pathname !== '/' ||
      url.search ||
      url.hash ||
      !/^[a-f0-9]{64}$/i.test(token)
    ) {
      return null;
    }

    return {
      url,
      token
    };

  } catch {
    return null;
  }
}

// ==========================================
// CONSULTA DIRECTA DE RESPALDO
// ==========================================

async function consultaDirecta(
  destino,
  opciones = {}
) {
  const signal = opciones.signal

    ? AbortSignal.any([
      opciones.signal,
      AbortSignal.timeout(8000)
    ])

    : AbortSignal.timeout(8000);

  return fetch(
    destino,
    {
      ...opciones,

      signal,

      redirect: 'manual'
    }
  );
}

// ==========================================
// CONSULTAR SERNAC MEDIANTE CLOUDFLARE
// ==========================================

async function consultarSernac(
  destino,
  opciones = {}
) {
  if (!esOficial(destino)) {
    throw new Error(
      'Destino SERNAC no permitido'
    );
  }

  const config = obtenerConfiguracion();

  if (!config) {
    console.info(
      '[SERNAC] Worker no configurado. Consulta directa.'
    );

    return consultaDirecta(
      destino,
      opciones
    );
  }

  const endpoint = new URL(
    '/consulta',
    config.url
  );

  endpoint.searchParams.set(
    'url',
    destino
  );

  // ========================================
  // REINTENTOS CONTROLADOS
  // ========================================

  for (
    let intento = 0;
    intento < MAX_INTENTOS;
    intento++
  ) {
    if (opciones.signal?.aborted) {
      break;
    }

    const inicio = Date.now();

    const timeout = AbortSignal.timeout(
      TIEMPOS_INTENTO[intento]
    );

    const signal = opciones.signal

      ? AbortSignal.any([
        opciones.signal,
        timeout
      ])

      : timeout;

    try {
      const respuesta = await fetch(
        endpoint.href,
        {
          method: 'GET',

          redirect: 'manual',

          signal,

          headers: {
            'Accept': 'text/html',

            'Authorization':
              `Bearer ${config.token}`
          }
        }
      );

      // ====================================
      // REDIRECCIONES OFICIALES
      // ====================================

      if (
        [301, 302, 303, 307, 308]
          .includes(respuesta.status)
      ) {
        const ubicacion =
          respuesta.headers.get('location');

        if (!esOficial(ubicacion)) {
          await respuesta.body?.cancel();

          throw new Error(
            'Redireccion no permitida'
          );
        }

        return respuesta;
      }

      // ====================================
      // CONSULTA EXITOSA
      // ====================================

      if (respuesta.ok) {
        console.info(
          `[SERNAC] Lectura exitosa mediante Cloudflare. Intento ${intento + 1}. Tiempo: ${Date.now() - inicio} ms.`
        );

        return respuesta;
      }

      console.warn(
        `[SERNAC] Worker HTTP ${respuesta.status}. Intento ${intento + 1}.`
      );

      await respuesta.body?.cancel();

      // No repetir automáticamente errores
      // de autenticación o configuración.

      if (
        [400, 401, 403, 404, 405, 429]
          .includes(respuesta.status)
      ) {
        break;
      }

      // Reintentar solamente fallos
      // temporales del servidor.

      if (
        ![500, 502, 503, 504]
          .includes(respuesta.status)
      ) {
        break;
      }

    } catch (error) {
      console.warn(
        `[SERNAC] Worker no disponible. Intento ${intento + 1}:`,
        error.message
      );
    }

    if (
      intento + 1 < MAX_INTENTOS &&
      !opciones.signal?.aborted
    ) {
      console.info(
        '[SERNAC] Reintentando lectura oficial.'
      );

      try {
        await esperar(
          300,

          undefined,

          opciones.signal
            ? { signal: opciones.signal }
            : {}
        );

      } catch {
        break;
      }
    }
  }

  // ========================================
  // RESPALDO FINAL
  // ========================================

  if (opciones.signal?.aborted) {
    throw new Error(
      'Tiempo disponible de consulta agotado'
    );
  }

  console.info(
    '[SERNAC] Intentando conexion directa de respaldo.'
  );

  return consultaDirecta(
    destino,
    opciones
  );
}

module.exports = {
  consultarSernac,
  esOficial
};