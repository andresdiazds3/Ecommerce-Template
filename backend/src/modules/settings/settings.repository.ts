import { env } from '../../config/env.js';
import { prisma, type DbClient } from '../../shared/db/prisma.js';
import type {
  AdminStoreSettings,
  UpdateStoreSettingsDto,
} from './settings.dto.js';

const DEFAULT_SETTINGS_ID = 'default';
/** TTL corto (60 s) en memoria para evitar lecturas repetidas a PostgreSQL; se invalida al instante en `update()`. */
const SETTINGS_CACHE_TTL_MS = 60 * 1000;

export class SettingsRepository {
  private cached: { value: AdminStoreSettings; expiresAt: number } | null =
    null;

  /**
   * Obtiene la fila singleton `store_settings` (desde caché en memoria si está vigente fuera de `tx`)
   * o la crea idempotente con los valores base si aún no existía.
   */
  async getOrCreate(tx: DbClient = prisma): Promise<AdminStoreSettings> {
    const isRootClient = tx === prisma;
    if (isRootClient && this.cached && this.cached.expiresAt > Date.now()) {
      return this.cached.value;
    }

    const existing = await tx.storeSettings.findUnique({
      where: { id: DEFAULT_SETTINGS_ID },
    });

    const record =
      existing ??
      (await tx.storeSettings.upsert({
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
          enableCategories: true,
        },
      }));

    if (isRootClient) {
      this.cached = {
        value: record,
        expiresAt: Date.now() + SETTINGS_CACHE_TTL_MS,
      };
    }

    return record;
  }

  /** Actualiza la configuración comercial singleton en PostgreSQL e invalida/refresca el caché al instante. */
  async update(
    data: UpdateStoreSettingsDto,
    tx: DbClient = prisma,
  ): Promise<AdminStoreSettings> {
    const updated = await tx.storeSettings.upsert({
      where: { id: DEFAULT_SETTINGS_ID },
      update: data,
      create: {
        id: DEFAULT_SETTINGS_ID,
        ...data,
      },
    });

    this.cached = {
      value: updated,
      expiresAt: Date.now() + SETTINGS_CACHE_TTL_MS,
    };
    return updated;
  }
}
