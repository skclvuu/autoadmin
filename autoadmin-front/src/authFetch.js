// src/authFetch.js
// Añade el token JWT a todas las llamadas fetch('/api/...') y cierra la sesión
// automáticamente si el servidor responde 401 (token vencido o inválido).
// Se importa una sola vez, al inicio de App.jsx.

const fetchOriginal = window.fetch.bind(window)

// Rutas que NO llevan token ni cierran sesión si fallan
const RUTAS_PUBLICAS = ['/api/auth/login', '/api/seguimiento', '/api/health']

let cerrandoSesion = false

function cerrarSesion() {
  if (cerrandoSesion) return
  cerrandoSesion = true
  localStorage.removeItem('token')
  localStorage.removeItem('user')
  localStorage.removeItem('vistaAutoAdmin')
  sessionStorage.removeItem('alertaStockVista')
  window.location.reload() // vuelve a la página pública
}

function obtenerRuta(entrada) {
  try {
    const url = typeof entrada === 'string' ? entrada : entrada?.url || String(entrada)
    const u = new URL(url, window.location.origin)
    return u.origin === window.location.origin ? u.pathname : ''
  } catch {
    return ''
  }
}

window.fetch = async (entrada, opciones = {}) => {
  const ruta = obtenerRuta(entrada)
  const esApi = ruta.startsWith('/api/')
  const esPublica = RUTAS_PUBLICAS.some((p) => ruta === p || ruta.startsWith(p + '/'))
  const token = localStorage.getItem('token')

  if (esApi && !esPublica && token) {
    const headers = new Headers(
      opciones.headers || (entrada instanceof Request ? entrada.headers : undefined)
    )
    if (!headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`)
    }
    opciones = { ...opciones, headers }
  }

  const respuesta = await fetchOriginal(entrada, opciones)

  if (respuesta.status === 401 && esApi && !esPublica && token) {
    cerrarSesion()
  }

  return respuesta
}
