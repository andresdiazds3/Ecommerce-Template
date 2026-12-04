import type {
  AdminSettingsFormValues,
  AdminStoreSettings,
  PublicStoreSettings,
} from '@/features/admin/settings/dto/adminSettings.dto';
import { httpClient } from '@/shared/api/httpClient';

interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
}

/**
 * Cliente HTTP para configuración pública y administrativa de la tienda (`store_settings`).
 */
export const storeSettingsApi = {
  async getPublic(): Promise<PublicStoreSettings> {
    const { data } = await httpClient.get<
      ApiSuccessEnvelope<{ settings: PublicStoreSettings }>
    >('/api/settings');
    return data.data.settings;
  },

  async getAdmin(): Promise<AdminStoreSettings> {
    const { data } = await httpClient.get<
      ApiSuccessEnvelope<{ settings: AdminStoreSettings }>
    >('/api/admin/settings');
    return data.data.settings;
  },

  async updateAdmin(
    payload: AdminSettingsFormValues,
  ): Promise<AdminStoreSettings> {
    const { data } = await httpClient.patch<
      ApiSuccessEnvelope<{ settings: AdminStoreSettings }>
    >('/api/admin/settings', {
      ...payload,
      whatsappMessageTemplate: payload.whatsappMessageTemplate.trim() || null,
    });
    return data.data.settings;
  },
};
