-- Permite operar la tienda con o sin categorías (ej. marcas monoproducto o de un solo rubro)
ALTER TABLE "store_settings"
  ADD COLUMN "enable_categories" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "products"
  ALTER COLUMN "category_id" DROP NOT NULL;
