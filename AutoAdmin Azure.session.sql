-- =====================================================================
-- AutoAdmin: limpiar datos de UN taller y cargar 10 registros por módulo (4 mecánicos)
-- 1) Cambia el id_taller en la línea marcada.  2) Haz backup antes (pg_dump).
-- Conserva: taller, taller_config, usuario, rol, planes, suscripciones, pagos,
--           modalidades_pago, password_resets.
-- Otros talleres NO se tocan (se usa DELETE filtrado, no TRUNCATE).
-- =====================================================================
BEGIN;

CREATE TEMP TABLE _p AS SELECT 1::int AS id_taller;   -- <<< CAMBIA ESTE NÚMERO por el id de tu taller

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM taller WHERE id_taller = (SELECT id_taller FROM _p)) THEN
    RAISE EXCEPTION 'El taller indicado no existe';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM usuario WHERE id_taller = (SELECT id_taller FROM _p)) THEN
    RAISE EXCEPTION 'El taller no tiene usuarios (se usan para creado_por / movimientos)';
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- PARTE 1: BORRADO (en orden de dependencias)
-- ---------------------------------------------------------------------
DELETE FROM movimiento_inventario WHERE id_taller = (SELECT id_taller FROM _p);
DELETE FROM alerta_stock          WHERE id_taller = (SELECT id_taller FROM _p);
DELETE FROM ot_repuesto           WHERE id_taller = (SELECT id_taller FROM _p);
DELETE FROM ot_mecanico  WHERE id_ot IN (SELECT id_ot FROM orden_trabajo WHERE id_taller = (SELECT id_taller FROM _p));
DELETE FROM ot_servicio  WHERE id_ot IN (SELECT id_ot FROM orden_trabajo WHERE id_taller = (SELECT id_taller FROM _p));
DELETE FROM detalle_presupuesto WHERE id_presupuesto IN (
  SELECT id_presupuesto FROM presupuesto WHERE id_ot IN (SELECT id_ot FROM orden_trabajo WHERE id_taller = (SELECT id_taller FROM _p)));
DELETE FROM presupuesto  WHERE id_ot IN (SELECT id_ot FROM orden_trabajo WHERE id_taller = (SELECT id_taller FROM _p));
DELETE FROM cotizacion            WHERE id_taller = (SELECT id_taller FROM _p);
DELETE FROM orden_trabajo         WHERE id_taller = (SELECT id_taller FROM _p);
DELETE FROM historial_mecanico    WHERE id_taller = (SELECT id_taller FROM _p)
   OR id_mecanico IN (SELECT id_mecanico FROM mecanico WHERE id_taller = (SELECT id_taller FROM _p));
DELETE FROM mecanico              WHERE id_taller = (SELECT id_taller FROM _p);
DELETE FROM repuesto              WHERE id_taller = (SELECT id_taller FROM _p);
DELETE FROM vehiculo              WHERE id_taller = (SELECT id_taller FROM _p);
DELETE FROM cliente               WHERE id_taller = (SELECT id_taller FROM _p);
DELETE FROM cache_analisis_vehiculo WHERE id_taller = (SELECT id_taller FROM _p)::text;

-- ---------------------------------------------------------------------
-- PARTE 2: DATOS NUEVOS
-- ---------------------------------------------------------------------

-- Clientes
INSERT INTO cliente (tipo_cliente, nombre_razon_social, rut, telefono, email, direccion, id_taller) VALUES
('Persona','Juan Pérez Soto','15.234.567-4','9 8123 4501','juan.perez@correo.cl','Calle Portales 1450',(SELECT id_taller FROM _p)),
('Persona','María González Rojas','16.789.012-1','9 8123 4502','maria.gonzalez@correo.cl','Av. Libertad 320',(SELECT id_taller FROM _p)),
('Persona','Carlos Muñoz Díaz','12.456.789-0','9 8123 4503','carlos.munoz@correo.cl','Pasaje Los Aromos 78',(SELECT id_taller FROM _p)),
('Persona','Constanza Fuentes Vega','18.345.671-7','9 8123 4504','constanza.fuentes@correo.cl','Av. Manso de Velasco 910',(SELECT id_taller FROM _p)),
('Empresa','Transportes Los Andes SpA','76.123.456-0','9 2345 6701','contacto@translosandes.cl','Ruta 5 Sur km 142',(SELECT id_taller FROM _p)),
('Persona','Felipe Araya Contreras','17.654.321-3','9 8123 4506','felipe.araya@correo.cl','Calle Prat 215',(SELECT id_taller FROM _p)),
('Persona','Francisca Silva Morales','19.012.345-6','9 8123 4507','francisca.silva@correo.cl','Villa Las Rosas 44',(SELECT id_taller FROM _p)),
('Empresa','Comercial Rapel Ltda.','76.987.654-5','9 2345 6708','ventas@comercialrapel.cl','Av. Brasil 1280',(SELECT id_taller FROM _p)),
('Persona','Diego Herrera Castro','14.876.543-K','9 8123 4509','diego.herrera@correo.cl','Calle Esmeralda 502',(SELECT id_taller FROM _p)),
('Persona','Camila Vargas Núñez','20.123.456-5','9 8123 4510','camila.vargas@correo.cl','Los Copihues 36',(SELECT id_taller FROM _p));

-- Vehículos (se enlazan al cliente por RUT)
INSERT INTO vehiculo (id_cliente, patente, marca, modelo, anio, id_taller)
SELECT c.id_cliente, v.patente, v.marca, v.modelo, v.anio, (SELECT id_taller FROM _p)
FROM (VALUES
('15.234.567-4','BK-LP-23','Chevrolet','Sail',2019),
('16.789.012-1','HT-RV-58','Toyota','Yaris',2020),
('12.456.789-0','JD-XS-41','Hyundai','Accent',2018),
('18.345.671-7','KP-ZW-76','Kia','Morning',2021),
('76.123.456-0','LC-GN-92','Ford','Ranger',2017),
('17.654.321-3','PR-TB-15','Nissan','Versa',2022),
('19.012.345-6','RS-VF-64','Suzuki','Swift',2019),
('76.987.654-5','SW-HK-37','Mitsubishi','L200',2016),
('14.876.543-K','TZ-MJ-80','Peugeot','208',2023),
('20.123.456-5','VY-CL-29','Mazda','3',2020)
) AS v(rut,patente,marca,modelo,anio)
JOIN cliente c ON c.rut = v.rut AND c.id_taller = (SELECT id_taller FROM _p);

-- Mecánicos
INSERT INTO mecanico (nombre, rut, cargo, correo, acceso, activo, id_taller) VALUES
('Ricardo Soto Lagos','11.234.567-1','Jefe de taller','mecanico1@taller-demo.cl','Mecánico',true,(SELECT id_taller FROM _p)),
('Pedro Navarro Pino','13.456.780-5','Mecánico','mecanico2@taller-demo.cl','Mecánico',true,(SELECT id_taller FROM _p)),
('Luis Contreras Mena','14.567.891-9','Mecánico','mecanico3@taller-demo.cl','Mecánico',true,(SELECT id_taller FROM _p)),
('Andrés Torres Bravo','15.678.902-K','Electromecánico','mecanico4@taller-demo.cl','Mecánico',false,(SELECT id_taller FROM _p));

-- Inventario (stock final ya considera los movimientos de más abajo)
INSERT INTO repuesto (codigo, nombre, categoria, stock_actual, stock_minimo, ubicacion, id_taller) VALUES
('REP-001','Aceite de motor 10W-40 1L','Lubricantes y fluidos',24,10,'A-01',(SELECT id_taller FROM _p)),
('REP-002','Aceite sintético 5W-30 1L','Lubricantes y fluidos',6,10,'A-02',(SELECT id_taller FROM _p)),
('REP-003','Filtro de aceite','Filtros',18,8,'B-01',(SELECT id_taller FROM _p)),
('REP-004','Filtro de aire','Filtros',4,6,'B-02',(SELECT id_taller FROM _p)),
('REP-005','Pastillas de freno delanteras','Frenos',12,5,'C-01',(SELECT id_taller FROM _p)),
('REP-006','Disco de freno ventilado','Frenos',3,4,'C-02',(SELECT id_taller FROM _p)),
('REP-007','Bujía de iridio','Motor',30,12,'D-01',(SELECT id_taller FROM _p)),
('REP-008','Amortiguador delantero','Suspensión y dirección',8,4,'E-01',(SELECT id_taller FROM _p)),
('REP-009','Batería 12V 60Ah','Eléctrico y baterías',2,3,'F-01',(SELECT id_taller FROM _p)),
('REP-010','Neumático 185/65 R15','Neumáticos',16,8,'G-01',(SELECT id_taller FROM _p));

-- Órdenes de trabajo (una por vehículo; creado_por = primer usuario del taller)
INSERT INTO orden_trabajo (id_vehiculo, creado_por, id_mecanico, fecha_ingreso, fecha_cierre, fecha_entrega, estado, diagnostico, diagnostico_tecnico, plazo_responsabilidad, total_estimado, mano_obra, tipo_servicio, id_taller)
SELECT ve.id_vehiculo, (SELECT MIN(id_usuario) FROM usuario WHERE id_taller = (SELECT id_taller FROM _p)), m.id_mecanico,
  CURRENT_DATE - o.dias, CASE WHEN o.estado='Terminada' THEN CURRENT_DATE - o.dias + 1 END, CASE WHEN o.estado='Terminada' THEN CURRENT_DATE - o.dias + 1 END,
  o.estado, o.diag, o.tecnico, o.plazo, o.mano_obra + o.cant*o.precio, o.mano_obra, o.tipo, (SELECT id_taller FROM _p)
FROM (VALUES
('BK-LP-23','Terminada',14,'rapida','11.234.567-1',15000,'Mantención de 10.000 km: cambio de aceite','Se reemplaza aceite de motor y se revisan niveles','1 mes',4,6500),
('HT-RV-58','Terminada',12,'completa','13.456.780-5',45000,'Desgaste de pastillas de freno delanteras','Pastillas al límite; discos en buen estado','3 meses',1,38000),
('JD-XS-41','Terminada',9,'rapida','15.678.902-K',12000,'Filtro de aire obstruido','Se reemplaza filtro de aire y se limpia carcasa','1 mes',1,9500),
('KP-ZW-76','En proceso',5,'completa','13.456.780-5',60000,'Fuga de aceite en amortiguadores delanteros','Amortiguadores sin respuesta; se solicita reemplazo del par',NULL,2,52000),
('LC-GN-92','En proceso',4,'completa','14.567.891-9',35000,'Falla de encendido en frío','Bujías con desgaste severo',NULL,4,11000),
('PR-TB-15','En proceso',3,'completa','11.234.567-1',25000,'Batería no retiene carga','Prueba de carga fuera de rango',NULL,1,65000),
('RS-VF-64','Pendiente',2,'completa','13.456.780-5',40000,'Vibración al frenar','Posible deformación de discos',NULL,2,48000),
('SW-HK-37','Pendiente',2,'rapida','14.567.891-9',15000,'Mantención con aceite sintético',NULL,NULL,5,9800),
('TZ-MJ-80','Ingresada',1,'rapida','11.234.567-1',10000,'Cambio de neumáticos por desgaste',NULL,NULL,4,42000),
('VY-CL-29','Ingresada',0,'completa','13.456.780-5',20000,'Ruido en el tren delantero',NULL,NULL,1,7500)
) AS o(patente,estado,dias,tipo,rut_mec,mano_obra,diag,tecnico,plazo,cant,precio)
JOIN vehiculo ve ON ve.patente = o.patente AND ve.id_taller = (SELECT id_taller FROM _p)
JOIN mecanico m  ON m.rut = o.rut_mec AND m.id_taller = (SELECT id_taller FROM _p);

-- Mecánicos asignados a cada OT
INSERT INTO ot_mecanico (id_ot, id_mecanico, fecha_asignacion, rol_asignado)
SELECT ot.id_ot, ot.id_mecanico, ot.fecha_ingreso, 'Responsable'
FROM orden_trabajo ot WHERE ot.id_taller = (SELECT id_taller FROM _p);

-- Repuestos usados en cada OT
INSERT INTO ot_repuesto (id_ot, id_repuesto, cantidad, valor_unitario, precio_unitario, id_taller)
SELECT ot.id_ot, r.id_repuesto, x.cant, x.precio, x.precio, (SELECT id_taller FROM _p)
FROM (VALUES
('BK-LP-23','REP-001',4,6500),
('HT-RV-58','REP-005',1,38000),
('JD-XS-41','REP-004',1,9500),
('KP-ZW-76','REP-008',2,52000),
('LC-GN-92','REP-007',4,11000),
('PR-TB-15','REP-009',1,65000),
('RS-VF-64','REP-006',2,48000),
('SW-HK-37','REP-002',5,9800),
('TZ-MJ-80','REP-010',4,42000),
('VY-CL-29','REP-003',1,7500)
) AS x(patente,codigo,cant,precio)
JOIN vehiculo ve ON ve.patente = x.patente AND ve.id_taller = (SELECT id_taller FROM _p)
JOIN orden_trabajo ot ON ot.id_vehiculo = ve.id_vehiculo
JOIN repuesto r ON r.codigo = x.codigo AND r.id_taller = (SELECT id_taller FROM _p);

-- Cotizaciones (algunas ligadas a OT, otras a vehículo temporal)
INSERT INTO cotizacion (id_vehiculo, vehiculo_temporal, fecha_emision, detalle, total, estado, id_taller, id_ot)
SELECT ve.id_vehiculo, x.temporal, CURRENT_DATE - x.dias, x.detalle, x.total, x.estado, (SELECT id_taller FROM _p), ot.id_ot
FROM (VALUES
('BK-LP-23',NULL,14,'Cambio de aceite 4 L + mano de obra',41000,'Aprobada','BK-LP-23'),
('HT-RV-58',NULL,12,'Pastillas de freno delanteras + mano de obra',83000,'Aprobada','HT-RV-58'),
('JD-XS-41',NULL,9,'Filtro de aire + mano de obra',21500,'Aprobada','JD-XS-41'),
('KP-ZW-76',NULL,6,'2 amortiguadores delanteros + mano de obra',164000,'Aprobada','KP-ZW-76'),
('LC-GN-92',NULL,5,'4 bujías de iridio + mano de obra',79000,'Aprobada','LC-GN-92'),
('RS-VF-64',NULL,3,'2 discos de freno ventilados + mano de obra',136000,'Enviada',NULL),
('SW-HK-37',NULL,2,'Aceite sintético 5 L + mano de obra',64000,'Enviada',NULL),
(NULL,'Honda Fit 2015 (cliente nuevo)',4,'Alineación y balanceo completo',35000,'Borrador',NULL),
(NULL,'Subaru XV 2018 (cliente nuevo)',3,'Cambio de correa de distribución',185000,'Rechazada',NULL),
('TZ-MJ-80',NULL,1,'4 neumáticos 185/65 R15 + mano de obra',178000,'Enviada',NULL)
) AS x(patente,temporal,dias,detalle,total,estado,patente_ot)
LEFT JOIN vehiculo ve ON ve.patente = x.patente AND ve.id_taller = (SELECT id_taller FROM _p)
LEFT JOIN orden_trabajo ot ON ot.id_vehiculo = (SELECT id_vehiculo FROM vehiculo WHERE patente = x.patente_ot AND id_taller = (SELECT id_taller FROM _p));

-- Movimientos de inventario (anterior/nuevo calculados desde el stock final)
INSERT INTO movimiento_inventario (id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo, id_taller)
SELECT r.id_repuesto, ot.id_ot, (SELECT MIN(id_usuario) FROM usuario WHERE id_taller = (SELECT id_taller FROM _p)),
  x.tipo, x.cant, NOW() - (row_number() OVER (ORDER BY x.codigo)) * INTERVAL '1 day',
  CASE WHEN x.tipo='Salida' THEN r.stock_actual + x.cant ELSE r.stock_actual - x.cant END, r.stock_actual, x.motivo, (SELECT id_taller FROM _p)
FROM (VALUES
('REP-001','Salida',4,'BK-LP-23','Uso en orden de trabajo'),
('REP-005','Salida',1,'HT-RV-58','Uso en orden de trabajo'),
('REP-004','Salida',1,'JD-XS-41','Uso en orden de trabajo'),
('REP-008','Salida',2,'KP-ZW-76','Uso en orden de trabajo'),
('REP-007','Salida',4,'LC-GN-92','Uso en orden de trabajo'),
('REP-009','Salida',1,'PR-TB-15','Uso en orden de trabajo'),
('REP-006','Entrada',2,NULL,'Compra a proveedor'),
('REP-002','Entrada',4,NULL,'Compra a proveedor'),
('REP-010','Entrada',8,NULL,'Compra a proveedor'),
('REP-003','Entrada',10,NULL,'Compra a proveedor')
) AS x(codigo,tipo,cant,patente,motivo)
JOIN repuesto r ON r.codigo = x.codigo AND r.id_taller = (SELECT id_taller FROM _p)
LEFT JOIN vehiculo ve ON ve.patente = x.patente AND ve.id_taller = (SELECT id_taller FROM _p)
LEFT JOIN orden_trabajo ot ON ot.id_vehiculo = ve.id_vehiculo;

-- Alertas de stock
INSERT INTO alerta_stock (id_repuesto, fecha, estado, id_taller)
SELECT r.id_repuesto, NOW() - x.dias * INTERVAL '1 day', x.estado, (SELECT id_taller FROM _p)
FROM (VALUES
('REP-002','Activa',1),
('REP-004','Activa',2),
('REP-006','Activa',3),
('REP-009','Activa',1),
('REP-001','Resuelta',20),
('REP-003','Resuelta',18),
('REP-005','Resuelta',15),
('REP-007','Resuelta',12),
('REP-008','Resuelta',10),
('REP-010','Resuelta',8)
) AS x(codigo,estado,dias)
JOIN repuesto r ON r.codigo = x.codigo AND r.id_taller = (SELECT id_taller FROM _p);

-- Historial de mecánicos (uno por mecánico)
INSERT INTO historial_mecanico (id_mecanico, evento, detalle, fecha_evento, id_taller)
SELECT m.id_mecanico, x.evento, x.detalle, NOW() - x.dias * INTERVAL '1 day', (SELECT id_taller FROM _p)
FROM (VALUES
('11.234.567-1','Contratación','Ingresa como jefe de taller',400),
('13.456.780-5','Contratación','Ingresa como mecánico',300),
('14.567.891-9','Capacitación','Curso de frenos ABS',120),
('15.678.902-K','Cambio de estado','Pasa a inactivo',20)
) AS x(rut,evento,detalle,dias)
JOIN mecanico m ON m.rut = x.rut AND m.id_taller = (SELECT id_taller FROM _p);

-- Verificación rápida (10 en cada módulo, salvo mecánico e historial_mecanico = 4)
SELECT 'cliente' modulo, COUNT(*) FROM cliente WHERE id_taller=(SELECT id_taller FROM _p)
UNION ALL SELECT 'vehiculo', COUNT(*) FROM vehiculo WHERE id_taller=(SELECT id_taller FROM _p)
UNION ALL SELECT 'mecanico', COUNT(*) FROM mecanico WHERE id_taller=(SELECT id_taller FROM _p)
UNION ALL SELECT 'repuesto', COUNT(*) FROM repuesto WHERE id_taller=(SELECT id_taller FROM _p)
UNION ALL SELECT 'orden_trabajo', COUNT(*) FROM orden_trabajo WHERE id_taller=(SELECT id_taller FROM _p)
UNION ALL SELECT 'ot_repuesto', COUNT(*) FROM ot_repuesto WHERE id_taller=(SELECT id_taller FROM _p)
UNION ALL SELECT 'cotizacion', COUNT(*) FROM cotizacion WHERE id_taller=(SELECT id_taller FROM _p)
UNION ALL SELECT 'movimiento_inventario', COUNT(*) FROM movimiento_inventario WHERE id_taller=(SELECT id_taller FROM _p)
UNION ALL SELECT 'alerta_stock', COUNT(*) FROM alerta_stock WHERE id_taller=(SELECT id_taller FROM _p)
UNION ALL SELECT 'historial_mecanico', COUNT(*) FROM historial_mecanico WHERE id_taller=(SELECT id_taller FROM _p);

COMMIT;   -- si algo se ve mal, cambia COMMIT por ROLLBACK y vuelve a ejecutar