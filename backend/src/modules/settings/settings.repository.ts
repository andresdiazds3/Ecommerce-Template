import { env } from '../../config/env.js';
import { prisma, type DbClient } from '../../shared/db/prisma.js';
import type {
  AdminStoreSettings,
  UpdateStoreSettingsDto,
} from './settings.dto.js';

const DEFAULT_SETTINGS_ID = 'default';

export class SettingsRepository {
  /**
   * Obtiene la fila singleton `store_settings` o la crea idempotente con los valores base
   * si aún no existía (garantiza que la tienda nunca falle por falta de seed).
   */
  async getOrCreate(tx: DbClient = prisma): Promise<AdminStoreSettings> {
    const existing = await tx.storeSettings.findUnique({
      where: { id: DEFAULT_SETTINGS_ID },
    });

    if (existing) {
      return existing;
    }

    return tx.storeSettings.upsert({
      where: { id: DEFAULT_SETTINGS_ID },
      update: {},
      create: {
        id: DEFAULT_SETTINGS_ID,
        storeName: env.STORE_NAME,
        originCity: 'Medellín',
        shippingMode: 'FLAT_NATIONAL',
        flatShippingCop: env.SHIPPING_FLAT_RATE_COP,
        localCityShippingCop: Math.min(8000, env.SHIPPING_FLAT_RATE_COP),
        nationalShippingCop: env.SHIPPING_FLAT_RATE_COP,
        freeShippingThresholdCop: env.FREE_SHIPPING_THRESHOLD_COP,
        enableMercadoPago: true,
        enableBankTransfer: true,
        enableCashOnDelivery: false,
        trackInventory: true,
      },
    });
  }

  /** Actualiza la configuración comercial singleton en PostgreSQL. */
  async update(
    data: UpdateStoreSettingsDto,
    tx: DbClient = prisma,
  ): Promise<AdminStoreSettings> {
    return tx.storeSettings.upsert({
      where: { id: DEFAULT_SETTINGS_ID },
      update: data,
      create: {
        id: DEFAULT_SETTINGS_ID,
        ...data,
      },
    });
  }
}
