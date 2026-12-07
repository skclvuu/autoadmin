// RUT chileno: se muestra y guarda como 12.345.678-5
// (cuerpo de 7 u 8 dígitos + dígito verificador por módulo 11). Debe coincidir con server.js.

// Deja solo dígitos y la K (solo válida como dígito verificador, al final)
export const limpiarRut = (valor) => {
  const limpio = String(valor ?? '').toUpperCase().replace(/[^0-9K]/g, '').slice(0, 9)
  return limpio.slice(0, -1).replace(/K/g, '') + limpio.slice(-1)
}

const conPuntos = (cuerpo) => cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, '.')

// Para escribir: va poniendo puntos y guion solos mientras se tipea
export const formatearRut = (valor) => {
  const limpio = limpiarRut(valor)
  if (limpio.length <= 1) return limpio
  return `${conPuntos(limpio.slice(0, -1))}-${limpio.slice(-1)}`
}

const calcularDv = (cuerpo) => {
  let suma = 0
  let factor = 2
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * factor
    factor = factor === 7 ? 2 : factor + 1
  }
  const resto = 11 - (suma % 11)
  if (resto === 11) return '0'
  if (resto === 10) return 'K'
  return String(resto)
}

export const rutValido = (valor) => {
  const limpio = limpiarRut(valor)
  if (limpio.length < 8 || limpio.length > 9) return false
  const cuerpo = limpio.slice(0, -1)
  return /^\d+$/.test(cuerpo) && calcularDv(cuerpo) === limpio.slice(-1)
}

// Para mostrar datos ya guardados: da formato solo si el RUT es válido (si no, se deja tal cual)
export const mostrarRut = (valor) => (rutValido(valor) ? formatearRut(valor) : String(valor ?? ''))

// ¿El texto de búsqueda parece un RUT (números, puntos, guion, K)? Evita que "karen" busque por RUT
export const pareceBusquedaRut = (texto) => /\d/.test(texto) && /^[0-9.\-kK\s]+$/.test(texto)

export const MENSAJE_RUT = 'RUT inválido. Revisa el número y el dígito verificador (ej: 12.345.678-5)'
