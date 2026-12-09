-- FIX-02: Permite aplicar la oferta del producto a todas las variantes o solo a variantes seleccionadas.
ALTER TABLE "product_variants"
ADD COLUMN "apply_discount" BOOLEAN NOT NULL DEFAULT true;
