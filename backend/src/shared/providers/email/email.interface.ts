export interface OrderEmailItem {
  productName: string;
  variantLabel: string;
  quantity: number;
  lineTotal: number;
}

export interface OrderEmailData {
  orderNumber: string;
  customerName: string;
  paymentMethod: 'MERCADO_PAGO' | 'BANK_TRANSFER';
  total: number;
  items: OrderEmailItem[];
}

/**
 * Contrato desacoplado para proveedores de correo transaccional (RF-21).
 * Permite cambiar entre consola local, Resend, SMTP o Brevo sin alterar los servicios.
 */
export interface IEmailProvider {
  sendVerificationOtp(to: string, fullName: string, otp: string): Promise<void>;
  sendPasswordReset(to: string, fullName: string, resetUrl: string): Promise<void>;
  sendOrderConfirmation(to: string, data: OrderEmailData): Promise<void>;
}
