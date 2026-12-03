BEGIN;

-- ==========================================
-- 1. TABLA TALLER (SIN PLANES, SOLO ESTADO)
-- ==========================================
CREATE TABLE IF NOT EXISTS taller (
  id_taller SERIAL PRIMARY KEY,
  nombre VARCHAR(150) NOT NULL,
  rut VARCHAR(20),
  telefono VARCHAR(30),
  correo VARCHAR(150),
  direccion VARCHAR(200),
  estado VARCHAR(30) NOT NULL DEFAULT 'activo',
  creado_en TIMESTAMP NOT NULL DEFAULT NOW()
);

INSERT INTO taller (id_taller, nombre, rut, telefono, correo, direccion, estado)
SELECT
  1,
  'Marcelo Navarro - Mantención y Reparación',
  '13.370.692-5',
  '56991285948',
  NULL,
  'Villa Don Sebastian, Calle Luna Llena 575, Romeral',
  'activo'
WHERE NOT EXISTS (
  SELECT 1 FROM taller WHERE id_taller = 1
);

SELECT setval(
  pg_get_serial_sequence('taller', 'id_taller'),
  COALESCE((SELECT MAX(id_taller) FROM taller), 1),
  true
);

-- ==========================================
-- 2. AGREGAR id_taller A TABLAS DEL SISTEMA
-- ==========================================
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS id_taller INTEGER REFERENCES taller(id_taller);
ALTER TABLE mecanico ADD COLUMN IF NOT EXISTS id_taller INTEGER REFERENCES taller(id_taller);
ALTER TABLE cliente ADD COLUMN IF NOT EXISTS id_taller INTEGER REFERENCES taller(id_taller);
ALTER TABLE vehiculo ADD COLUMN IF NOT EXISTS id_taller INTEGER REFERENCES taller(id_taller);
ALTER TABLE orden_trabajo ADD COLUMN IF NOT EXISTS id_taller INTEGER REFERENCES taller(id_taller);
ALTER TABLE cotizacion ADD COLUMN IF NOT EXISTS id_taller INTEGER REFERENCES taller(id_taller);
ALTER TABLE repuesto ADD COLUMN IF NOT EXISTS id_taller INTEGER REFERENCES taller(id_taller);
ALTER TABLE historial_mecanico ADD COLUMN IF NOT EXISTS id_taller INTEGER REFERENCES taller(id_taller);
ALTER TABLE movimiento_inventario ADD COLUMN IF NOT EXISTS id_taller INTEGER REFERENCES taller(id_taller);
ALTER TABLE alerta_stock ADD COLUMN IF NOT EXISTS id_taller INTEGER REFERENCES taller(id_taller);

-- Backfill de registros existentes al taller 1
UPDATE usuario SET id_taller = 1 WHERE id_taller IS NULL;
UPDATE mecanico SET id_taller = 1 WHERE id_taller IS NULL;
UPDATE cliente SET id_taller = 1 WHERE id_taller IS NULL;
UPDATE vehiculo SET id_taller = 1 WHERE id_taller IS NULL;
UPDATE orden_trabajo SET id_taller = 1 WHERE id_taller IS NULL;
UPDATE cotizacion SET id_taller = 1 WHERE id_taller IS NULL;
UPDATE repuesto SET id_taller = 1 WHERE id_taller IS NULL;
UPDATE historial_mecanico SET id_taller = 1 WHERE id_taller IS NULL;
UPDATE movimiento_inventario SET id_taller = 1 WHERE id_taller IS NULL;
UPDATE alerta_stock SET id_taller = 1 WHERE id_taller IS NULL;

-- Hacer id_taller obligatorio en tablas principales
ALTER TABLE usuario ALTER COLUMN id_taller SET NOT NULL;
ALTER TABLE mecanico ALTER COLUMN id_taller SET NOT NULL;
ALTER TABLE cliente ALTER COLUMN id_taller SET NOT NULL;
ALTER TABLE vehiculo ALTER COLUMN id_taller SET NOT NULL;
ALTER TABLE orden_trabajo ALTER COLUMN id_taller SET NOT NULL;
ALTER TABLE cotizacion ALTER COLUMN id_taller SET NOT NULL;
ALTER TABLE repuesto ALTER COLUMN id_taller SET NOT NULL;

-- Índices para filtrar por taller
CREATE INDEX IF NOT EXISTS idx_usuario_taller ON usuario(id_taller);
CREATE INDEX IF NOT EXISTS idx_mecanico_taller ON mecanico(id_taller);
CREATE INDEX IF NOT EXISTS idx_cliente_taller ON cliente(id_taller);
CREATE INDEX IF NOT EXISTS idx_vehiculo_taller ON vehiculo(id_taller);
CREATE INDEX IF NOT EXISTS idx_ot_taller ON orden_trabajo(id_taller);
CREATE INDEX IF NOT EXISTS idx_cotizacion_taller ON cotizacion(id_taller);
CREATE INDEX IF NOT EXISTS idx_repuesto_taller ON repuesto(id_taller);

-- ==========================================
-- 3. CLIENTE Y VEHÍCULOS DE LOS 10 DOCUMENTOS
-- ==========================================
INSERT INTO cliente (id_taller, tipo_cliente, rut, nombre_razon_social)
SELECT 1, 'Empresa', '69.100.200-4', 'Ilustre Municipalidad De Romeral'
WHERE NOT EXISTS (
  SELECT 1 FROM cliente WHERE id_taller = 1 AND rut = '69.100.200-4'
);

INSERT INTO vehiculo (id_taller, patente, marca, modelo, anio, id_cliente)
SELECT
  1,
  v.patente,
  v.marca,
  v.modelo,
  v.anio,
  (SELECT id_cliente FROM cliente WHERE id_taller = 1 AND rut = '69.100.200-4' LIMIT 1)
FROM (
  VALUES
    ('HD-BG-11', 'ZNA', 'Succe Full', 2015),
    ('LX-YD-41', 'Suzuki', 'Vitara', 2020),
    ('SX-SS-80', 'Mercedes-Benz', 'Sprinter 416 CDI 2.1', 2023),
    ('KW-LP-91', 'Hyundai', 'H-1', 2019),
    ('TD-RC-76', 'Mercedes-Benz', 'Atego', 2024),
    ('KC-DV-19', 'Mercedes-Benz', 'Sprinter', 2018),
    ('DL-KC-66', 'JCB', 'Maquinaria Industrial JCB', 2012)
) AS v(patente, marca, modelo, anio)
WHERE NOT EXISTS (
  SELECT 1
  FROM vehiculo existing
  WHERE existing.id_taller = 1
    AND UPPER(existing.patente) = UPPER(v.patente)
);

-- ==========================================
-- 4. INSERTAR LAS 10 ÓRDENES / PRESUPUESTOS
-- ==========================================
INSERT INTO orden_trabajo (
  id_taller,
  id_vehiculo,
  fecha_ingreso,
  diagnostico,
  total_estimado,
  estado
)
VALUES
  -- #2299 (fecha vacía en PDF; ajusta fecha si la tienes)
  (
    1,
    (SELECT id_vehiculo FROM vehiculo WHERE id_taller = 1 AND patente = 'HD-BG-11' LIMIT 1),
    '2025-01-01',
    'Presupuesto #2299 - Mantencion con repuestos originales: 1 filtro aceite, 1 filtro aire, 1 filtro polen, 4 lts aceite 5/30, 1 filtro combustible, 1 golilla tapon, 2 hrs mano obra hombre',
    269000,
    'Pendiente'
  ),
  -- #2341 (14-02-2025)
  (
    1,
    (SELECT id_vehiculo FROM vehiculo WHERE id_taller = 1 AND patente = 'LX-YD-41' LIMIT 1),
    '2025-02-14',
    'Presupuesto #2341 - 1 filtro aceite, 1 filtro aire, 1 filtro polen, 4.3 aceite 5/30 bencinero, 4 bujias, 1 golilla tapon, 1 hrs mano obra hombre',
    200379,
    'Pendiente'
  ),
  -- #2337 (11-02-2025)
  (
    1,
    (SELECT id_vehiculo FROM vehiculo WHERE id_taller = 1 AND patente = 'LX-YD-41' LIMIT 1),
    '2025-02-11',
    'Presupuesto #2337 - 1 filtro aceite, 1 filtro aire, 1 filtro polen, 4.3 aceite 5/30 bencinero, 4 bujias, 1 golilla tapon, 1 hrs mano obra hombre',
    200379,
    'Pendiente'
  ),
  -- #2304 (27-05-2025)
  (
    1,
    (SELECT id_vehiculo FROM vehiculo WHERE id_taller = 1 AND patente = 'SX-SS-80' LIMIT 1),
    '2025-05-27',
    'Presupuesto #2304 - Mantencion (6 meses garantia): 11.5 lts aceite Rimula RS ML 10/40, 1 filtro aceite, 1 filtro aire, 1 filtro cabina, 1 filtro combustible, 1 filtro tamiz, 1 golilla tapon carter, 3 hrs mano obra hombre',
    452909,
    'Pendiente'
  ),
  -- #2343 (14-02-2025)
  (
    1,
    (SELECT id_vehiculo FROM vehiculo WHERE id_taller = 1 AND patente = 'KW-LP-91' LIMIT 1),
    '2025-02-14',
    'Presupuesto #2343 - 1 filtro aceite, 1 filtro aire, 1 filtro polen, 7.5 lts aceite 5/30, 1 filtro combustible, 1 golilla tapon, 2 hrs mano obra hombre',
    336605,
    'Pendiente'
  ),
  -- #2342 (14-02-2025)
  (
    1,
    (SELECT id_vehiculo FROM vehiculo WHERE id_taller = 1 AND patente = 'LX-YD-41' LIMIT 1),
    '2025-02-14',
    'Presupuesto #2342 - 1 filtro aceite, 1 filtro aire, 1 filtro polen, 4.3 aceite 5/30 bencinero, 4 bujias, 1 golilla tapon, 1 hrs mano obra hombre',
    200379,
    'Pendiente'
  ),
  -- #2334 (11-02-2025)
  (
    1,
    (SELECT id_vehiculo FROM vehiculo WHERE id_taller = 1 AND patente = 'LX-YD-41' LIMIT 1),
    '2025-02-11',
    'Presupuesto #2334 - Kit embrague (volante bimasa, prensa de embrague, disco de embrague, rodamiento empuje), 10 hrs mano obra hombre',
    1128002,
    'Pendiente'
  ),
  -- #2600 (10-02-2026)
  (
    1,
    (SELECT id_vehiculo FROM vehiculo WHERE id_taller = 1 AND patente = 'TD-RC-76' LIMIT 1),
    '2026-02-10',
    'Presupuesto #2600 - 1 filtro aceite, 1 filtro aire, 1 filtro cabina, 1 filtro combustible, 1 filtro racor, 26 lts aceite motor Rimula RS 10/30, 2 kg grasa chasis, 5 hrs mano obra hombre',
    663446,
    'Pendiente'
  ),
  -- #2618 (18-03-2026)
  (
    1,
    (SELECT id_vehiculo FROM vehiculo WHERE id_taller = 1 AND patente = 'KC-DV-19' LIMIT 1),
    '2026-03-18',
    'Presupuesto #2618 - 1 reparacion alternador, 1 bateria 100 AMP, 1 cañeria presion combustible alta, 1 prueba inyectores, 1 flexible retorno, 1 insumos varios, 16 hrs mano obra hombre',
    1183153,
    'Pendiente'
  ),
  -- #2601 (10-02-2026)
  (
    1,
    (SELECT id_vehiculo FROM vehiculo WHERE id_taller = 1 AND patente = 'DL-KC-66' LIMIT 1),
    '2026-02-10',
    'Presupuesto #2601 - 1 extremo y axial direccion izquierdo, 1 juego pastillas freno mano, 1 reparacion extremo derecho, 6 colocar pasador pata apoyo izquierdo / hrs mano obra hombre',
    925809,
    'Pendiente'
  );

COMMIT;