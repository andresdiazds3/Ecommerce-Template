import { SettingsController } from './settings.controller.js';
import { SettingsRepository } from './settings.repository.js';
import { SettingsService } from './settings.service.js';

export const settingsRepository = new SettingsRepository();
export const settingsService = new SettingsService(settingsRepository);
export const settingsController = new SettingsController(settingsService);
