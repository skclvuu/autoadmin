const { consultarCampanas } = require('./campanasChile');

const HOSTS = new Set([
  'sernac.cl',
  'www.sernac.cl',
  'sernac.gob.cl',
  'www.sernac.gob.cl',
  'sernac.gov.cl',
  'www.sernac.gov.cl'
]);

const INDICES = [
  'https://www.sernac.cl/portal/619/w3-article-22031.html',
  'https://www.sernac.cl/portal/619/w3-article-22414.html',
  'https://www.sernac.cl/portal/619/w3-article-22115.html'
];

const BRAVE =
  'https://api.search.brave.com/res/v1/web/search';

const MAX_HTML = 5 * 1024 * 1024;
const MAX_ARTICULOS = 8;

const TTL = 6 * 3600 * 1000;
const TTL_ERROR = 5 * 60 * 1000;

const MAX_CACHE = 300;

const cache = new Map();
const pendientes = new Map();

let indiceCache = null;
let indicePendiente = null;

// ==========================================
// VALIDAR ENLACES OFICIALES
// ==========================================

function oficial(valor, base) {
  try {
    const u = new URL(valor, base);

    if (
      u.protocol !== 'https:' ||
      !HOSTS.has(u.hostname) ||
      u.port ||
      u.username ||
      u.password ||
      !/^\/portal\/\d+\/w3-(?:article|propertyvalue)-\d+\.html$/
        .test(u.pathname)
    ) {
      return null;
    }

    u.search = '';
    u.hash = '';

    return u.href;

  } catch {
    return null;
  }
}

function idArticulo(url) {
  return /\/w3-article-(\d+)\.html$/
    .exec(url || '')?.[1] || null;
}

// ==========================================
// NORMALIZACIÃ“N DE TEXTO
// ==========================================

const normal = s => String(s ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase();

function entidad(s) {
  const map = {
    amp: '&',
    quot: '"',
    apos: "'",
    nbsp: ' ',
    lt: '<',
    gt: '>',
    aacute: 'Ã¡',
    eacute: 'Ã©',
    iacute: 'Ã­',
    oacute: 'Ã³',
    uacute: 'Ãº',
    ntilde: 'Ã±',
    uuml: 'Ã¼'
  };

  return String(s || '').replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,

    (m, x) => {
      if (x[0] === '#') {
        const n = x[1].toLowerCase() === 'x'

          ? parseInt(x.slice(2), 16)

          : Number(x.slice(1));

        return n > 0 && n <= 0x10ffff

          ? String.fromCodePoint(n)

          : ' ';
      }

      return map[x.toLowerCase()] || m;
    }
  );
}

const sinInstrucciones = h => String(h || '')
  .replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(
    /<(script|style|noscript|template|svg)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
    ' '
  );

const plano = h => entidad(
  sinInstrucciones(h)
    .replace(/<[^>]*>/g, ' ')
)
  .replace(/\s+/g, ' ')
  .trim();

// ==========================================
// VALIDAR DATOS TÃ‰CNICOS
// ==========================================

function datosValidos(v) {
  const marca = String(v?.marca ?? '').trim();

  const modelo = String(v?.modelo ?? '').trim();

  const anio = Number(v?.anio);

  const campo = x =>
    x.length > 0 &&
    x.length <= 65 &&
    /^[\p{L}\p{N} .+()\-/]+$/u.test(x) &&
    !/\b[A-HJ-NPR-Z0-9]{17}\b/i.test(x);

  if (
    !campo(marca) ||
    !campo(modelo) ||
    !/^\d{4}$/.test(String(v?.anio ?? '')) ||
    anio < 1886 ||
    anio > 2100
  ) {
    return null;
  }

  return {
    marca,
    modelo,
    anio
  };
}

// ==========================================
// COMPARAR MARCAS Y MODELOS
// ==========================================

function coincide(texto, valor) {
  const partes = normal(valor)
    .match(/[a-z]+|\d+/g);

  if (!partes?.length) {
    return false;
  }

  const r = new RegExp(
    '(?:^|[^a-z0-9])' +
    partes.join('[\\s.\\-_/]*') +
    '(?=$|[^a-z0-9])',
    'i'
  );

  return r.test(normal(texto));
}

function coincideModelo(t, v) {
  const nombre = textoModelo(t);

  if (
    coincide(
      nombre,
      v.marca + ' ' + v.modelo
    )
  ) {
    return true;
  }

  if (/^\d+$/.test(v.modelo.trim())) {
    return new RegExp(
      '\\bmodelos?\\s+' +
      v.modelo.trim() +
      '(?![a-z0-9])',
      'i'
    ).test(nombre);
  }

  return coincide(nombre, v.modelo);
}

function coincideMarca(t, v) {
  return coincide(t, v.marca) ||

    coincide(
      t,
      v.marca + ' ' + v.modelo
    );
}

function alerta(t) {
  return /alerta(?:s)?\s+(?:de\s+)?seguridad/i
    .test(normal(t));
}

function vehicular(t) {
  return /\b(?:vehiculos?|automoviles?|camionetas?|autos?|camiones?|motocicletas?)\b/
    .test(normal(t));
}

function textoModelo(t) {
  return normal(t).split(
    /\b(?:anos?|periodo(?: de)?|comercializ[a-z]*|fabricad[a-z]*|vendid[a-z]*)\s+(?:(?:en|entre|desde|durante|de|el|los)\s+)*[^a-z]*/
  )[0];
}

function esVarios(t) {
  return /\b(?:varios|diversos|distintos|diferentes)\s+modelos\b/
    .test(normal(t));
}

// ==========================================
// EXTRAER ENLACES DE SERNAC
// ==========================================

function extraerEnlaces(html, base) {
  const salida = [];

  const limpio = sinInstrucciones(html);

  for (
    const a of limpio.matchAll(
      /<a\b[^>]*\bhref\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a\s*>/gi
    )
  ) {
    const url = oficial(
      entidad(
        a[1] || a[2] || a[3]
      ),
      base
    );

    const titulo = plano(a[4]);

    if (url && titulo) {
      salida.push({
        url,
        titulo
      });
    }
  }

  return salida;
}

// ==========================================
// FECHA DE PUBLICACIÃ“N
// ==========================================

const meses = {
  enero: '01',
  febrero: '02',
  marzo: '03',
  abril: '04',
  mayo: '05',
  junio: '06',
  julio: '07',
  agosto: '08',
  septiembre: '09',
  setiembre: '09',
  octubre: '10',
  noviembre: '11',
  diciembre: '12'
};

function fechaPublicacion(h, titulo) {
  const cabecera = h.slice(
    0,
    Math.min(h.length, 70000)
  );

  const encabezados = [
    ...cabecera.matchAll(
      /<h[12]\b[^>]*>([\s\S]*?)<\/h[12]\s*>/gi
    )
  ];

  const i = encabezados.find(
    m => plano(m[1]) === titulo
  )?.index ?? -1;

  if (i < 0) {
    return null;
  }

  const proximidad = cabecera.slice(
    i,
    i + 12000
  );

  const time =
    /<time\b[^>]*datetime=["'](\d{4}-\d{2}-\d{2})[^"']*["']/i
      .exec(proximidad);

  if (time) {
    return time[1];
  }

  for (
    const m of proximidad.matchAll(
      /<(p|span|div)\b[^>]*>([^<>]{4,100})<\/\1\s*>/gi
    )
  ) {
    const f =
      /^(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\s+de\s+(\d{4})$/
        .exec(normal(plano(m[2])));

    if (f) {
      return f[3] + '-' +
        meses[f[2]] + '-' +
        f[1].padStart(2, '0');
    }
  }

  return null;
}

// ==========================================
// PERIODO GENERAL DEL TÃTULO
// ==========================================

function periodoTitulo(t) {
  const titulo = normal(t)
    .replace(/\s*[-â€“]\s*sernac.*$/i, '')
    .replace(/[\s.,:;)]+$/g, '');

  const m =
    /\b(?:anos?|periodo)\s*(?:de\s*)?(19\d{2}|20\d{2})(?:\s*(?:[-â€“â€”]|a|y)\s*(19\d{2}|20\d{2}))?\b/
      .exec(titulo) ||

    /(?:^|[\s,(])(19\d{2}|20\d{2})\s*(?:[-â€“â€”]|\ba\b|\by\b)\s*(19\d{2}|20\d{2})$/
      .exec(titulo);

  if (!m) {
    return null;
  }

  const desde = Number(m[1]);

  const hasta = Number(m[2] || m[1]);

  return hasta >= desde

    ? { desde, hasta }

    : null;
}

// ==========================================
// NUEVO: LEER AÃ‘OS DE TABLAS OFICIALES
// ==========================================

function aniosCelda(texto) {
  const t = normal(texto).trim();

  const m =
    /^(19\d{2}|20\d{2})\s*(?:[-â€“â€”]|a|hasta)\s*(19\d{2}|20\d{2})$/
      .exec(t);

  if (m) {
    const a = Number(m[1]);

    const b = Number(m[2]);

    return b >= a && b - a <= 40

      ? Array.from(
        { length: b - a + 1 },
        (_, i) => a + i
      )

      : null;
  }

  if (
    !/^(?:19|20)\d{2}(?:\s*(?:\/|,|;|\by\b)\s*(?:\d{2}|\d{4}))*$/
      .test(t)
  ) {
    return null;
  }

  const partes = t.match(/\d+/g);

  const siglo =
    Math.floor(Number(partes[0]) / 100) * 100;

  const anios = partes.map(
    x => x.length === 2

      ? siglo + Number(x)

      : Number(x)
  );

  return anios.every(
    a => a >= 1886 && a <= 2100
  )

    ? [...new Set(anios)]

    : null;
}

// ==========================================
// COMPARAR MODELO CON FILA DE TABLA
// ==========================================

function modeloFila(texto, v) {
  const limpiar = x => normal(x)
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  const fila = limpiar(texto);

  const modelo = limpiar(v.modelo);

  const marca = limpiar(v.marca);

  const sinMarca =
    fila.startsWith(marca + ' ')

      ? fila.slice(marca.length + 1)

      : fila;

  // Coincidencia del modelo.

  if (
    sinMarca.replace(/ /g, '') ===
    modelo.replace(/ /g, '')
  ) {
    return 2;
  }

  // Coincidencia de familia.
  // No confirma una variante especÃ­fica.

  if (
    /^[a-z]{3,}$/.test(sinMarca) &&
    modelo.startsWith(sinMarca + ' ')
  ) {
    return 1;
  }

  return 0;
}

// ==========================================
// NUEVO: VERIFICAR ALCANCE POR MODELO
// ==========================================

function alcanceTabla(html, v) {
  const filasModelo = [];

  let tablas = 0;

  for (
    const t of html.matchAll(
      /<table\b[^>]*>([\s\S]*?)<\/table\s*>/gi
    )
  ) {
    const filas = [
      ...t[1].matchAll(
        /<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi
      )
    ].map(r =>
      [
        ...r[1].matchAll(
          /<(td|th)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi
        )
      ].map(c => plano(c[2]))
    );

    let im = -1;

    let ia = -1;

    for (const fila of filas) {
      const encabezados = fila.map(normal);

      const m = encabezados.findIndex(
        x =>
          /^(?:marca y )?modelos?(?: de vehiculos?)?$/
            .test(x.trim())
      );

      const a = encabezados.findIndex(
        x =>
          /^(?:anos?(?: de (?:modelo|fabricacion|venta|comercializacion))?|periodo(?: de (?:ventas?|comercializacion|fabricacion))|fecha de comercializacion)$/
            .test(x.trim())
      );

      if (m >= 0 && a >= 0 && m !== a) {
        im = m;
        ia = a;

        tablas++;

        continue;
      }

      if (
        im < 0 ||
        ia < 0 ||
        fila.length <= Math.max(im, ia)
      ) {
        continue;
      }

      const grado = modeloFila(
        fila[im],
        v
      );

      if (grado) {
        filasModelo.push({
          grado,

          anios: aniosCelda(fila[ia])
        });
      }
    }
  }

  if (!filasModelo.length) {
    return {
      tablas,
      estado: 'no_identificado'
    };
  }

  const grado = Math.max(
    ...filasModelo.map(x => x.grado)
  );

  const relevantes =
    filasModelo.filter(
      x => x.grado === grado
    );

  const conocidas =
    relevantes.filter(x => x.anios);

  const compatibles =
    conocidas.filter(
      x => x.anios.includes(v.anio)
    );

  if (compatibles.length) {
    const anios = compatibles.flatMap(
      x => x.anios
    );

    return {
      tablas,

      estado: 'compatible',

      grado,

      desde: Math.min(...anios),

      hasta: Math.max(...anios)
    };
  }

  if (
    conocidas.length === relevantes.length
  ) {
    return {
      tablas,
      estado: 'incompatible'
    };
  }

  return {
    tablas,
    estado: 'incierto'
  };
}

// ==========================================
// RESPALDO DE BRAVE
// ==========================================

function referenciaPendiente(enlace, v) {
  const url = oficial(enlace?.url);

  if (
    !url ||
    !idArticulo(url) ||
    ![
      'sernac.cl',
      'www.sernac.cl'
    ].includes(new URL(url).hostname)
  ) {
    return null;
  }

  const titulo = plano(
    String(enlace.titulo || '')
      .slice(0, 600)
  )
    .replace(/\s*[-â€“]\s*SERNAC.*$/i, '')
    .trim();

  const periodo = periodoTitulo(titulo);

  if (
    !alerta(titulo) ||
    !coincideMarca(titulo, v) ||
    !coincideModelo(titulo, v) ||
    esVarios(titulo) ||
    !periodo ||
    v.anio < periodo.desde ||
    v.anio > periodo.hasta
  ) {
    return null;
  }

  return {
    id: 'SERNAC-BRAVE-' + idArticulo(url),

    origen: 'indice_brave',

    titulo,
    url,

    marca: v.marca,
    modelo: v.modelo,

    desde: periodo.desde,
    hasta: periodo.hasta,

    fecha: null,
    defecto: null,

    estado: 'pendiente_verificacion',

    vin_verificado: false,

    alcance:
      'Coincidencia en el tÃ­tulo indexado por Brave. No se pudo leer la publicaciÃ³n oficial; alcance, variante y VIN deben comprobarse.'
  };
}

// ==========================================
// VERIFICAR PUBLICACIÃ“N OFICIAL
// ==========================================

function verificarArticulo(html, url, v) {
  const id = idArticulo(url);

  if (!id || !oficial(url)) {
    return null;
  }

  const h = sinInstrucciones(html);

  const encabezados = [
    ...h.matchAll(
      /<h[12]\b[^>]*>([\s\S]*?)<\/h[12]\s*>/gi
    )
  ].map(m => plano(m[1]));

  const titulo = (
    encabezados.find(
      t =>
        alerta(t) &&
        coincideMarca(t, v)
    ) ||

    plano(
      /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i
        .exec(h)?.[1] || ''
    )
  ).replace(/\s*[-â€“]\s*SERNAC.*$/i, '');

  if (
    !alerta(titulo) ||
    !coincideMarca(titulo, v)
  ) {
    return null;
  }

  const parrafos = [
    ...h.matchAll(
      /<p\b[^>]*>([\s\S]*?)<\/p\s*>/gi
    )
  ]
    .map(m => plano(m[1]))
    .filter(t => t.length > 30);

  const intro = parrafos.find(
    t =>
      coincideMarca(t, v) &&
      coincideModelo(t, v) &&
      /\bsernac\b/i.test(t) &&
      /\b(?:chile|chileno|chilena)\b/i.test(t) &&
      vehicular(t)
  );

  const modeloTitulo =
    coincideModelo(titulo, v);

  // Leer el periodo especÃ­fico del modelo.

  const tabla = alcanceTabla(h, v);

  // Si la tabla oficial contiene un periodo
  // incompatible, se descarta la campaÃ±a.

  if (tabla.estado === 'incompatible') {
    return null;
  }

  if (
    !modeloTitulo &&
    !intro &&
    tabla.estado !== 'compatible'
  ) {
    return null;
  }

  const contexto = intro ||

    parrafos.find(
      t =>
        /\bsernac\b/i.test(t) &&
        /\bchile\b/i.test(t) &&
        coincideMarca(t, v) &&
        vehicular(t)
    );

  if (!contexto) {
    return null;
  }

  const periodo =
    tabla.estado === 'compatible'

      ? tabla

      : periodoTitulo(titulo);

  if (
    periodo &&
    (
      v.anio < periodo.desde ||
      v.anio > periodo.hasta
    )
  ) {
    return null;
  }

  const especifica =
    tabla.estado === 'compatible'

      ? tabla.grado === 2

      : Boolean(
        periodo &&
        modeloTitulo &&
        !esVarios(titulo) &&
        !tabla.tablas
      );

  // Extraer Ãºnicamente un fragmento documentado.

  const defecto =
    /\b(?:debido a|producto de|a causa de)\s+([^.!?;]+(?:\.[0-9]+[^.!?;]*)?)/i
      .exec(contexto)?.[1]?.trim();

  const extracto = defecto

    ? defecto.split(/\s+/)
      .slice(0, 20)
      .join(' ')

    : null;

  const fecha = fechaPublicacion(
    h,
    titulo
  );

  return {
    id: 'SERNAC-WEB-' + id,

    origen: 'web_oficial',

    marca: v.marca,

    modelo: v.modelo,

    titulo,

    fecha,

    desde: periodo?.desde ?? null,

    hasta: periodo?.hasta ?? null,

    alcance:

      tabla.estado === 'compatible'

        ? 'La tabla oficial contiene un periodo compatible para ' +

          (
            tabla.grado === 2

              ? 'el modelo.'

              : 'la familia del modelo; la variante exacta requiere verificaciÃ³n.'
          ) +

          ' Compruebe VIN con la marca.'

        : especifica

          ? 'El aÃ±o registrado coincide con el periodo del tÃ­tulo. Verifique fechas de comercializaciÃ³n, variante y VIN en la publicaciÃ³n.'

          : 'Marca y modelo mencionados; su asociaciÃ³n exacta y el alcance por aÃ±o o variante no se han verificado automÃ¡ticamente. Consulte la publicaciÃ³n.',

    defecto: extracto

      ? 'Extracto oficial: ' + extracto

      : null,

    estado: especifica

      ? 'posible_coincidencia'

      : 'referencia_por_verificar',

    vin_verificado: false,

    url
  };
}

// ==========================================
// CONTROLAR TAMAÃ‘O DE RESPUESTAS
// ==========================================

async function leerLimitado(res, limite) {
  if (!res.ok || !res.body) {
    throw Error('fuente no disponible');
  }

  const declarado = Number(
    res.headers.get('content-length')
  );

  if (declarado > limite) {
    await res.body.cancel();

    throw Error('respuesta extensa');
  }

  const reader = res.body.getReader();

  const decoder = new TextDecoder();

  let bytes = 0;

  let texto = '';

  try {
    for (;;) {
      const { done, value } =
        await reader.read();

      if (done) {
        return texto + decoder.decode();
      }

      bytes += value.byteLength;

      if (bytes > limite) {
        throw Error('respuesta extensa');
      }

      texto += decoder.decode(
        value,
        {
          stream: true
        }
      );
    }

  } finally {
    await reader.cancel().catch(() => {});
  }
}

// ==========================================
// LEER PUBLICACIÃ“N
// ==========================================

async function pagina(
  url,
  fetcher = fetch,
  signal = AbortSignal.timeout(20000)
) {
  signal = AbortSignal.any([
    signal,
    AbortSignal.timeout(20000)
  ]);

  let destino = oficial(url);

  if (!destino) {
    throw Error('URL no oficial');
  }

  for (let n = 0; n < 3; n++) {
    const res = await fetcher(
      destino,
      {
        signal,

        redirect: 'manual',

        headers: {
          Accept: 'text/html',

          'User-Agent':
            'AutoAdmin/2.0 (consulta de alertas publicas)'
        }
      }
    );

    if (
      [301, 302, 303, 307, 308]
        .includes(res.status)
    ) {
      await res.body?.cancel();

      destino = oficial(
        res.headers.get('location'),
        destino
      );

      if (!destino) {
        throw Error(
          'redireccion no oficial'
        );
      }

      continue;
    }

    if (
      !/text\/html|application\/xhtml\+xml/i.test(
        res.headers.get('content-type') || ''
      )
    ) {
      await res.body?.cancel();

      throw Error('contenido no HTML');
    }

    return {
      html: await leerLimitado(
        res,
        MAX_HTML
      ),

      url: destino
    };
  }

  throw Error('redireccion excesiva');
}

// ==========================================
// BÃšSQUEDA EN BRAVE
// ==========================================

async function buscarBrave(
  v,
  fetcher,
  key,
  signal
) {
  if (!key) {
    return {
      estado: 'no_configurada',
      enlaces: []
    };
  }

  try {
    const u = new URL(BRAVE);

    u.searchParams.set(
      'q',

      'site:sernac.cl ' +
      v.marca + ' ' +
      v.modelo + ' ' +
      v.anio +
      ' alerta seguridad'
    );

    u.searchParams.set('count', '15');

    u.searchParams.set('search_lang', 'es');

    const r = await fetcher(
      u.href,
      {
        signal: AbortSignal.any([
          signal,
          AbortSignal.timeout(8000)
        ]),

        redirect: 'error',

        headers: {
          Accept: 'application/json',

          'X-Subscription-Token': key
        }
      }
    );

    const json = JSON.parse(
      await leerLimitado(
        r,
        1024 * 1024
      )
    );

    const resultados =
      Array.isArray(json.web?.results)

        ? json.web.results

        : [];

    return {
      estado: resultados.length

        ? 'consultada'

        : 'sin_resultados',

      cantidad: resultados.length,

      enlaces: resultados

        .map(x => ({
          url: oficial(x.url),

          titulo: String(x.title || '')
        }))

        .filter(
          x =>
            x.url &&
            idArticulo(x.url)
        )
    };

  } catch {
    return {
      estado: 'no_disponible',

      enlaces: []
    };
  }
}

// ==========================================
// CONSULTAR ÃNDICE OFICIAL
// ==========================================

async function cargarIndice(
  fetcher,
  signal
) {
  const inicial =
    await Promise.allSettled(
      INDICES.map(async u => {
        const p = await pagina(
          u,
          fetcher,
          signal
        );

        return extraerEnlaces(
          p.html,
          p.url
        );
      })
    );

  const enlaces = inicial.flatMap(
    r => r.status === 'fulfilled'

      ? r.value

      : []
  );

  const indicesExtra = [
    ...new Set(
      enlaces

        .filter(
          x =>
            /^(?:19|20)\d{2}$/
              .test(x.titulo) &&

            /w3-propertyvalue-/
              .test(x.url)
        )

        .map(x => x.url)
    )
  ].slice(0, 2);

  const extras =
    await Promise.allSettled(
      indicesExtra.map(async u => {
        const p = await pagina(
          u,
          fetcher,
          signal
        );

        return extraerEnlaces(
          p.html,
          p.url
        );
      })
    );

  const todas = [
    ...enlaces,

    ...extras.flatMap(
      r => r.status === 'fulfilled'

        ? r.value

        : []
    )
  ];

  const alertas = todas.filter(
    x =>
      idArticulo(x.url) &&
      alerta(x.titulo)
  );

  return {
    enlaces: alertas,

    estado: alertas.length

      ? 'consultado'

      : 'no_disponible'
  };
}

// ==========================================
// CACHÃ‰ DEL ÃNDICE
// ==========================================

async function indice(
  fetcher,
  signal,
  usarCache
) {
  if (!usarCache) {
    return cargarIndice(
      fetcher,
      signal
    );
  }

  if (
    indiceCache &&
    indiceCache.hasta > Date.now()
  ) {
    return indiceCache.valor;
  }

  if (!indicePendiente) {
    indicePendiente = cargarIndice(
      fetcher,
      signal
    )

      .then(valor => {
        indiceCache = {
          valor,

          hasta: Date.now() + (

            valor.estado === 'consultado'

              ? 30 * 60 * 1000

              : TTL_ERROR
          )
        };

        return valor;
      })

      .finally(() => {
        indicePendiente = null;
      });
  }

  return indicePendiente;
}

// ==========================================
// FUNCIÃ“N PRINCIPAL
// ==========================================

async function buscarCampanasEnLinea(
  vehiculo,
  opts = {}
) {
  const local =
    consultarCampanas(vehiculo);

  const v = datosValidos(vehiculo);

  const base = {
    ...local,

    limitacion:
      'BÃºsqueda oficial automÃ¡tica de alcance parcial y catÃ¡logo local de respaldo. No certifica ausencia de campaÃ±as ni aplicaciÃ³n a un VIN. El aÃ±o registrado puede diferir del periodo de venta o fabricaciÃ³n. Compruebe versiÃ³n, VIN y estado de reparaciÃ³n con la marca.'
  };

  if (!v) {
    return {
      ...base,

      estado_busqueda: 'datos_insuficientes',

      resultados_web: 0
    };
  }

  const fetcher = opts.fetcher || fetch;

  const key =
    opts.braveKey ??
    process.env.BRAVE_SEARCH_API_KEY ??
    '';

  const usarCache = !opts.fetcher;

  const k = JSON.stringify([
    normal(v.marca),
    normal(v.modelo),
    v.anio,
    !!key
  ]);

  const hit = cache.get(k);

  if (
    usarCache &&
    hit?.hasta > Date.now()
  ) {
    return {
      ...hit.valor,
      desde_cache: true
    };
  }

  if (usarCache && pendientes.has(k)) {
    return pendientes.get(k);
  }

  if (
    usarCache &&
    pendientes.size >= 4
  ) {
    return {
      ...base,

      estado_busqueda: 'no_disponible',

      resultados_web: 0
    };
  }

  const tarea = (async () => {

    const signal =
      AbortSignal.timeout(50000);

    const idxPromise = indice(
      fetcher,

      AbortSignal.any([
        signal,
        AbortSignal.timeout(20000)
      ]),

      usarCache ||
      opts.cacheIndice === true
    );

    const brave = await buscarBrave(
      v,
      fetcher,
      key,
      signal
    );

    const vistos = new Set();

    const articulos_descartados =
      new Set();

    const documentos = [];

    const referenciasPendientes =
      new Map();

    const bravePorId = new Map(
      brave.enlaces.map(
        x => [
          idArticulo(x.url),
          x
        ]
      )
    );

    function conservarPendiente(url) {
      const id = idArticulo(url);

      const x = bravePorId.get(id);

      const r =
        x && referenciaPendiente(x, v);

      if (r) {
        referenciasPendientes.set(
          id,
          r
        );
      }
    }

    let fallos = 0;
    let descartados = 0;
    let candidatos = 0;
    let omitidos = 0;

    // ======================================
    // SELECCIÃ“N DE CANDIDATOS
    // ======================================

    function seleccionar(enlaces) {
      return enlaces

        .filter(x => {
          if (
            !idArticulo(x.url) ||
            !alerta(x.titulo) ||
            !coincideMarca(x.titulo, v)
          ) {
            return false;
          }

          if (
            !coincideModelo(x.titulo, v) &&
            !esVarios(x.titulo) &&
            !/\bmodelos\b/
              .test(normal(x.titulo))
          ) {
            return false;
          }

          const p = periodoTitulo(
            x.titulo
          );

          return !p || (
            v.anio >= p.desde &&
            v.anio <= p.hasta
          );
        })

        .sort((a, b) =>
          Number(
            coincideModelo(b.titulo, v)
          ) -

          Number(
            coincideModelo(a.titulo, v)
          )
        );
    }

    // ======================================
    // VERIFICAR ARTÃCULOS
    // ======================================

    async function verificar(
      enlaces,
      maximo,
      final = false
    ) {
      const urls = [];

      for (const x of seleccionar(enlaces)) {
        const id = idArticulo(x.url);

        if (vistos.has(id)) {
          continue;
        }

        if (
          urls.length >= maximo ||
          candidatos >= MAX_ARTICULOS
        ) {
          if (final) {
            omitidos++;
          }

          continue;
        }

        vistos.add(id);

        urls.push(x.url);

        candidatos++;
      }

      for (
        let i = 0;
        i < urls.length;
        i += 4
      ) {
        if (signal.aborted) {
          fallos += urls.length - i;

          urls.slice(i)
            .forEach(conservarPendiente);

          break;
        }

        const lote =
          await Promise.allSettled(
            urls.slice(i, i + 4)

              .map(async u => {
                const p = await pagina(
                  u,
                  fetcher,
                  signal
                );

                return verificarArticulo(
                  p.html,
                  p.url,
                  v
                );
              })
          );

        for (const [j, r] of lote.entries()) {
          if (r.status === 'rejected') {
            fallos++;

            conservarPendiente(
              urls[i + j]
            );

          } else if (r.value) {
            documentos.push(r.value);

          } else {
            descartados++;

            articulos_descartados.add(
              idArticulo(urls[i + j])
            );
          }
        }
      }
    }

    await verificar(
      brave.enlaces,
      4
    );

    const idx = await idxPromise;

    await verificar(
      [
        ...brave.enlaces,
        ...idx.enlaces
      ],

      MAX_ARTICULOS - candidatos,

      true
    );

    // ======================================
    // RESULTADOS ÃšNICOS Y CATÃLOGO LOCAL
    // ======================================

    const unicos = [
      ...new Map(
        documentos.map(
          x => [
            idArticulo(x.url),
            x
          ]
        )
      ).values()
    ];

    const confirmados = new Set(
      unicos.map(
        x => idArticulo(x.url)
      )
    );

    const campanas = [
      ...unicos,

      ...local.campanas

        .filter(x =>
          !confirmados.has(
            idArticulo(x.url)
          ) &&

          !articulos_descartados.has(
            idArticulo(x.url)
          )
        )

        .map(x => ({
          ...x,
          origen: 'catalogo_local'
        }))
    ];

    // ======================================
    // ESTADO DE BÃšSQUEDA
    // ======================================

    const estado_busqueda =

      (
        idx.estado === 'consultado' ||

        brave.estado === 'consultada' ||

        brave.estado === 'sin_resultados'
      )

        ? (
          fallos ||
          omitidos ||
          signal.aborted ||
          idx.estado !== 'consultado' ||

          (
            key &&
            brave.estado === 'no_disponible'
          )

            ? 'parcial'

            : 'consultada'
        )

        : 'no_disponible';

    const referencias_pendientes = [
      ...referenciasPendientes.values()
    ]

      .filter(r =>
        !campanas.some(c =>
          idArticulo(c.url) ===
          idArticulo(r.url)
        )
      )

      .slice(0, 8);

    // ======================================
    // PREPARAR RESPUESTA
    // ======================================

    const valor = {
      ...base,

      campanas,

      referencias_pendientes,

      articulos_descartados: [
        ...articulos_descartados
      ],

      estado: campanas.length

        ? 'coincidencias_posibles'

        : referencias_pendientes.length

          ? 'referencias_pendientes'

          : base.estado === 'no_disponible'

            ? 'no_disponible'

            : 'sin_coincidencias',

      estado_busqueda,

      indice: idx.estado,

      buscador: brave.estado,

      resultados_web: unicos.length,

      diagnostico_busqueda: {
        resultados_brave:
          brave.cantidad || 0,

        candidatos_verificados:
          candidatos - fallos,

        descartados,

        fallos,

        omitidos,

        referencias_pendientes:
          referencias_pendientes.length
      },

      fecha_consulta:
        new Date().toISOString(),

      desde_cache: false
    };

    if (referencias_pendientes.length) {
      valor.limitacion +=
        ' Hay enlaces indexados por Brave pendientes de verificaciÃ³n; no son campaÃ±as confirmadas.';
    }

    if (usarCache) {
      if (cache.size >= MAX_CACHE) {
        cache.delete(
          cache.keys().next().value
        );
      }

      cache.set(k, {
        valor,

        hasta: Date.now() + (

          estado_busqueda === 'consultada'

            ? TTL

            : TTL_ERROR
        )
      });
    }

    return valor;

  })().catch(() => ({
    ...base,

    estado_busqueda: 'no_disponible',

    resultados_web: 0
  }));

  if (usarCache) {
    pendientes.set(k, tarea);
  }

  try {
    return await tarea;

  } finally {
    if (usarCache) {
      pendientes.delete(k);
    }
  }
}

// ==========================================
// EXPORTAR FUNCIONES
// ==========================================

module.exports = {
  buscarCampanasEnLinea,
  verificarArticulo,
  extraerEnlaces,
  oficial,
  coincide,
  datosValidos,
  pagina,
  periodoTitulo,
  alcanceTabla
};