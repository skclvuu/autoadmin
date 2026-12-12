/* ============================================================
   AutoAdmin · Pasos del recorrido guiado
   Se arma según los módulos a los que el rol del usuario tiene acceso.
   Los elementos se localizan con atributos data-tour que están en
   MenuInicio.jsx, MenuLateralModulo.jsx y App.jsx.
   ============================================================ */

const esperar = (ms) => new Promise((r) => setTimeout(r, ms))
const esMovil = () => window.matchMedia('(max-width: 768px)').matches

// En móvil el menú lateral es un cajón cerrado: lo abrimos para poder señalarlo.
async function abrirMenuMovil() {
  await esperar(200) // deja que React pinte el módulo
  const abrir = document.querySelector('[data-tour="menu-toggle"]')
  if (abrir) {
    abrir.click()
    await esperar(350)
  }
}

// ...y lo cerramos para los pasos que señalan el contenido de la pantalla.
async function cerrarMenuMovil() {
  if (!esMovil()) return
  await esperar(200)
  const aside = document.querySelector('[data-tour="menu-lateral"]')
  const cerrar = document.querySelector('[data-tour="menu-cerrar"]')
  if (aside && cerrar && getComputedStyle(aside).visibility !== 'hidden') {
    cerrar.click()
    await esperar(350)
  }
}

// Nombre con el que cada módulo aparece en el menú lateral
const ETIQUETA = { 'Panel principal': 'Dashboard' }

// Lista de opciones con su explicación (ver CONFIG_MODULOS en MenuLateralModulo.jsx)
const lista = (items) =>
  items.length
    ? `<ul>${items.map(([nombre, desc]) => `<li><b>${nombre}:</b> ${desc}</li>`).join('')}</ul>`
    : ''

const nota = (html) => `<div class="aa-tour-nota">${html}</div>`

// Opciones reales del menú lateral de cada módulo, con una explicación breve de cada una
const DETALLE_MODULOS = {
  'Panel principal': {
    texto:
      'Tu pantalla de resumen: estadísticas del taller y lo más importante del día, repartido en tres vistas.',
    opciones: [
      ['Resumen general', 'los indicadores principales del taller de un vistazo.'],
      ['Operación y finanzas', 'cómo va el trabajo del taller y sus números.'],
      ['Cotizaciones, clientes y stock', 'un resumen de estos tres frentes en una sola vista.']
    ]
  },
  Clientes: {
    texto:
      'Aquí administras a tus clientes. Al guardar uno nuevo puedes pasar directo a registrar su vehículo.',
    opciones: [
      ['Directorio de clientes', 'la lista de todos tus clientes: agrega nuevos, búscalos y edita sus datos.']
    ]
  },
  Vehículos: {
    texto: 'Cada vehículo queda asociado a su cliente, y desde aquí puedes ver qué se le ha hecho.',
    opciones: [
      ['Registro de vehículos', 'registra un vehículo nuevo y elige a qué cliente pertenece.'],
      ['Historial de reparaciones', 'consulta las reparaciones que ha tenido cada vehículo.']
    ]
  },
  'Órdenes de trabajo': {
    texto:
      'Aquí se gestionan las reparaciones. El estado de cada orden (<b>Ingresada, Pendiente, En proceso o Terminada</b>) es el mismo que ve el cliente cuando consulta su patente en la página pública.',
    opciones: [
      ['Gestionar órdenes', 'crea órdenes y actualiza su estado a medida que avanza el trabajo.'],
      ['Todas las órdenes', 'el listado completo para buscar y revisar cualquier orden.']
    ]
  },
  Inventario: {
    texto:
      'Controla los repuestos del taller y su stock. Los que quedan bajo el mínimo se marcan como críticos, y al iniciar sesión se te avisa.',
    opciones: [
      ['Gestión de repuestos', 'agrega repuestos y revisa cuántos hay.'],
      ['Alertas de stock', 'los repuestos bajo el mínimo, para reponerlos a tiempo.'],
      ['Movimientos de inventario', 'el registro de entradas y salidas de repuestos.']
    ]
  },
  Cotizaciones: {
    texto:
      'Presupuestos de servicios para tus clientes. Se pueden enviar por correo con el PDF adjunto.',
    opciones: [
      ['Nueva cotización', 'arma el presupuesto para un cliente.'],
      ['Todas las cotizaciones', 'revisa las que ya creaste.']
    ]
  },
  Reportes: {
    texto:
      'Este módulo sirve para <b>descargar informes</b> del taller por período y revisar la trazabilidad. No es para el trabajo del día a día: eso se hace en los otros módulos.',
    opciones: [
      ['Órdenes de trabajo', 'descarga el informe de las órdenes.'],
      ['Inventario y trazabilidad', 'descarga el detalle de los movimientos de repuestos, para saber qué entró y qué salió.'],
      ['Clientes', 'descarga el informe de clientes.'],
      ['Productos y repuestos', 'descarga el informe de productos y repuestos.']
    ]
  },
  'Gestión de Personal': {
    texto: 'Administra a los trabajadores del taller y consulta su historial.',
    opciones: [
      ['Trabajadores registrados', 'la lista del personal: agrega, edita y consulta a cada trabajador.'],
      ['Historial de trabajadores', 'el historial del personal del taller.']
    ]
  }
}

/**
 * @param {object}   cfg
 * @param {string[]} cfg.modulos           módulos visibles para el rol actual
 * @param {Function} cfg.irA               (nombreModulo | null) => navega a esa pantalla
 * @param {string|null} cfg.origen         pantalla desde la que se inició (para volver al final)
 * @param {boolean}  cfg.puedeUsarChatbot  incluye el paso de AutoAdmin IA
 * @param {boolean}  cfg.tieneMiTaller     menciona "Mi taller" (solo administrador)
 */
export function construirPasosTutorial({ modulos, irA, origen, puedeUsarChatbot, tieneMiTaller }) {
  const pasos = []

  /* ---------- 1. Menú de inicio ---------- */
  pasos.push({
    titulo: '¡Bienvenido a AutoAdmin!',
    texto:
      'Te mostraremos cómo funciona cada parte del sistema, paso a paso.' +
      lista([
        ['Avanzar', 'con <b>Siguiente</b> o con la flecha derecha del teclado.'],
        ['Retroceder', 'con <b>Atrás</b> o con la flecha izquierda.'],
        ['Salir', 'cuando quieras, con <b>Esc</b>.']
      ])
  })

  pasos.push({
    selector: '[data-tour="buscador"]',
    pos: 'bottom',
    titulo: 'Buscador',
    texto:
      'Encuentra al instante una <b>patente</b>, una <b>orden de trabajo</b> o una <b>cotización</b>. Se abre una ventana con el detalle, sin tener que entrar al módulo.' +
      nota('Es la forma más rápida de consultar algo puntual.'),
    antes: () => irA(null)
  })

  pasos.push({
    selector: '[data-tour="modulos"]',
    pos: 'top',
    titulo: 'Módulos',
    texto:
      `Cada tarjeta lleva a una parte del sistema: <b>${modulos.join(', ')}</b>.` +
      '<br><br>Haz clic en una tarjeta para entrar. Más adelante te explicamos qué hace cada una.'
  })

  pasos.push({
    selector: '[data-tour="acciones"]',
    pos: 'bottom',
    titulo: 'Accesos de la cabecera',
    texto:
      'Estos botones están siempre arriba a la derecha:' +
      lista([
        ...(tieneMiTaller ? [['Mi taller', 'la configuración de tu taller.']] : []),
        ['Tutorial (?)', 'repite este recorrido cuando quieras.'],
        ['Modo claro / oscuro', 'cambia la apariencia del sistema.'],
        ['Cerrar sesión', 'sales del sistema y vuelves a la página pública.']
      ])
  })

  if (modulos.includes('Clientes') && modulos.includes('Vehículos') && modulos.includes('Órdenes de trabajo')) {
    pasos.push({
      titulo: 'Un recorrido habitual',
      texto:
        'Así se suele trabajar en el taller:' +
        lista([
          ['1. Clientes', 'registra a la persona.'],
          ['2. Vehículos', 'agrega su vehículo.'],
          ['3. Órdenes de trabajo', 'abre la orden y actualiza su estado mientras avanza la reparación.']
        ]) +
        (modulos.includes('Cotizaciones')
          ? nota('Si necesitas presupuestar antes de reparar, usa <b>Cotizaciones</b>.')
          : '')
    })
  }

  /* ---------- 2. Dentro de los módulos ---------- */
  if (modulos.length) {
    pasos.push({
      selector: '[data-tour="menu-lateral"]',
      pos: 'right',
      titulo: 'Menú lateral',
      texto:
        'Al entrar a un módulo aparece este menú.' +
        lista([
          ['Opciones', 'pulsa el nombre de un módulo para desplegar sus opciones; los que tienen una sola opción te llevan directo.'],
          ['Cambiar de módulo', 'elige una opción de otro módulo y saltas sin volver al inicio.'],
          ['Contraer', 'el botón de arriba reduce el menú a íconos para ganar espacio.']
        ]),
      antes: async () => {
        irA(modulos[0])
        await abrirMenuMovil()
      }
    })

    modulos.forEach((nombre) => {
      const d = DETALLE_MODULOS[nombre] || { texto: '', opciones: [] }
      pasos.push({
        selector: `[data-tour="modulo-${nombre}"]`,
        pos: 'right',
        titulo: ETIQUETA[nombre] || nombre,
        texto: d.texto + lista(d.opciones),
        antes: async () => {
          irA(nombre)
          await abrirMenuMovil()
        }
      })
    })

    pasos.push({
      selector: '[data-tour="volver-inicio"]',
      pos: 'right',
      titulo: 'Volver al inicio',
      texto: 'Este botón te devuelve al menú de inicio con todas las tarjetas de módulos.',
      antes: abrirMenuMovil
    })

    pasos.push({
      selector: '[data-tour="contenido"]',
      pos: 'top',
      titulo: 'Zona de trabajo',
      texto:
        'En el centro está el contenido de la opción que elegiste: tablas, formularios y botones para registrar, buscar y editar información. Cambia cada vez que eliges otra opción del menú lateral.',
      antes: cerrarMenuMovil
    })

    if (puedeUsarChatbot) {
      pasos.push({
        selector: '[data-tour="asistente-ia"]',
        pos: 'bottom',
        titulo: 'AutoAdmin IA',
        texto:
          'Tu asistente. Pregúntale en lenguaje natural, por ejemplo: <i>«¿qué órdenes requieren atención hoy?»</i> o <i>«¿qué repuestos están en stock crítico?»</i>.' +
          nota('Está disponible también desde el menú de inicio.')
      })
    }

    pasos.push({
      selector: '[data-tour="tema"]',
      pos: 'bottom',
      titulo: 'Modo claro u oscuro',
      texto: 'Cambia la apariencia del sistema según lo que te resulte más cómodo. Tu elección se recuerda.'
    })

    pasos.push({
      selector: '[data-tour="tutorial"]',
      pos: 'bottom',
      titulo: 'Volver a ver el tutorial',
      texto: 'Este botón repite el recorrido cuando lo necesites.'
    })
  }

  /* ---------- 3. Cierre ---------- */
  pasos.push({
    titulo: '¡Listo!',
    texto: 'Ya conoces lo básico de AutoAdmin. Si te pierdes, el botón <b>?</b> te lleva de nuevo al tutorial.',
    antes: async () => {
      await cerrarMenuMovil()
      irA(origen)
    }
  })

  return pasos
}
