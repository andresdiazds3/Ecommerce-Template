-- Asociación opcional de imagen por color/opción (ej. "Blanco", "Negro")
-- y precio propio opcional por variante en COP (ej. café 250g / 500g / 1kg).
ALTER TABLE "product_images" ADD COLUMN "color" TEXT;

ALTER TABLE "product_variants" ADD COLUMN "price_override" INTEGER;

ALTER TABLE "product_variants"
  ADD CONSTRAINT "product_variants_price_override_check"
  CHECK ("price_override" IS NULL OR "price_override" >= 100);
