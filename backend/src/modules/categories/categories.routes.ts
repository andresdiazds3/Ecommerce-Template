import { Router } from 'express';
import { authenticate } from '../../shared/middlewares/auth.middleware.js';
import { apiRateLimiter } from '../../shared/middlewares/rateLimit.middleware.js';
import { requireRole } from '../../shared/middlewares/role.middleware.js';
import { validate } from '../../shared/middlewares/validate.middleware.js';
import { categoriesController } from './categories.container.js';
import {
  categoryIdParamSchema,
  createCategorySchema,
  updateCategorySchema,
  updateCategoryStatusSchema,
} from './categories.dto.js';

/** Rutas públicas del catálogo de categorías (`GET /api/categories`). */
const publicCategoriesRouter = Router();
publicCategoriesRouter.use(apiRateLimiter);
publicCategoriesRouter.get('/', categoriesController.listPublic);

/** Rutas administrativas de categorías (`/api/admin/categories`). */
const adminCategoriesRouter = Router();
adminCategoriesRouter.use(apiRateLimiter, authenticate, requireRole('ADMIN'));

adminCategoriesRouter.get('/', categoriesController.listAdmin);
adminCategoriesRouter.post(
  '/',
  validate({ body: createCategorySchema }),
  categoriesController.create,
);
adminCategoriesRouter.put(
  '/:id',
  validate({ params: categoryIdParamSchema, body: updateCategorySchema }),
  categoriesController.update,
);
adminCategoriesRouter.patch(
  '/:id/status',
  validate({ params: categoryIdParamSchema, body: updateCategoryStatusSchema }),
  categoriesController.updateStatus,
);
adminCategoriesRouter.delete(
  '/:id',
  validate({ params: categoryIdParamSchema }),
  categoriesController.remove,
);

export { adminCategoriesRouter, publicCategoriesRouter };
