import { Router } from 'express';
import {
  authenticate,
  optionalAuthenticate,
} from '../../shared/middlewares/auth.middleware.js';
import {
  apiRateLimiter,
  checkoutRateLimiter,
} from '../../shared/middlewares/rateLimit.middleware.js';
import {
  requireRole,
  requireVerifiedEmail,
} from '../../shared/middlewares/role.middleware.js';
import { validate } from '../../shared/middlewares/validate.middleware.js';
import { ordersController } from './orders.container.js';
import {
  adminOrdersQuerySchema,
  checkoutQuoteSchema,
  createMercadoPagoCheckoutSchema,
  myOrdersQuerySchema,
  orderIdParamSchema,
  updateAdminOrderStatusSchema,
} from './orders.dto.js';

/**
 * Rutas públicas/híbridas de Checkout (`/api/checkout` — HU-15).
 * Admiten tanto **Guest Checkout** como usuarios autenticados vía `optionalAuthenticate`.
 */
const checkoutRouter = Router();
checkoutRouter.use(checkoutRateLimiter, optionalAuthenticate);

checkoutRouter.post(
  '/quote',
  validate({ body: checkoutQuoteSchema }),
  ordersController.quoteCheckout,
);
checkoutRouter.post(
  '/mercadopago',
  validate({ body: createMercadoPagoCheckoutSchema }),
  ordersController.createMercadoPagoCheckout,
);
checkoutRouter.post(
  '/bank-transfer',
  validate({ body: createMercadoPagoCheckoutSchema }),
  ordersController.createBankTransferCheckout,
);
checkoutRouter.post(
  '/cash-on-delivery',
  validate({ body: createMercadoPagoCheckoutSchema }),
  ordersController.createCashOnDeliveryCheckout,
);

/**
 * Rutas privadas del portal `Mis Pedidos` (`/api/orders` — HU-14).
 * Exigen JWT válido + correo verificado (`emailVerified = true`) según AGENTS.md / RF-09.
 */
const customerOrdersRouter = Router();
customerOrdersRouter.use(apiRateLimiter, authenticate, requireVerifiedEmail);

customerOrdersRouter.get(
  '/me',
  validate({ query: myOrdersQuerySchema }),
  ordersController.listMyOrders,
);
customerOrdersRouter.get(
  '/me/:id',
  validate({ params: orderIdParamSchema }),
  ordersController.getMyOrderById,
);

/**
 * Rutas administrativas de gestión y filtrado de pedidos (`/api/admin/orders` — HU-20 & HU-21).
 * Protegidas estrictamente con RBAC `ADMIN`.
 */
const adminOrdersRouter = Router();
adminOrdersRouter.use(apiRateLimiter, authenticate, requireRole('ADMIN'));

adminOrdersRouter.get(
  '/',
  validate({ query: adminOrdersQuerySchema }),
  ordersController.listAdminOrders,
);
adminOrdersRouter.get(
  '/:id',
  validate({ params: orderIdParamSchema }),
  ordersController.getAdminOrderById,
);
adminOrdersRouter.patch(
  '/:id/status',
  validate({ params: orderIdParamSchema, body: updateAdminOrderStatusSchema }),
  ordersController.updateAdminOrderStatus,
);

export { adminOrdersRouter, checkoutRouter, customerOrdersRouter };
