import { useCallback, useEffect, useState } from 'react'
import { instalarInterceptor } from './interceptor'

// GET /api/suscripcion (authFetch ya agrega el token). Lanza error si no responde JSON.
export async function cargarSuscripcion() {
  const res = await fetch('/api/suscripcion')
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

// Estado de la suscripción del taller para toda la app.
// Si el backend aún no responde, NO se bloquea nada (acceso y funciones quedan habilitados).
export function useSuscripcion(user) {
  const [datos, setDatos] = useState(null)
  const [cargada, setCargada] = useState(false)
  const [aviso, setAviso] = useState(null) // rechazo del servidor por límite o función exclusiva

  const recargar = useCallback(async () => {
    try {
      setDatos(await cargarSuscripcion())
    } catch {
      setDatos(null)
    } finally {
      setCargada(true)
    }
  }, [])

  useEffect(() => {
    if (!user) {
      setDatos(null)
      setCargada(false)
      return undefined
    }
    instalarInterceptor()
    recargar()
    const alLimite = (e) => setAviso(e.detail)
    window.addEventListener('autoadmin-suscripcion:limite', alLimite)
    const alVolver = () => {
      if (document.visibilityState === 'visible') recargar()
    }
    window.addEventListener('autoadmin-suscripcion:cambio', recargar)
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      window.removeEventListener('autoadmin-suscripcion:cambio', recargar)
      window.removeEventListener('autoadmin-suscripcion:limite', alLimite)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [user, recargar])

  const s = datos?.suscripcion
  return {
    datos,
    cargada,
    recargar,
    aviso,
    cerrarAviso: () => setAviso(null),
    acceso: datos ? datos.acceso : true,
    esPrueba: s?.estado === 'prueba',
    dias: s ? s.dias_restantes : null,
    tieneFuncion: (funcion) => !s || (s.funcionalidades || []).includes(funcion)
  }
}
