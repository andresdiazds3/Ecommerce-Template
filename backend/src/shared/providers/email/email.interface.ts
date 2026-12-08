export type OrderEmailPaymentMethod =
  | 'MERCADO_PAGO'
  | 'BANK_TRANSFER'
  | 'CASH_ON_DELIVERY';

export interface OrderEmailItem {
  productName: string;
  variantLabel: string;
  quantity: number;
  lineTotal: number;
}

export interface OrderEmailData {
  orderNumber: string;
  customerName: string;
  paymentMethod: OrderEmailPaymentMethod;
  total: number;
  items: OrderEmailItem[];
  /** Mensaje personalizado opcional configurado por el comercio (Transferencia / Contraentrega). */
  customMessage?: string | null;
  /** Nombre comercial vigente de la tienda (si se omite, el provider usa `STORE_NAME`). */
  storeName?: string;
}

export interface AdminNewOrderEmailData {
  orderNumber: string;
  status: string;
  paymentMethod: OrderEmailPaymentMethod;
  customerName: string;
  customerEmail: string;
  whatsappPhone: string;
  shippingCity: string;
  shippingAddress: string;
  total: number;
  items: OrderEmailItem[];
  storeName?: string;
}

/**
 * Contrato desacoplado para proveedores de correo transaccional (RF-21).
 * Permite cambiar entre consola local y Amazon SES v2 sin alterar los servicios de negocio.
 */
export interface IEmailProvider {
  sendVerificationOtp(to: string, fullName: string, otp: string): Promise<void>;
  sendPasswordReset(to: string, fullName: string, resetUrl: string): Promise<void>;
  sendOrderConfirmation(to: string, data: OrderEmailData): Promise<void>;
  sendAdminNewOrderNotification(
    to: string,
    data: AdminNewOrderEmailData,
  ): Promise<void>;
}
