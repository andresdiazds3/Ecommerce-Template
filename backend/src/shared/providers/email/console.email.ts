import { env } from '../../../config/env.js';
import { sanitizeForLog } from '../../utils/logSanitizer.js';
import type {
  AdminNewOrderEmailData,
  IEmailProvider,
  OrderEmailData,
} from './email.interface.js';

/**
 * Implementación de desarrollo para correos transaccionales.
 * Solo imprime en `development`, sanitiza entradas contra CWE-117 y evita interpolar `process.env`.
 */
export class ConsoleEmailProvider implements IEmailProvider {
  async sendVerificationOtp(
    to: string,
    fullName: string,
    otp: string,
  ): Promise<void> {
    if (env.NODE_ENV !== 'development') return;
    console.info(
      `[EMAIL:VERIFY_OTP] Para: ${sanitizeForLog(to, 120)} (${sanitizeForLog(fullName, 80)}) | Código OTP (15 min): ${sanitizeForLog(otp, 16)}`,
    );
  }

  async sendPasswordReset(
    to: string,
    fullName: string,
    resetUrl: string,
  ): Promise<void> {
    if (env.NODE_ENV !== 'development') return;
    const token = new URL(resetUrl).searchParams.get('token') ?? '';
    console.info(
      `[EMAIL:RESET_PASSWORD] Para: ${sanitizeForLog(to, 120)} (${sanitizeForLog(fullName, 80)}) | Abre: /reset-password?token=${sanitizeForLog(token, 128)}`,
    );
  }

  async sendOrderConfirmation(to: string, data: OrderEmailData): Promise<void> {
    if (env.NODE_ENV !== 'development') return;
    console.info(
      `[EMAIL:ORDER_CONFIRMATION] Para: ${sanitizeForLog(to, 120)} | Orden: ${sanitizeForLog(data.orderNumber, 40)} | Método: ${sanitizeForLog(data.paymentMethod, 24)} | Total: $${data.total} COP`,
    );
  }

  async sendAdminNewOrderNotification(
    to: string,
    data: AdminNewOrderEmailData,
  ): Promise<void> {
    if (env.NODE_ENV !== 'development') return;
    console.info(
      `[EMAIL:ADMIN_NEW_ORDER] Para: ${sanitizeForLog(to, 120)} | Orden: ${sanitizeForLog(data.orderNumber, 40)} | Estado: ${sanitizeForLog(data.status, 24)} | Total: $${data.total} COP`,
    );
  }
}
