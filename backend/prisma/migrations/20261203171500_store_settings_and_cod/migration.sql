-- AlterEnum: añade pago contraentrega a PaymentMethod
ALTER TYPE "PaymentMethod" ADD VALUE IF NOT EXISTS 'CASH_ON_DELIVERY';

-- CreateEnum: modos de envío configurables por el comercio
CREATE TYPE "ShippingMode" AS ENUM ('FLAT_NATIONAL', 'LOCAL_AND_NATIONAL', 'FREE_ALL');

-- CreateTable: configuración comercial singleton de la tienda
CREATE TABLE "store_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "store_name" TEXT NOT NULL DEFAULT 'Horizon Commerce',
    "origin_city" TEXT NOT NULL DEFAULT 'Medellín',
    "shipping_mode" "ShippingMode" NOT NULL DEFAULT 'FLAT_NATIONAL',
    "flat_shipping_cop" INTEGER NOT NULL DEFAULT 15000,
    "local_city_shipping_cop" INTEGER NOT NULL DEFAULT 8000,
    "national_shipping_cop" INTEGER NOT NULL DEFAULT 15000,
    "free_shipping_threshold_cop" INTEGER NOT NULL DEFAULT 200000,
    "enable_mercado_pago" BOOLEAN NOT NULL DEFAULT true,
    "enable_bank_transfer" BOOLEAN NOT NULL DEFAULT true,
    "enable_cash_on_delivery" BOOLEAN NOT NULL DEFAULT false,
    "whatsapp_message_template" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "store_settings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "store_settings_shipping_non_negative" CHECK (
        "flat_shipping_cop" >= 0
        AND "local_city_shipping_cop" >= 0
        AND "national_shipping_cop" >= 0
        AND "free_shipping_threshold_cop" >= 0
    )
);

-- Fila singleton inicial (idempotente)
INSERT INTO "store_settings" ("id") VALUES ('default') ON CONFLICT ("id") DO NOTHING;
