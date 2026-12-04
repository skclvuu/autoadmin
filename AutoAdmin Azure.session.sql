ALTER TABLE ot_repuesto
ADD COLUMN IF NOT EXISTS id_taller INTEGER;

UPDATE ot_repuesto otr
SET id_taller = ot.id_taller
FROM orden_trabajo ot
WHERE ot.id_ot = otr.id_ot
  AND otr.id_taller IS NULL;

ALTER TABLE ot_repuesto
ALTER COLUMN id_taller SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ot_repuesto_taller ON ot_repuesto(id_taller);