import { emailProvider } from '../../shared/providers/email/email.factory.js';
import { MercadoPagoPaymentProvider } from '../../shared/providers/payments/mercadopago.payment.js';
import { settingsRepository } from '../settings/settings.container.js';
import { WebhooksController } from './webhooks.controller.js';
import { WebhooksRepository } from './webhooks.repository.js';
import { WebhooksService } from './webhooks.service.js';

const webhooksRepository = new WebhooksRepository();
const paymentProvider = new MercadoPagoPaymentProvider();
const webhooksService = new WebhooksService(
  webhooksRepository,
  paymentProvider,
  emailProvider,
  { settingsRepo: settingsRepository },
);

export const webhooksController = new WebhooksController(webhooksService);
