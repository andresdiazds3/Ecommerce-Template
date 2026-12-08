import { emailProvider } from '../../shared/providers/email/email.factory.js';
import { MercadoPagoPaymentProvider } from '../../shared/providers/payments/mercadopago.payment.js';
import { settingsRepository } from '../settings/settings.container.js';
import { OrdersController } from './orders.controller.js';
import { OrdersRepository } from './orders.repository.js';
import { OrdersService } from './orders.service.js';

const ordersRepository = new OrdersRepository();
const paymentProvider = new MercadoPagoPaymentProvider();
export const ordersService = new OrdersService(
  ordersRepository,
  paymentProvider,
  undefined,
  settingsRepository,
  emailProvider,
);

export const ordersController = new OrdersController(ordersService);
