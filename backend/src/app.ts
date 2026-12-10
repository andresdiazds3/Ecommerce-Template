import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { corsOrigins, env } from './config/env.js';
import { adminUsersRouter } from './modules/admin-users/admin-users.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import {
  adminCategoriesRouter,
  publicCategoriesRouter,
} from './modules/categories/categories.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { ordersService } from './modules/orders/orders.container.js';
import {
  adminOrdersRouter,
  checkoutRouter,
  customerOrdersRouter,
} from './modules/orders/orders.routes.js';
import {
  adminProductsRouter,
  publicProductsRouter,
} from './modules/products/products.routes.js';
import {
  adminSettingsRouter,
  publicSettingsRouter,
} from './modules/settings/settings.routes.js';
import { webhooksRouter } from './modules/webhooks/webhooks.routes.js';
import {
  errorHandler,
  notFoundHandler,
} from './shared/middlewares/error.middleware.js';
import { createLazyReservationSweepMiddleware } from './shared/middlewares/lazyReservationSweep.middleware.js';

/**
 * Crea y configura la instancia principal de Express.
 * Separada de index.ts para facilitar pruebas unitarias y de integración sin abrir puertos.
 */
export function createApp() {
  const app = express();

  // Confía en el primer proxy (Cloudflare / Railway / Render / Nginx) para IPs y rate limiting
  app.set('trust proxy', 1);

  // Seguridad HTTP y CORS estricto por variable de entorno
  app.use(helmet());
  app.use(
    cors({
      origin: corsOrigins,
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
    }),
  );

  // Parseo de JSON con límite defensivo contra payloads masivos
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));

  // Logging HTTP según entorno
  app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));

  const lazyReservationSweep = createLazyReservationSweepMiddleware(() =>
    ordersService.releaseExpiredMercadoPagoReservations(),
  );

  // Rutas base y módulos de negocio
  app.use('/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/categories', publicCategoriesRouter);
  app.use('/api/products', lazyReservationSweep, publicProductsRouter);
  app.use('/api/settings', publicSettingsRouter);
  app.use('/api/checkout', checkoutRouter);
  app.use('/api/orders', customerOrdersRouter);
  app.use('/api/webhooks', webhooksRouter);
  app.use('/api/admin/users', adminUsersRouter);
  app.use('/api/admin/categories', adminCategoriesRouter);
  app.use('/api/admin/products', adminProductsRouter);
  app.use('/api/admin/orders', adminOrdersRouter);
  app.use('/api/admin/settings', adminSettingsRouter);

  // Manejo de rutas inexistentes y errores centralizados
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
