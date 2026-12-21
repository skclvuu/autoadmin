SELECT ot.id_ot, ve.patente, r.codigo, r.nombre, m.tipo, m.cantidad,
       m.anterior, m.nuevo, r.stock_minimo, r.stock_actual
FROM movimiento_inventario m
JOIN repuesto r ON r.id_repuesto = m.id_repuesto
LEFT JOIN orden_trabajo ot ON ot.id_ot = m.id_ot
LEFT JOIN vehiculo ve ON ve.id_vehiculo = ot.id_vehiculo
WHERE m.id_taller = 1
ORDER BY m.fecha;

SELECT c.id_cotizacion, ve.patente, c.total, c.estado, c.id_ot
FROM cotizacion c LEFT JOIN vehiculo ve ON ve.id_vehiculo = c.id_vehiculo
WHERE c.id_taller = 1 ORDER BY c.id_cotizacion;