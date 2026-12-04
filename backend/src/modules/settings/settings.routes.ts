import { Router } from 'express';
import { authenticate } from '../../shared/middlewares/auth.middleware.js';
import { apiRateLimiter } from '../../shared/middlewares/rateLimit.middleware.js';
import { requireRole } from '../../shared/middlewares/role.middleware.js';
import { validate } from '../../shared/middlewares/validate.middleware.js';
import { settingsController } from './settings.container.js';
import { updateStoreSettingsSchema } from './settings.dto.js';

const publicSettingsRouter = Router();
publicSettingsRouter.get('/', settingsController.getPublicSettings);

const adminSettingsRouter = Router();
adminSettingsRouter.use(apiRateLimiter, authenticate, requireRole('ADMIN'));
adminSettingsRouter.get('/', settingsController.getAdminSettings);
adminSettingsRouter.patch(
  '/',
  validate({ body: updateStoreSettingsSchema }),
  settingsController.updateAdminSettings,
);

export { adminSettingsRouter, publicSettingsRouter };
