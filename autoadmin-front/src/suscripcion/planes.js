// Datos públicos de los planes (para el registro). Deben coincidir con la tabla "planes".
export const CLAVE_PLAN = 'planElegidoAutoAdmin' // la landing guarda aquí { plan, facturacion }

export const PLANES_REGISTRO = [
  { codigo: 'esencial', nombre: 'Esencial', mensual: 24990, anual: 284990, resumen: 'Hasta 3 usuarios · 100 OT al mes' },
  {
    codigo: 'profesional', nombre: 'Profesional', mensual: 39990, anual: 455990, recomendado: true,
    resumen: 'Hasta 10 usuarios · OT ilimitadas · IA y reportes'
  }
]
