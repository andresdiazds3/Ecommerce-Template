import { Router } from 'express';
import { authenticate } from '../../shared/middlewares/auth.middleware.js';
import { apiRateLimiter } from '../../shared/middlewares/rateLimit.middleware.js';
import { requireRole } from '../../shared/middlewares/role.middleware.js';
import { uploadSingleImage } from '../../shared/middlewares/upload.middleware.js';
import { validate } from '../../shared/middlewares/validate.middleware.js';
import { productsController } from './products.container.js';
import {
  adminProductsQuerySchema,
  createProductSchema,
  imageParamsSchema,
  productIdParamSchema,
  productSlugParamSchema,
  publicProductsQuerySchema,
  updateProductDiscountSchema,
  updateProductImageSchema,
  updateProductSchema,
  updateStatusSchema,
  updateVariantStockSchema,
  variantParamsSchema,
  variantPayloadSchema,
} from './products.dto.js';

/** Rutas públicas del catálogo de productos (`/api/products`). */
const publicProductsRouter = Router();
publicProductsRouter.use(apiRateLimiter);
publicProductsRouter.get(
  '/',
  validate({ query: publicProductsQuerySchema }),
  productsController.listPublic,
);
publicProductsRouter.get(
  '/:slug',
  validate({ params: productSlugParamSchema }),
  productsController.getPublicBySlug,
);

/** Rutas administrativas de productos, variantes e inventario (`/api/admin/products`). */
const adminProductsRouter = Router();
adminProductsRouter.use(apiRateLimiter, authenticate, requireRole('ADMIN'));

adminProductsRouter.get(
  '/',
  validate({ query: adminProductsQuerySchema }),
  productsController.listAdmin,
);
adminProductsRouter.get(
  '/:id',
  validate({ params: productIdParamSchema }),
  productsController.getById,
);
adminProductsRouter.post(
  '/',
  validate({ body: createProductSchema }),
  productsController.create,
);
adminProductsRouter.put(
  '/:id',
  validate({ params: productIdParamSchema, body: updateProductSchema }),
  productsController.update,
);
adminProductsRouter.patch(
  '/:id/status',
  validate({ params: productIdParamSchema, body: updateStatusSchema }),
  productsController.updateStatus,
);
adminProductsRouter.patch(
  '/:id/discount',
  validate({ params: productIdParamSchema, body: updateProductDiscountSchema }),
  productsController.updateDiscount,
);
adminProductsRouter.delete(
  '/:id',
  validate({ params: productIdParamSchema }),
  productsController.remove,
);

// Gestión de variantes e inventario por producto
adminProductsRouter.post(
  '/:id/variants',
  validate({ params: productIdParamSchema, body: variantPayloadSchema }),
  productsController.addVariant,
);
adminProductsRouter.put(
  '/:id/variants/:variantId',
  validate({ params: variantParamsSchema, body: variantPayloadSchema }),
  productsController.updateVariant,
);
adminProductsRouter.patch(
  '/:id/variants/:variantId/stock',
  validate({ params: variantParamsSchema, body: updateVariantStockSchema }),
  productsController.updateVariantStock,
);
adminProductsRouter.patch(
  '/:id/variants/:variantId/status',
  validate({ params: variantParamsSchema, body: updateStatusSchema }),
  productsController.updateVariantStatus,
);
adminProductsRouter.delete(
  '/:id/variants/:variantId',
  validate({ params: variantParamsSchema }),
  productsController.removeVariant,
);

// Gestión de galería de imágenes en Cloudflare R2 (HU-09)
adminProductsRouter.post(
  '/:id/images',
  validate({ params: productIdParamSchema }),
  uploadSingleImage,
  productsController.uploadImage,
);
adminProductsRouter.patch(
  '/:id/images/:imageId',
  validate({ params: imageParamsSchema, body: updateProductImageSchema }),
  productsController.updateImageColor,
);
adminProductsRouter.patch(
  '/:id/images/:imageId/primary',
  validate({ params: imageParamsSchema }),
  productsController.setPrimaryImage,
);
adminProductsRouter.delete(
  '/:id/images/:imageId',
  validate({ params: imageParamsSchema }),
  productsController.removeImage,
);

export { adminProductsRouter, publicProductsRouter };
