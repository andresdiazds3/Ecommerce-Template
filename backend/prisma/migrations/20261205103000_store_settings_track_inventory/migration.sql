-- FIX-04: Interruptor opcional de control de inventario por tienda (estilo Shopify).
ALTER TABLE "store_settings"
ADD COLUMN "track_inventory" BOOLEAN NOT NULL DEFAULT true;
