import { z } from 'zod';
import type { ShippingMode } from '../../generated/prisma/client.js';
import { cleanSingleLineText } from '../orders/orders.dto.js';

const MAX_SHIPPING_COP = 50_000_000;

export const updateStoreSettingsSchema = z
  .object({
    storeName: z
      .string()
      .transform(cleanSingleLineText)
      .pipe(
        z
          .string()
          .min(2, 'El nombre de la tienda debe tener al menos 2 caracteres')
          .max(100, 'El nombre no puede superar 100 caracteres'),
      ),
    originCity: z
      .string()
      .transform(cleanSingleLineText)
      .pipe(
        z
          .string()
          .min(2, 'Ingresa la ciudad sede del comercio')
          .max(80, 'La ciudad no puede superar 80 caracteres'),
      ),
    shippingMode: z.enum(['FLAT_NATIONAL', 'LOCAL_AND_NATIONAL', 'FREE_ALL']),
    flatShippingCop: z
      .number()
      .int('La tarifa única debe ser un entero en COP')
      .min(0, 'La tarifa no puede ser negativa')
      .max(MAX_SHIPPING_COP),
    localCityShippingCop: z
      .number()
      .int('La tarifa local debe ser un entero en COP')
      .min(0, 'La tarifa no puede ser negativa')
      .max(MAX_SHIPPING_COP),
    nationalShippingCop: z
      .number()
      .int('La tarifa nacional debe ser un entero en COP')
      .min(0, 'La tarifa no puede ser negativa')
      .max(MAX_SHIPPING_COP),
    freeShippingThresholdCop: z
      .number()
      .int('El umbral de envío gratis debe ser un entero en COP')
      .min(0, 'El umbral no puede ser negativo (usa 0 para desactivar)')
      .max(MAX_SHIPPING_COP),
    enableMercadoPago: z.boolean(),
    enableBankTransfer: z.boolean(),
    enableCashOnDelivery: z.boolean(),
    trackInventory: z.boolean().default(true),
    whatsappMessageTemplate: z.preprocess(
      (val) => {
        if (typeof val !== 'string') return null;
        const trimmed = val.trim();
        return trimmed.length > 0 ? trimmed : null;
      },
      z
        .string()
        .max(500, 'La plantilla de WhatsApp no puede superar 500 caracteres')
        .nullable(),
    ),
  })
  .refine(
    (data) =>
      data.enableMercadoPago ||
      data.enableBankTransfer ||
      data.enableCashOnDelivery,
    {
      message: 'Debes mantener habilitado al menos un método de pago.',
      path: ['enableMercadoPago'],
    },
  );

export type UpdateStoreSettingsDto = z.infer<typeof updateStoreSettingsSchema>;

export interface PublicStoreSettings {
  storeName: string;
  originCity: string;
  shippingMode: ShippingMode;
  flatShippingCop: number;
  localCityShippingCop: number;
  nationalShippingCop: number;
  freeShippingThresholdCop: number;
  enableMercadoPago: boolean;
  enableBankTransfer: boolean;
  enableCashOnDelivery: boolean;
  trackInventory: boolean;
}

export interface AdminStoreSettings extends PublicStoreSettings {
  whatsappMessageTemplate: string | null;
  updatedAt: Date;
}
