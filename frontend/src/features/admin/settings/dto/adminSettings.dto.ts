import { z } from 'zod';

export type ShippingMode = 'FLAT_NATIONAL' | 'LOCAL_AND_NATIONAL' | 'FREE_ALL';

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
  enableCategories: boolean;
}

export interface AdminStoreSettings extends PublicStoreSettings {
  whatsappMessageTemplate: string | null;
  codEmailMessageTemplate: string | null;
  orderNotificationEmail: string | null;
  updatedAt: string;
}

export const adminSettingsFormSchema = z
  .object({
    storeName: z
      .string()
      .trim()
      .min(2, 'Ingresa el nombre comercial de la tienda')
      .max(100, 'Máximo 100 caracteres'),
    originCity: z
      .string()
      .trim()
      .min(2, 'Ingresa la ciudad sede del comercio')
      .max(80, 'Máximo 80 caracteres'),
    shippingMode: z.enum(['FLAT_NATIONAL', 'LOCAL_AND_NATIONAL', 'FREE_ALL']),
    flatShippingCop: z.coerce
      .number()
      .int('Debe ser un valor entero en COP')
      .min(0, 'No puede ser negativo')
      .max(50_000_000),
    localCityShippingCop: z.coerce
      .number()
      .int('Debe ser un valor entero en COP')
      .min(0, 'No puede ser negativo')
      .max(50_000_000),
    nationalShippingCop: z.coerce
      .number()
      .int('Debe ser un valor entero en COP')
      .min(0, 'No puede ser negativo')
      .max(50_000_000),
    freeShippingThresholdCop: z.coerce
      .number()
      .int('Debe ser un valor entero en COP')
      .min(0, 'Usa 0 para desactivar envío gratis por umbral')
      .max(50_000_000),
    enableMercadoPago: z.boolean(),
    enableBankTransfer: z.boolean(),
    enableCashOnDelivery: z.boolean(),
    trackInventory: z.boolean(),
    enableCategories: z.boolean(),
    whatsappMessageTemplate: z.string().max(500, 'Máximo 500 caracteres'),
    codEmailMessageTemplate: z.string().max(500, 'Máximo 500 caracteres'),
    orderNotificationEmail: z
      .string()
      .trim()
      .max(160, 'Máximo 160 caracteres')
      .refine(
        (val) => val === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
        'Ingresa un correo válido o déjalo vacío para desactivar alertas',
      ),
  })
  .refine(
    (data) =>
      data.enableMercadoPago ||
      data.enableBankTransfer ||
      data.enableCashOnDelivery,
    {
      message: 'Debes mantener al menos un método de pago habilitado.',
      path: ['enableMercadoPago'],
    },
  );

export type AdminSettingsFormValues = z.infer<typeof adminSettingsFormSchema>;
