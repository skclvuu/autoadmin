-- Normaliza los RUT existentes al formato 12.345.678-5 (AutoAdmin)
-- Aplica a cliente.rut y mecanico.rut. Ejecutar en autoadmin_db. Hacer backup antes (pg_dump).
-- Ojo: no pude probar este script contra una base real; revisa los resultados de los pasos 1 y 2.

-- Función temporal (solo existe durante esta sesión)
CREATE OR REPLACE FUNCTION pg_temp.rut_formato(entrada text) RETURNS text AS $$
DECLARE
  limpio text;
  cuerpo text;
  dv text;
  suma int := 0;
  factor int := 2;
  i int;
  resto int;
  dv_calc text;
BEGIN
  IF entrada IS NULL THEN RETURN NULL; END IF;
  limpio := upper(regexp_replace(entrada, '[^0-9Kk]', '', 'g'));
  IF length(limpio) < 8 OR length(limpio) > 9 THEN RETURN NULL; END IF;
  cuerpo := substr(limpio, 1, length(limpio) - 1);
  dv := right(limpio, 1);
  IF cuerpo !~ '^[0-9]+$' THEN RETURN NULL; END IF;
  FOR i IN REVERSE length(cuerpo)..1 LOOP
    suma := suma + substr(cuerpo, i, 1)::int * factor;
    factor := CASE WHEN factor = 7 THEN 2 ELSE factor + 1 END;
  END LOOP;
  resto := 11 - (suma % 11);
  dv_calc := CASE resto WHEN 11 THEN '0' WHEN 10 THEN 'K' ELSE resto::text END;
  IF dv_calc <> dv THEN RETURN NULL; END IF;
  RETURN regexp_replace(cuerpo, '(\d)(?=(\d{3})+$)', '\1.', 'g') || '-' || dv;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 1) RUT que NO son válidos (no se modifican; corrígelos a mano desde la app):
SELECT 'cliente' AS tabla, id_cliente AS id, rut FROM cliente
WHERE rut IS NOT NULL AND pg_temp.rut_formato(rut) IS NULL
UNION ALL
SELECT 'mecanico', id_mecanico, rut FROM mecanico
WHERE rut IS NOT NULL AND rut <> '' AND pg_temp.rut_formato(rut) IS NULL;

-- 2) Duplicados que aparecerían al normalizar (debe salir vacío; si no, corrígelos antes del paso 3):
SELECT 'cliente' AS tabla, id_taller, pg_temp.rut_formato(rut) AS rut_normalizado, COUNT(*) AS cantidad
FROM cliente WHERE pg_temp.rut_formato(rut) IS NOT NULL
GROUP BY id_taller, pg_temp.rut_formato(rut) HAVING COUNT(*) > 1
UNION ALL
SELECT 'mecanico', id_taller, pg_temp.rut_formato(rut), COUNT(*)
FROM mecanico WHERE pg_temp.rut_formato(rut) IS NOT NULL
GROUP BY id_taller, pg_temp.rut_formato(rut) HAVING COUNT(*) > 1;

-- 3) Normalizar solo los válidos (los demás no se tocan)
BEGIN;
UPDATE cliente SET rut = pg_temp.rut_formato(rut)
WHERE pg_temp.rut_formato(rut) IS NOT NULL AND rut <> pg_temp.rut_formato(rut);

UPDATE mecanico SET rut = pg_temp.rut_formato(rut)
WHERE pg_temp.rut_formato(rut) IS NOT NULL AND rut <> pg_temp.rut_formato(rut);

-- Revisa el resultado y confirma con COMMIT; (o ROLLBACK; si algo no cuadra)
SELECT 'cliente' AS tabla, id_cliente AS id, rut FROM cliente ORDER BY id_cliente;
SELECT 'mecanico' AS tabla, id_mecanico AS id, rut FROM mecanico ORDER BY id_mecanico;