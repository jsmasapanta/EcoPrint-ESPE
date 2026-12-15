-- Cambio a 1 botella = 1 punto (antes 10). Reescala saldos, cupones y premios /10.
-- Se aplica una sola vez: solo actúa si aún hay premios con costo de la escala vieja (>= 50 pts).
BEGIN;
CREATE TEMP TABLE escala_vieja AS SELECT EXISTS (SELECT 1 FROM "Product" WHERE "pointsCost" >= 50) AS si;
UPDATE "User"    SET points = ROUND(points / 10.0)                     WHERE (SELECT si FROM escala_vieja);
UPDATE "Reward"  SET cost = GREATEST(1, ROUND(cost / 10.0))            WHERE (SELECT si FROM escala_vieja);
UPDATE "Product" SET "pointsCost" = GREATEST(1, ROUND("pointsCost" / 10.0))
  WHERE "pointsCost" IS NOT NULL AND (SELECT si FROM escala_vieja);
COMMIT;
