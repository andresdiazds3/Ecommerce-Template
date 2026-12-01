import { env } from '../../../config/env.js';
import type { IEmailProvider, OrderEmailData } from './email.interface.js';

/**
 * Implementación de desarrollo para correos transaccionales.
 * Nunca imprime secretos ni enlaces sensibles fuera de `development`.
 */
export class ConsoleEmailProvider implements IEmailProvider {
  async sendVerificationOtp(
    to: string,
    fullName: string,
    otp: string,
  ): Promise<void> {
    if (env.NODE_ENV !== 'development') return;
    console.info(
      `[EMAIL:VERIFY_OTP] Destinatario: ${to} (${fullName}) | Código OTP emitido (${otp.length} dígitos).`,
    );
  }

  async sendPasswordReset(
    to: string,
    fullName: string,
    _resetUrl: string,
  ): Promise<void> {
    if (env.NODE_ENV !== 'development') return;
    console.info(
      `[EMAIL:RESET_PASSWORD] Enlace de recuperación generado para ${to} (${fullName}).`,
    );
  }

  async sendOrderConfirmation(to: string, data: OrderEmailData): Promise<void> {
    if (env.NODE_ENV !== 'development') return;
    console.info(
      `[EMAIL:ORDER_CONFIRMATION] Destinatario: ${to} | Orden: ${data.orderNumber} | Total: $${data.total} COP`,
    );
  }
}
