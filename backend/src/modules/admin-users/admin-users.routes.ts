import { Router } from 'express';
import { authenticate } from '../../shared/middlewares/auth.middleware.js';
import { apiRateLimiter } from '../../shared/middlewares/rateLimit.middleware.js';
import { requireRole } from '../../shared/middlewares/role.middleware.js';
import { validate } from '../../shared/middlewares/validate.middleware.js';
import { adminUsersController } from './admin-users.container.js';
import {
  adminUserIdParamSchema,
  createAdminUserSchema,
  updateAdminStatusSchema,
} from './admin-users.dto.js';

const adminUsersRouter = Router();

// Todas las rutas exigen rate limiting, JWT válido + rol ADMIN estricto (RF-16 / HU-05)
adminUsersRouter.use(apiRateLimiter, authenticate, requireRole('ADMIN'));

adminUsersRouter.get('/', adminUsersController.list);
adminUsersRouter.post(
  '/',
  validate({ body: createAdminUserSchema }),
  adminUsersController.create,
);
adminUsersRouter.patch(
  '/:id/status',
  validate({ params: adminUserIdParamSchema, body: updateAdminStatusSchema }),
  adminUsersController.updateStatus,
);

export { adminUsersRouter };
