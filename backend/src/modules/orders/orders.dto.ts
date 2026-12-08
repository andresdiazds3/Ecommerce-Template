import { z } from 'zod';
import type { OrderStatus, PaymentMethod } from '../../generated/prisma/client.js';

export const myOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const adminOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(15),
  status: z
    .enum([
      'PENDING',
      'PENDING_TRANSFER',
      'PAID',
      'PAID_OUT_OF_STOCK',
      'PREPARING',
      'SHIPPED',
      'DELIVERED',
      'CANCELLED',
    ])
    .optional(),
  paymentMethod: z
    .enum(['MERCADO_PAGO', 'BANK_TRANSFER', 'CASH_ON_DELIVERY'])
    .optional(),
  search: z
    .string()
    .transform((val) => cleanSingleLineText(val))
    .pipe(z.string().max(120))
    .optional(),
});

export const orderIdParamSchema = z.object({
  id: z.string().uuid('ID de pedido inválido'),
});

/** DTO para actualizar el estado logístico/pago o cancelar un pedido desde `/admin/pedidos` (HU-22). */
export const updateAdminOrderStatusSchema = z.object({
  status: z.enum([
    'PAID',
    'PREPARING',
    'SHIPPED',
    'DELIVERED',
    'CANCELLED',
  ]),
  adminNote: z
    .preprocess(
      (val) => {
        if (typeof val !== 'string') return undefined;
        const cleaned = cleanSingleLineText(val);
        return cleaned.length > 0 ? cleaned : null;
      },
      z
        .string()
        .max(500, 'La nota interna no puede superar 500 caracteres')
        .nullable()
        .optional(),
    ),
});

/**
 * Elimina caracteres de control ASCII/Unicode invisibles (`0x00-0x1F`, `0x7F-0x9F`)
 * y normaliza espacios antes de validar campos de texto libre.
 */
export function cleanSingleLineText(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    const isControl =
      (code >= 0x00 && code <= 0x1f) || (code >= 0x7f && code <= 0x9f);
    out += isControl ? ' ' : raw[i];
  }
  return out.replace(/\s+/g, ' ').trim();
}

/**
 * Normaliza un número de WhatsApp para Colombia e internacional a solo dígitos (E.164 sin `+`).
 * Ejemplo: `"+57 300 123-4567"` o `"3001234567"` -> `"573001234567"`.
 * Deja el teléfono listo para enlaces `https://wa.me/{whatsappPhone}` (HU-19 / HU-21).
 */
export function normalizeWhatsappPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('3')) {
    return `57${digits}`;
  }
  return digits;
}

/**
 * Cabecera opcional `Idempotency-Key` enviada por el frontend para proteger contra
 * múltiples clics seguidos o reintentos automáticos de red en conexiones móviles lentas.
 */
export const idempotencyKeyHeaderSchema = z
  .string()
  .trim()
  .regex(
    /^[a-zA-Z0-9._:-]{8,128}$/,
    'Cabecera Idempotency-Key inválida (usa 8-128 caracteres alfanuméricos)',
  )
  .optional();

/**
 * Línea de entrada del carrito hacia el servidor.
 *
 * Regla de seguridad (AGENTS.md #1): El cliente JAMÁS envía precios, descuentos ni subtotales;
 * cualquier propiedad adicional es descartada automáticamente por Zod y el backend consulta
 * los valores reales en PostgreSQL.
 */
export const checkoutItemInputSchema = z.object({
  variantId: z.string().uuid('ID de variante inválido'),
  quantity: z
    .number()
    .int('La cantidad debe ser un número entero')
    .min(1, 'La cantidad mínima por producto es 1')
    .max(99, 'Máximo 99 unidades por variante'),
});

/**
 * Lista validada de ítems del carrito.
 * Rechaza `variantId` duplicados en el mismo payload para evitar que una petición
 * maliciosa divida una variante en múltiples filas y eluda el control `stock >= quantity`.
 */
export const checkoutItemsArraySchema = z
  .array(checkoutItemInputSchema)
  .min(1, 'Tu carrito debe contener al menos un producto')
  .max(50, 'Máximo 50 referencias distintas por pedido')
  .superRefine((items, ctx) => {
    const seen = new Set<string>();
    items.forEach((item, index) => {
      if (seen.has(item.variantId)) {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'variantId'],
          message:
            'No se permiten variantes duplicadas en el checkout; consolida la cantidad en una sola línea.',
        });
      }
      seen.add(item.variantId);
    });
  });

/** DTO para cotizar totales, descuentos, envío por ciudad y disponibilidad 100% en el servidor (`POST /api/checkout/quote`). */
export const checkoutQuoteSchema = z.object({
  items: checkoutItemsArraySchema,
  shippingCity: z
    .string()
    .transform(cleanSingleLineText)
    .pipe(z.string().max(80))
    .optional(),
});

/** DTO para iniciar el checkout server-side con Mercado Pago Orders API (`POST /api/checkout/mercadopago`). */
export const createMercadoPagoCheckoutSchema = z.object({
  customerName: z
    .string()
    .transform(cleanSingleLineText)
    .pipe(
      z
        .string()
        .min(3, 'Ingresa tu nombre completo (mínimo 3 caracteres)')
        .max(120, 'El nombre no puede superar 120 caracteres'),
    ),
  customerEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email('Ingresa un correo electrónico válido')
    .max(160, 'El correo no puede superar 160 caracteres'),
  whatsappPhone: z
    .string()
    .trim()
    .min(7, 'Ingresa un número de WhatsApp válido')
    .max(25, 'El número de WhatsApp es demasiado largo')
    .transform(normalizeWhatsappPhone)
    .refine(
      (digits) => /^\d{10,15}$/.test(digits),
      'Ingresa un número de celular/WhatsApp válido (ej. 300 123 4567 o +57 300 123 4567)',
    ),
  shippingAddress: z
    .string()
    .transform(cleanSingleLineText)
    .pipe(
      z
        .string()
        .min(6, 'Ingresa una dirección de entrega válida (mínimo 6 caracteres)')
        .max(220, 'La dirección no puede superar 220 caracteres'),
    ),
  shippingCity: z
    .string()
    .transform(cleanSingleLineText)
    .pipe(
      z
        .string()
        .min(2, 'Ingresa la ciudad o municipio de entrega')
        .max(80, 'La ciudad no puede superar 80 caracteres'),
    ),
  shippingNotes: z.preprocess(
    (val) => {
      if (typeof val !== 'string') return null;
      const cleaned = cleanSingleLineText(val);
      return cleaned.length > 0 ? cleaned : null;
    },
    z
      .string()
      .max(300, 'Las notas de entrega no pueden superar 300 caracteres')
      .nullable(),
  ),
  items: checkoutItemsArraySchema,
});

export type MyOrdersQueryDto = z.infer<typeof myOrdersQuerySchema>;
export type AdminOrdersQueryDto = z.infer<typeof adminOrdersQuerySchema>;
export type UpdateAdminOrderStatusDto = z.infer<
  typeof updateAdminOrderStatusSchema
>;
export type CheckoutItemInputDto = z.infer<typeof checkoutItemInputSchema>;
export type CheckoutQuoteDto = z.infer<typeof checkoutQuoteSchema>;
export type CreateMercadoPagoCheckoutDto = z.infer<
  typeof createMercadoPagoCheckoutSchema
>;

// ==========================================
// Tipos de dominio y persistencia del módulo Orders
// ==========================================

export interface ShippingPricingConfig {
  flatRateCop: number;
  freeThresholdCop: number;
  reservationTtlMs?: number;
}

export interface EvaluatedCheckoutItem {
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

export interface CheckoutSummary {
  itemCount: number;
  subtotal: number;
  discountTotal: number;
  subtotalFinal: number;
  shippingCost: number;
  freeShippingThreshold: number;
  freeShippingRemaining: number;
  appliedShippingZone: 'FREE_ALL' | 'FREE_THRESHOLD' | 'LOCAL' | 'NATIONAL' | 'FLAT';
  total: number;
}

export interface CheckoutQuoteResult {
  items: EvaluatedCheckoutItem[];
  summary: CheckoutSummary;
  trackInventory: boolean;
}

/** Tope máximo por línea cuando la tienda opera sin control de inventario (`trackInventory = false`). */
export const UNTRACKED_STOCK_CAP = 99;

export interface CatalogDeactivationTarget {
  variantId?: string;
  productId?: string;
  categoryId?: string;
}

export interface PendingCheckoutCanceller {
  cancelPendingCheckoutsForCatalogTarget(
    target: CatalogDeactivationTarget,
    reason: string,
  ): Promise<number>;
}

export interface CreateMercadoPagoCheckoutResult {
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
  mpOrderId: string;
  checkoutUrl: string;
  summary: CheckoutSummary;
}

export interface CachedCheckoutResponse {
  expiresAt: number;
  result: CreateMercadoPagoCheckoutResult;
}

export interface CreateDirectCheckoutResult {
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: 'BANK_TRANSFER' | 'CASH_ON_DELIVERY';
  customerName: string;
  whatsappPhone: string;
  summary: CheckoutSummary;
}

export type CreateBankTransferCheckoutResult = CreateDirectCheckoutResult;

export interface CachedDirectCheckoutResponse {
  expiresAt: number;
  result: CreateDirectCheckoutResult;
}

export interface CreateOrderItemSnapshot {
  variantId: string;
  productName: string;
  variantLabel: string;
  sku: string;
  unitBasePrice: number;
  unitFinalPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface CreatePendingOrderRecord {
  orderNumber: string;
  userId: string | null;
  customerName: string;
  customerEmail: string;
  whatsappPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingNotes: string | null;
  paymentMethod: PaymentMethod;
  status?: 'PENDING' | 'PENDING_TRANSFER';
  subtotal: number;
  discountTotal: number;
  shippingCost: number;
  total: number;
  stockDeducted: boolean;
  items: CreateOrderItemSnapshot[];
}

export interface PendingOrderWithReservation {
  id: string;
  mpPreferenceId: string | null;
  stockDeducted: boolean;
  items: Array<{
    variantId: string | null;
    quantity: number;
  }>;
}

export interface AdminOrdersSummaryCounts {
  all: number;
  pendingTransfer: number;
  paid: number;
  paidOutOfStock: number;
  preparing: number;
  shipped: number;
}
