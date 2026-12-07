-- Agrega categorías fijas al inventario (AutoAdmin)
-- Ejecutar en autoadmin_db ANTES de reiniciar el servidor con el server.js nuevo.
-- Hacer backup antes (pg_dump). No pude probar este script contra una base real.

BEGIN;

-- 1) Columna nueva: todo lo existente queda como 'Otros'
ALTER TABLE repuesto ADD COLUMN IF NOT EXISTS categoria varchar(40) NOT NULL DEFAULT 'Otros';

-- 2) Solo se permiten las categorías de la lista (misma lista que CATEGORIAS_REPUESTO en server.js)
ALTER TABLE repuesto DROP CONSTRAINT IF EXISTS repuesto_categoria_check;
ALTER TABLE repuesto ADD CONSTRAINT repuesto_categoria_check CHECK (categoria IN (
  'Lubricantes y fluidos', 'Filtros', 'Frenos', 'Motor', 'Suspensión y dirección',
  'Eléctrico y baterías', 'Neumáticos', 'Carrocería', 'Herramientas e insumos', 'Otros'
));

COMMIT;

-- ------------------------------------------------------------------------------
-- OPCIONAL: clasificar los repuestos existentes según palabras del nombre.
-- Primero mira la vista previa (3a). Si te convence, ejecuta 3b. Revisa igual después a mano.
-- El orden de los WHEN importa: "filtro de aceite" cae en Filtros porque Filtros va primero.
-- ------------------------------------------------------------------------------

-- 3a) Vista previa (no modifica nada)
WITH clasificacion AS (
  SELECT id_repuesto, codigo, nombre,
    CASE
      WHEN nombre ~* 'filtro'                                                        THEN 'Filtros'
      WHEN nombre ~* 'neum[aá]tic|llanta|\maro\M|c[aá]mara'                          THEN 'Neumáticos'
      WHEN nombre ~* 'pastilla|freno|disco|balata|zapata|tambor'                     THEN 'Frenos'
      WHEN nombre ~* 'aceite|lubric|refriger|l[ií]quido|grasa|anticong|valvulina|hidr[aá]ulico' THEN 'Lubricantes y fluidos'
      WHEN nombre ~* 'bater[ií]a|ampolleta|fusible|alternador|arranque|sensor|cable|rel[eé]' THEN 'Eléctrico y baterías'
      WHEN nombre ~* 'amortiguador|r[oó]tula|terminal|bieleta|cremallera|resorte|barra|buje' THEN 'Suspensión y dirección'
      WHEN nombre ~* 'correa|buj[ií]a|empaquet|bomba|termostato|junta|culata|pist[oó]n|radiador|embrague' THEN 'Motor'
      WHEN nombre ~* 'parachoque|espejo|faro|puerta|cap[oó]|moldura|parabrisas'      THEN 'Carrocería'
      WHEN nombre ~* 'herramienta|guante|trapo|limpiador|sellador|insumo|desengrasante' THEN 'Herramientas e insumos'
      ELSE 'Otros'
    END AS categoria_sugerida
  FROM repuesto
)
SELECT * FROM clasificacion ORDER BY categoria_sugerida, nombre;

-- 3b) Aplicar la clasificación (solo toca los que hoy están en 'Otros')
-- BEGIN;
-- UPDATE repuesto r SET categoria = c.categoria_sugerida
-- FROM (  <pega aquí el WITH ... SELECT de 3a, sin el ORDER BY final>  ) c
-- WHERE r.id_repuesto = c.id_repuesto AND r.categoria = 'Otros';
-- COMMIT;