-- Atributos dinámicos de variantes por producto (ej. ["Color", "Talla"], ["Gramaje"], ["Sabor", "Tamaño"])
ALTER TABLE "products"
  ADD COLUMN "variant_axes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "product_variants"
  ADD COLUMN "attributes" JSONB NOT NULL DEFAULT '{}'::jsonb;
