// Escucha las respuestas de la API para avisar, desde cualquier pantalla, cuando el servidor
// rechaza algo por el plan (límite de usuarios u OT, función exclusiva) o por suscripción vencida.
// Así no hay que modificar cada pantalla (órdenes, personal, reportes, chatbot...).
let instalado = false

export function instalarInterceptor() {
  if (instalado || typeof window === 'undefined') return
  instalado = true
  const original = window.fetch.bind(window) // ya incluye el token (authFetch)

  window.fetch = async (...args) => {
    const respuesta = await original(...args)
    if (respuesta.status === 402 || respuesta.status === 403) {
      respuesta
        .clone()
        .json()
        .then((d) => {
          if (d?.codigo === 'SUSCRIPCION_INACTIVA') {
            window.dispatchEvent(new Event('autoadmin-suscripcion:cambio')) // recarga y muestra la pantalla de planes
          } else if (['LIMITE_USUARIOS', 'LIMITE_OT_MES', 'FUNCION_EXCLUSIVA'].includes(d?.codigo)) {
            window.dispatchEvent(new CustomEvent('autoadmin-suscripcion:limite', { detail: d }))
          }
        })
        .catch(() => {})
    }
    return respuesta
  }
}
