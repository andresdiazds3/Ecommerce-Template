import type { IEmailProvider, OrderEmailData } from './email.interface.js';

/**
 * Implementación de desarrollo que imprime los correos en consola.
 * Se reemplazará por el proveedor productivo (Resend/SMTP) en el container.
 */
export class ConsoleEmailProvider implements IEmailProvider {
  async sendVerificationOtp(
    to: string,
    fullName: string,
    otp: string,
  ): Promise<void> {
    console.log(
      `[EMAIL:VERIFY_OTP] Para: ${to} (${fullName}) | Código OTP (15 min): ${otp}`,
    );
  }

  async sendPasswordReset(
    to: string,
    fullName: string,
    resetUrl: string,
  ): Promise<void> {
    console.log(
      `[EMAIL:RESET_PASSWORD] Para: ${to} (${fullName}) | Enlace (30 min): ${resetUrl}`,
    );
  }

  async sendOrderConfirmation(to: string, data: OrderEmailData): Promise<void> {
    console.log(
      `[EMAIL:ORDER_CONFIRMATION] Para: ${to} | Orden: ${data.orderNumber} | Total: $${data.total} COP`,
    );
  }
}
