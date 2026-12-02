import { env } from '../../../config/env.js';
import type { IEmailProvider, OrderEmailData } from './email.interface.js';

/**
 * Implementación de desarrollo para correos transaccionales.
 * Solo imprime en `development` y evita interpolar variables de `process.env`.
 */
export class ConsoleEmailProvider implements IEmailProvider {
  async sendVerificationOtp(
    to: string,
    fullName: string,
    otp: string,
  ): Promise<void> {
    if (env.NODE_ENV !== 'development') return;
    console.info(
      `[EMAIL:VERIFY_OTP] Para: ${to} (${fullName}) | Código OTP (15 min): ${otp}`,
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
      `[EMAIL:RESET_PASSWORD] Para: ${to} (${fullName}) | Abre: /reset-password?token=${token}`,
    );
  }

  async sendOrderConfirmation(to: string, data: OrderEmailData): Promise<void> {
    if (env.NODE_ENV !== 'development') return;
    console.info(
      `[EMAIL:ORDER_CONFIRMATION] Para: ${to} | Orden: ${data.orderNumber} | Total: $${data.total} COP`,
    );
  }
}
