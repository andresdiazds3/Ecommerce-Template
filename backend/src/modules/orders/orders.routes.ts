import { Router } from 'express';
import { authenticate } from '../../shared/middlewares/auth.middleware.js';
import { apiRateLimiter } from '../../shared/middlewares/rateLimit.middleware.js';
import { requireVerifiedEmail } from '../../shared/middlewares/role.middleware.js';
import { validate } from '../../shared/middlewares/validate.middleware.js';
import { ordersController } from './orders.container.js';
import { myOrdersQuerySchema, orderIdParamSchema } from './orders.dto.js';

/**
 * Rutas privadas del portal `Mis Pedidos` (`/api/orders`).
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

export { customerOrdersRouter };
