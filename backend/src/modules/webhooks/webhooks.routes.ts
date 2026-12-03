import { Router } from 'express';
import { webhookRateLimiter } from '../../shared/middlewares/rateLimit.middleware.js';
import { webhooksController } from './webhooks.container.js';

/**
 * Rutas públicas de recepción de Webhooks externos (`/api/webhooks`).
 * La autenticidad se valida estrictamente mediante firma HMAC-SHA256 (`x-signature`).
 */
const webhooksRouter = Router();

webhooksRouter.post(
  '/mercadopago',
  webhookRateLimiter,
  webhooksController.handleMercadoPago,
);

export { webhooksRouter };
