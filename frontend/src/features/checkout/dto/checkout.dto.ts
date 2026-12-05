import { z } from 'zod';

/**
 * Validación en cliente del formulario de contacto y envío en Checkout (HU-15).
 * Espeja las restricciones de `createMercadoPagoCheckoutSchema` en el backend para dar
 * retroalimentación inmediata campo por campo antes de enviar la solicitud HTTP.
 */
export const checkoutFormSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(3, 'Ingresa tu nombre completo (mínimo 3 caracteres)')
    .max(120, 'El nombre no puede superar 120 caracteres'),
  customerEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email('Ingresa un correo electrónico válido')
    .max(160, 'El correo no puede superar 160 caracteres'),
  whatsappPhone: z
    .string()
    .trim()
    .min(7, 'Ingresa tu número de celular o WhatsApp')
    .max(25, 'El número es demasiado largo')
    .refine((val) => {
      const digits = val.replace(/\D/g, '');
      return digits.length >= 10 && digits.length <= 15;
    }, 'Ingresa un número válido de 10 a 15 dígitos (ej. 300 123 4567)'),
  shippingAddress: z
    .string()
    .trim()
    .min(6, 'Ingresa la dirección completa de entrega')
    .max(220, 'La dirección no puede superar 220 caracteres'),
  shippingCity: z
    .string()
    .trim()
    .min(2, 'Ingresa la ciudad o municipio')
    .max(80, 'La ciudad no puede superar 80 caracteres'),
  shippingNotes: z
    .string()
    .trim()
    .max(300, 'Las indicaciones adicionales no pueden superar 300 caracteres'),
});

export type CheckoutFormValues = z.infer<typeof checkoutFormSchema>;

export interface CheckoutItemInput {
  variantId: string;
  quantity: number;
}

export interface ServerEvaluatedItem {
  variantId: string;
  productId: string;
  productSlug: string;
  productName: string;
  variantLabel: string;
  sku: string;
  imageUrl: string | null;
  unitBasePrice: number;
  unitFinalPrice: number;
  discountPercent: number;
  hasActiveDiscount: boolean;
  availableStock: number;
  quantity: number;
  lineBaseTotal: number;
  lineTotal: number;
}

export interface ServerCheckoutSummary {
  itemCount: number;
  subtotal: number;
  discountTotal: number;
  subtotalFinal: number;
  shippingCost: number;
  freeShippingThreshold: number;
  freeShippingRemaining: number;
  appliedShippingZone?: 'FREE_ALL' | 'FREE_THRESHOLD' | 'LOCAL' | 'NATIONAL' | 'FLAT';
  total: number;
}

export interface CheckoutQuoteResponse {
  items: ServerEvaluatedItem[];
  summary: ServerCheckoutSummary;
  trackInventory?: boolean;
}

export interface CreateMercadoPagoCheckoutPayload {
  customerName: string;
  customerEmail: string;
  whatsappPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingNotes?: string | null;
  items: CheckoutItemInput[];
}

export interface CreateMercadoPagoCheckoutResponse {
  orderId: string;
  orderNumber: string;
  status: string;
  /** ID de la orden emitida en Mercado Pago Orders API (`ORD...`). */
  mpOrderId: string;
  /** URL segura de redirección a Mercado Pago Checkout Pro (`checkout_url`). */
  checkoutUrl: string;
  summary: ServerCheckoutSummary;
}

export interface CreateBankTransferCheckoutResponse {
  orderId: string;
  orderNumber: string;
  status: string;
  paymentMethod: 'BANK_TRANSFER' | 'CASH_ON_DELIVERY';
  customerName: string;
  whatsappPhone: string;
  summary: ServerCheckoutSummary;
}
