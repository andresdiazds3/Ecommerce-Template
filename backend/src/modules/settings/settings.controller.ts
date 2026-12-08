import type { Request, Response } from 'express';
import type { UpdateStoreSettingsDto } from './settings.dto.js';
import type { SettingsService } from './settings.service.js';

export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  getPublicSettings = async (_req: Request, res: Response): Promise<void> => {
    const settings = await this.settingsService.getPublicSettings();
    res.setHeader(
      'Cache-Control',
      'public, max-age=60, stale-while-revalidate=120',
    );
    res.status(200).json({ success: true, data: { settings } });
  };

  getAdminSettings = async (_req: Request, res: Response): Promise<void> => {
    const settings = await this.settingsService.getAdminSettings();
    res.status(200).json({ success: true, data: { settings } });
  };

  updateAdminSettings = async (req: Request, res: Response): Promise<void> => {
    const dto = req.body as UpdateStoreSettingsDto;
    const settings = await this.settingsService.updateAdminSettings(dto);
    res.status(200).json({ success: true, data: { settings } });
  };
}
