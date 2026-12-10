import { describe, expect, it, vi } from 'vitest';
import { updateStoreSettingsSchema } from './settings.dto.js';
import type { SettingsRepository } from './settings.repository.js';
import { SettingsService } from './settings.service.js';

describe('SettingsService & DTO — Configuración comercial de tienda', () => {
  it('rechaza desactivar todos los métodos de pago simultáneamente', () => {
    const result = updateStoreSettingsSchema.safeParse({
      storeName: 'Horizon',
      originCity: 'Medellín',
      shippingMode: 'FLAT_NATIONAL',
      flatShippingCop: 15000,
      localCityShippingCop: 8000,
      nationalShippingCop: 15000,
      freeShippingThresholdCop: 200000,
      enableMercadoPago: false,
      enableBankTransfer: false,
      enableCashOnDelivery: false,
      whatsappMessageTemplate: '',
    });

    expect(result.success).toBe(false);
  });

  it('expone en getPublicSettings únicamente campos públicos (sin plantilla interna admin)', async () => {
    const repo = {
      getOrCreate: vi.fn().mockResolvedValue({
        storeName: 'Horizon',
        originCity: 'Medellín',
        shippingMode: 'LOCAL_AND_NATIONAL',
        flatShippingCop: 15000,
        localCityShippingCop: 7000,
        nationalShippingCop: 16000,
        freeShippingThresholdCop: 180000,
        enableMercadoPago: true,
        enableBankTransfer: true,
        enableCashOnDelivery: true,
        trackInventory: false,
        enableCategories: false,
        whatsappMessageTemplate: 'Plantilla privada admin',
        codEmailMessageTemplate: 'Plantilla privada COD',
        orderNotificationEmail: 'dueno@tienda.co',
        updatedAt: new Date(),
      }),
      update: vi.fn(),
    };

    const service = new SettingsService(repo as unknown as SettingsRepository);
    const pub = await service.getPublicSettings();

    expect(pub.enableCashOnDelivery).toBe(true);
    expect(pub.trackInventory).toBe(false);
    expect(pub.enableCategories).toBe(false);
    expect(pub.localCityShippingCop).toBe(7000);
    expect(
      Object.prototype.hasOwnProperty.call(pub, 'whatsappMessageTemplate'),
    ).toBe(false);
    expect(
      Object.prototype.hasOwnProperty.call(pub, 'codEmailMessageTemplate'),
    ).toBe(false);
    expect(
      Object.prototype.hasOwnProperty.call(pub, 'orderNotificationEmail'),
    ).toBe(false);
  });
});
