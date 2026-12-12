/* ============================================================
   AutoAdmin · Motor del tutorial guiado (módulo ES, sin dependencias)
   Uso:  import { iniciarTutorial, cerrarTutorial } from './tutorial'
   Los pasos se definen en tutorialPasos.js
   ============================================================ */

const CONFIG = {
  colorPrincipal: '#2563eb',
  margenResalte: 6
}

let overlay = null
let spot = null
let tip = null
let pasos = []
let indice = 0
let activo = false
let elActual = null
let opciones = {}
let token = 0 // evita que un paso lento pise a uno más nuevo si se pulsa rápido
let moviendo = false // true mientras se cambia de paso: se ignoran scroll/resize
let temporizadorQuieto = null

const esperar = (ms) => new Promise((r) => setTimeout(r, ms))
const esMovil = () => window.innerWidth < 700

function visible(el) {
  if (!el) return false
  const r = el.getBoundingClientRect()
  const cs = getComputedStyle(el)
  return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'
}

// Devuelve el primer elemento VISIBLE que cumpla el selector (admite lista con comas)
function primerVisible(selector) {
  if (!selector) return null
  let lista
  try {
    lista = document.querySelectorAll(selector)
  } catch {
    return null
  }
  for (const el of lista) if (visible(el)) return el
  return null
}

async function buscar(selector, maxMs) {
  if (!selector) return null
  const limite = Date.now() + maxMs
  do {
    const el = primerVisible(selector)
    if (el) return el
    await esperar(100)
  } while (Date.now() < limite)
  return null
}

function inyectarEstilos() {
  if (document.getElementById('aa-tour-css')) return
  const c = CONFIG.colorPrincipal
  const suave = 'cubic-bezier(.22,1,.36,1)' // arranca rápido y frena despacio
  const s = document.createElement('style')
  s.id = 'aa-tour-css'
  s.textContent = `
    .aa-tour-overlay{position:fixed;inset:0;z-index:99995}

    /* Recuadro que resalta: se desliza y cambia de tamaño con suavidad */
    .aa-tour-spot{
      position:fixed;z-index:99996;border-radius:8px;
      box-shadow:0 0 0 9999px rgba(10,15,30,.68);
      outline:2px solid ${c};outline-offset:0;pointer-events:none;
      transition:
        left .55s ${suave},
        top .55s ${suave},
        width .55s ${suave},
        height .55s ${suave},
        outline-color .3s ease;
      animation:aa-tour-aparece .35s ease both
    }
    .aa-tour-spot.sin-elemento{outline-color:transparent}
    /* Mientras se hace scroll o se redimensiona, sigue al elemento sin retraso */
    .aa-tour-spot.quieto{transition:none}

    /* Tarjeta con la explicación: se desliza hacia el nuevo lugar y aparece con fundido */
    .aa-tour-tip{
      position:fixed;z-index:99997;width:360px;max-width:calc(100vw - 24px);
      max-height:calc(100vh - 24px);overflow-y:auto;
      background:#fff;color:#1b1f24;border-radius:12px;padding:16px 18px 14px;
      box-shadow:0 10px 30px rgba(0,0,0,.35);
      font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
      opacity:1;transform:translateY(0);
      transition:
        left .55s ${suave},
        top .55s ${suave},
        opacity .25s ease,
        transform .3s ${suave}
    }
    .aa-tour-tip.oculto{opacity:0;transform:translateY(8px);pointer-events:none}
    .aa-tour-tip.quieto{transition:opacity .25s ease,transform .3s ${suave}}

    .aa-tour-tip h3{margin:0 0 6px;font-size:16px;font-weight:700;color:#1b1f24}
    .aa-tour-texto{margin:0 0 14px;color:#374151}
    .aa-tour-texto b{color:#111827}
    .aa-tour-texto ul{margin:10px 0 0;padding:0;list-style:none}
    .aa-tour-texto li{position:relative;margin:0 0 7px;padding-left:14px;font-size:13.5px;line-height:1.45}
    .aa-tour-texto li:last-child{margin-bottom:0}
    .aa-tour-texto li::before{content:'';position:absolute;left:2px;top:.6em;width:5px;height:5px;border-radius:50%;background:${c}}
    .aa-tour-nota{margin-top:10px;padding:8px 10px;border-radius:8px;background:#eff6ff;color:#1e3a8a;font-size:13px;line-height:1.45}

    .aa-tour-pie{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .aa-tour-cont{font-size:12px;color:#6b7280}
    .aa-tour-acciones{display:flex;gap:6px}
    .aa-tour-acciones button{font:600 13px/1 inherit;border-radius:8px;padding:8px 12px;cursor:pointer;border:1px solid #d0d7de;background:#fff;color:#1b1f24;transition:background-color .15s ease,border-color .15s ease}
    .aa-tour-acciones button:hover:not(:disabled){background:#f3f4f6}
    .aa-tour-acciones button.primario{background:${c};border-color:${c};color:#fff}
    .aa-tour-acciones button.primario:hover:not(:disabled){background:#1d4ed8;border-color:#1d4ed8}
    .aa-tour-acciones button:disabled{opacity:.4;cursor:default}
    .aa-tour-salir{background:none;border:0;color:#6b7280;font-size:12px;cursor:pointer;text-decoration:underline;padding:0}
    .aa-tour-punto{display:flex;gap:3px;margin-bottom:10px}
    .aa-tour-punto i{height:4px;flex:1;border-radius:2px;background:#e5e7eb}
    .aa-tour-punto i.on{background:${c}}

    @keyframes aa-tour-aparece{from{opacity:0}to{opacity:1}}

    @media (max-width:700px){
      .aa-tour-tip{left:12px!important;right:12px;bottom:12px;top:auto!important;width:auto;max-width:none;max-height:60vh}
    }
    @media (prefers-reduced-motion:reduce){
      .aa-tour-spot,.aa-tour-tip{transition:none;animation:none}
    }
  `
  document.head.appendChild(s)
}

function crearUI() {
  overlay = document.createElement('div')
  overlay.className = 'aa-tour-overlay'
  spot = document.createElement('div')
  spot.className = 'aa-tour-spot sin-elemento'
  tip = document.createElement('div')
  tip.className = 'aa-tour-tip oculto'
  tip.setAttribute('role', 'dialog')
  tip.setAttribute('aria-live', 'polite')
  tip.addEventListener('click', onClickTip)
  document.body.append(overlay, spot, tip)
}

function destruir() {
  clearTimeout(temporizadorQuieto)
  ;[overlay, spot, tip].forEach((n) => n && n.remove())
  overlay = spot = tip = null
  elActual = null
}

function resaltar(el) {
  const m = CONFIG.margenResalte
  spot.classList.toggle('sin-elemento', !el)
  if (!el) {
    // Sin elemento: el recuadro se encoge hacia el centro y todo queda atenuado
    spot.style.left = '50%'
    spot.style.top = '50%'
    spot.style.width = '0px'
    spot.style.height = '0px'
    return
  }
  const r = el.getBoundingClientRect()
  spot.style.left = r.left - m + 'px'
  spot.style.top = r.top - m + 'px'
  spot.style.width = r.width + m * 2 + 'px'
  spot.style.height = r.height + m * 2 + 'px'
}

function posicionarTip(el, pref) {
  if (esMovil()) {
    tip.style.left = ''
    tip.style.top = ''
    return
  }
  const gap = 14
  const vw = window.innerWidth
  const vh = window.innerHeight
  const tw = tip.offsetWidth
  const th = tip.offsetHeight

  if (!el) {
    tip.style.left = (vw - tw) / 2 + 'px'
    tip.style.top = (vh - th) / 2 + 'px'
    return
  }
  const r = el.getBoundingClientRect()
  const opcionesPos = {
    bottom: () => ({ x: r.left + r.width / 2 - tw / 2, y: r.bottom + gap, ok: r.bottom + gap + th <= vh }),
    top: () => ({ x: r.left + r.width / 2 - tw / 2, y: r.top - gap - th, ok: r.top - gap - th >= 0 }),
    right: () => ({ x: r.right + gap, y: r.top + r.height / 2 - th / 2, ok: r.right + gap + tw <= vw }),
    left: () => ({ x: r.left - gap - tw, y: r.top + r.height / 2 - th / 2, ok: r.left - gap - tw >= 0 })
  }
  let elegido = null
  for (const k of [pref || 'bottom', 'bottom', 'top', 'right', 'left']) {
    const o = opcionesPos[k]()
    if (o.ok) {
      elegido = o
      break
    }
  }
  if (!elegido) elegido = { x: (vw - tw) / 2, y: vh - th - 16 } // elemento muy grande: abajo al centro
  tip.style.left = Math.max(12, Math.min(elegido.x, vw - tw - 12)) + 'px'
  tip.style.top = Math.max(12, Math.min(elegido.y, vh - th - 12)) + 'px'
}

function enVista(el) {
  const r = el.getBoundingClientRect()
  return r.top >= 0 && r.left >= 0 && r.bottom <= window.innerHeight && r.right <= window.innerWidth
}

async function mostrarPaso(i) {
  const miToken = ++token
  indice = i
  moviendo = true
  const paso = pasos[i]

  // 1) La tarjeta actual se desvanece antes de cambiar de paso
  const estabaVisible = !tip.classList.contains('oculto')
  tip.classList.add('oculto')
  if (estabaVisible) await esperar(160)
  if (!activo || miToken !== token) return

  // 2) Si el paso cambia de pantalla, se hace aquí
  if (typeof paso.antes === 'function') {
    try {
      await paso.antes()
    } catch (e) {
      console.warn('Tutorial: error en "antes"', e)
    }
    await esperar(150) // deja que React termine de pintar la nueva pantalla
  }
  if (!activo || miToken !== token) return

  const el = await buscar(paso.selector, paso.antes ? 1500 : 300)
  if (!activo || miToken !== token) return

  // 3) Solo se hace scroll si hace falta (en escritorio, si ya se ve, no se mueve nada)
  elActual = el
  if (el && (esMovil() || !enVista(el))) {
    el.scrollIntoView({ block: esMovil() ? 'start' : 'center', behavior: 'smooth' })
    await esperar(400)
    if (!activo || miToken !== token) return
  }

  // 4) El recuadro y la tarjeta se deslizan al nuevo lugar y la tarjeta reaparece
  const ultimo = i === pasos.length - 1
  tip.innerHTML = `
    <div class="aa-tour-punto" aria-hidden="true">
      ${pasos.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}
    </div>
    <h3>${paso.titulo}</h3>
    <div class="aa-tour-texto">${paso.texto}</div>
    <div class="aa-tour-pie">
      <div>
        <span class="aa-tour-cont">${i + 1} de ${pasos.length}</span>
        ${ultimo ? '' : '<br><button type="button" class="aa-tour-salir" data-acc="salir">Salir</button>'}
      </div>
      <div class="aa-tour-acciones">
        <button type="button" data-acc="atras" ${i === 0 ? 'disabled' : ''}>Atrás</button>
        <button type="button" class="primario" data-acc="${ultimo ? 'fin' : 'sig'}">${ultimo ? 'Finalizar' : 'Siguiente'}</button>
      </div>
    </div>`
  tip.scrollTop = 0

  resaltar(el)
  posicionarTip(el, paso.pos)
  moviendo = false

  requestAnimationFrame(() => {
    if (activo && tip && miToken === token) tip.classList.remove('oculto')
  })

  const btn = tip.querySelector('.primario')
  if (btn) btn.focus({ preventScroll: true })
}

function reposicionar() {
  if (!activo || !tip || moviendo) return

  // Durante scroll/resize el recuadro debe seguir al elemento sin animación
  spot.classList.add('quieto')
  tip.classList.add('quieto')
  clearTimeout(temporizadorQuieto)
  temporizadorQuieto = setTimeout(() => {
    if (spot) spot.classList.remove('quieto')
    if (tip) tip.classList.remove('quieto')
  }, 150)

  resaltar(elActual)
  posicionarTip(elActual, pasos[indice]?.pos)
}

function onClickTip(e) {
  const boton = e.target.closest ? e.target.closest('[data-acc]') : null
  const acc = boton && boton.getAttribute('data-acc')
  if (!acc) return
  if (acc === 'sig') mostrarPaso(Math.min(indice + 1, pasos.length - 1))
  else if (acc === 'atras') mostrarPaso(Math.max(indice - 1, 0))
  else terminar(true)
}

function onTecla(e) {
  if (!activo) return
  if (e.key === 'Escape') terminar(true)
  else if (e.key === 'ArrowRight') mostrarPaso(Math.min(indice + 1, pasos.length - 1))
  else if (e.key === 'ArrowLeft') mostrarPaso(Math.max(indice - 1, 0))
}

function terminar(llamarCallback) {
  if (!activo) return
  activo = false
  moviendo = false
  token++
  window.removeEventListener('resize', reposicionar)
  window.removeEventListener('scroll', reposicionar, true)
  document.removeEventListener('keydown', onTecla)
  destruir()
  const cb = opciones.alTerminar
  opciones = {}
  if (llamarCallback && typeof cb === 'function') cb()
}

/** Inicia el recorrido. `opts.alTerminar` se ejecuta al finalizar o salir. */
export function iniciarTutorial(listaPasos, opts = {}) {
  if (!Array.isArray(listaPasos) || listaPasos.length === 0) return
  if (activo) terminar(false)
  pasos = listaPasos
  opciones = opts
  activo = true
  inyectarEstilos()
  crearUI()
  window.addEventListener('resize', reposicionar)
  window.addEventListener('scroll', reposicionar, true)
  document.addEventListener('keydown', onTecla)
  mostrarPaso(0)
}

/** Cierra el recorrido sin ejecutar `alTerminar` (p. ej. al cerrar sesión). */
export function cerrarTutorial() {
  terminar(false)
}
