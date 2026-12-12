SELECT x.t, x.c FROM (VALUES
 ('cotizacion','fecha_cotizacion'), ('cotizacion','servicio'),
 ('cotizacion_item','id_item'), ('orden_trabajo','fecha_servicio'),
 ('vehiculo','fecha_registro'), ('cliente','fecha_registro')
) x(t,c)
WHERE NOT EXISTS (SELECT 1 FROM information_schema.columns i
  WHERE i.table_name = x.t AND i.column_name = x.c);