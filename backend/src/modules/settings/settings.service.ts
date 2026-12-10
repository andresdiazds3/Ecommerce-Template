import type {
  AdminStoreSettings,
  PublicStoreSettings,
  UpdateStoreSettingsDto,
} from './settings.dto.js';
import type { SettingsRepository } from './settings.repository.js';

export class SettingsService {
  constructor(private readonly settingsRepo: SettingsRepository) {}

  /** Devuelve los parámetros públicos visibles en el escaparate, carrito y checkout. */
  async getPublicSettings(): Promise<PublicStoreSettings> {
    const settings = await this.settingsRepo.getOrCreate();
    return {
      storeName: settings.storeName,
      originCity: settings.originCity,
      shippingMode: settings.shippingMode,
      flatShippingCop: settings.flatShippingCop,
      localCityShippingCop: settings.localCityShippingCop,
      nationalShippingCop: settings.nationalShippingCop,
      freeShippingThresholdCop: settings.freeShippingThresholdCop,
      enableMercadoPago: settings.enableMercadoPago,
      enableBankTransfer: settings.enableBankTransfer,
      enableCashOnDelivery: settings.enableCashOnDelivery,
      trackInventory: settings.trackInventory,
      enableCategories: settings.enableCategories,
    };
  }

  /** Devuelve la configuración completa para el panel administrativo (`ADMIN`). */
  async getAdminSettings(): Promise<AdminStoreSettings> {
    return this.settingsRepo.getOrCreate();
  }

  /** Guarda los cambios comerciales validados por Zod desde `/admin/configuracion`. */
  async updateAdminSettings(
    dto: UpdateStoreSettingsDto,
  ): Promise<AdminStoreSettings> {
    return this.settingsRepo.update(dto);
  }
}
