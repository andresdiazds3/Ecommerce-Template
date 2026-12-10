import { create } from 'zustand';
import { storeSettingsApi } from '@/features/admin/settings/api/adminSettings.api';
import type { PublicStoreSettings } from '@/features/admin/settings/dto/adminSettings.dto';

interface StoreSettingsFlagsState {
  enableCategories: boolean;
  trackInventory: boolean;
  isLoaded: boolean;
  load: () => Promise<void>;
  syncFromSettings: (
    settings: Pick<PublicStoreSettings, 'enableCategories' | 'trackInventory'>,
  ) => void;
}

let inFlightRequest: Promise<void> | null = null;

/**
 * Fuente única reactiva de flags comerciales (`enableCategories`, `trackInventory`)
 * compartida entre portada, catálogo y panel administrativo sin peticiones duplicadas.
 */
export const useStoreSettingsStore = create<StoreSettingsFlagsState>(
  (set, get) => ({
    enableCategories: true,
    trackInventory: true,
    isLoaded: false,

    async load() {
      if (get().isLoaded) return;
      if (inFlightRequest) return inFlightRequest;

      inFlightRequest = storeSettingsApi
        .getPublic()
        .then((settings) => {
          set({
            enableCategories: settings.enableCategories ?? true,
            trackInventory: settings.trackInventory ?? true,
            isLoaded: true,
          });
        })
        .catch(() => {
          // Conserva los valores seguros por defecto si la red falla temporalmente
          set({ isLoaded: true });
        })
        .finally(() => {
          inFlightRequest = null;
        });

      return inFlightRequest;
    },

    syncFromSettings(settings) {
      set({
        enableCategories: settings.enableCategories,
        trackInventory: settings.trackInventory,
        isLoaded: true,
      });
    },
  }),
);
