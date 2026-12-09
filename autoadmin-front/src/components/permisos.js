// Permisos por rol, en un solo lugar.
// Úsalo en el menú (MenuInicio) y también en App.jsx para bloquear el acceso al módulo,
// no solo esconder la tarjeta: si no, alguien puede entrar igual cambiando la ruta o el estado.

const sinTildes = (texto) =>
  String(texto || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase()

// Módulos que ve Recepción
export const MODULOS_RECEPCION = [
  'Clientes',
  'Vehículos',
  'Órdenes de trabajo',
  'Cotizaciones',
  'Inventario'
]

// El usuario puede traer el rol en "rol" (login) o en "acceso" (módulo de personal)
export function rolDeUsuario(user) {
  return user?.rol ?? user?.acceso ?? ''
}

export function esRecepcion(user) {
  return sinTildes(rolDeUsuario(user)) === 'recepcion'
}

// true = el módulo se puede mostrar / abrir para este usuario.
// Para los demás roles no cambia nada (siguen mandando las reglas que ya tengas).
export function puedeVerModuloPorRol(user, nombreModulo) {
  if (!esRecepcion(user)) return true
  const buscado = sinTildes(nombreModulo)
  return MODULOS_RECEPCION.some((m) => sinTildes(m) === buscado)
}

// El asistente con IA (botón flotante "AutoAdmin IA") lo pueden usar todos los roles, incluida Recepción.
// Úsalo en App.jsx / el componente del chat para decidir si se muestra.
export function puedeUsarChat(user) {
  return Boolean(user)
}
