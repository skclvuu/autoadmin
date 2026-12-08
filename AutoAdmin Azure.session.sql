-- OPCIONAL: índices para que los reportes sigan rápidos cuando haya muchos datos.
-- Ejecutar en autoadmin_db. Son seguros: solo aceleran consultas, no cambian datos.
CREATE INDEX IF NOT EXISTS idx_ot_taller_fecha_ingreso ON orden_trabajo (id_taller, fecha_ingreso);
CREATE INDEX IF NOT EXISTS idx_ot_taller_estado_cierre ON orden_trabajo (id_taller, estado, fecha_cierre);
CREATE INDEX IF NOT EXISTS idx_mov_inventario_fecha ON movimiento_inventario (fecha);
CREATE INDEX IF NOT EXISTS idx_cotizacion_taller_fecha ON cotizacion (id_taller, fecha_emision);
