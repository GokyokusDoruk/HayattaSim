-- Aksesuar nadirlikleri 10'dan 8 kademeye indi (Doruk, 2026-12-07): "superior" kalktı, "ancient" ve
-- "cosmic" birleşip "exotic" oldu. Kimlikler `<asıl>~<kademe>` biçimindedir; eski kademeli eşyalar
-- yeni kimliğe taşınır. "superior" eşyası asıl nadir eşyaya (kademesiz kimlik) döner.

-- Envanter: eski kimlikleri yenisine çevirip aynı eşyanın adetlerini topla.
INSERT INTO "character_accessories" ("character_id", "accessory_id", "source", "quantity", "acquired_at")
SELECT
  "character_id",
  CASE
    WHEN "accessory_id" LIKE '%~superior' THEN regexp_replace("accessory_id", '~superior$', '')
    ELSE regexp_replace("accessory_id", '~(ancient|cosmic)$', '~exotic')
  END,
  'grant',
  SUM("quantity"),
  MIN("acquired_at")
FROM "character_accessories"
WHERE "accessory_id" ~ '~(superior|ancient|cosmic)$'
GROUP BY 1, 2
ON CONFLICT ("character_id", "accessory_id")
DO UPDATE SET "quantity" = "character_accessories"."quantity" + EXCLUDED."quantity";

DELETE FROM "character_accessories" WHERE "accessory_id" ~ '~(superior|ancient|cosmic)$';

-- Giyilenler: { slot: kimlik } içindeki eski kimlikleri çevir.
UPDATE "characters" c
SET "equipped" = (
  SELECT COALESCE(jsonb_object_agg(e.key, to_jsonb(
    CASE
      WHEN e.value ~ '~superior$' THEN regexp_replace(e.value, '~superior$', '')
      ELSE regexp_replace(e.value, '~(ancient|cosmic)$', '~exotic')
    END
  )), '{}'::jsonb)
  FROM jsonb_each_text(c."equipped") AS e(key, value)
)
WHERE c."equipped"::text ~ '~(superior|ancient|cosmic)"';
