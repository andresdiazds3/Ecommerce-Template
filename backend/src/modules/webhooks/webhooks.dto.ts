import { z } from 'zod';
import type { OrderStatus, Prisma } from '../../generated/prisma/client.js';

/**
 * Esquema flexible para el cuerpo JSON enviado por Mercado Pago en webhooks
 * tanto de **Orders API** (`type: "order"`, `data.id: "ORD..."`) como de
 * **Payments API** (`type: "payment"`, `data.id: "123456"`).
 */
export const mercadoPagoWebhookBodySchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    type: z.string().optional(),
    topic: z.string().optional(),
    action: z.string().optional(),
    resource: z.string().optional(),
    live_mode: z.boolean().optional(),
    data: z
      .object({
        id: z.union([z.string(), z.number()]).optional(),
      })
      .optional(),
  })
  .passthrough();

export type MercadoPagoWebhookBody = z.infer<
  typeof mercadoPagoWebhookBodySchema
>;

export interface IncomingMercadoPagoWebhook {
  xSignature?: string;
  xRequestId?: string;
  queryDataId?: string;
  queryTopic?: string;
  body: MercadoPagoWebhookBody;
}

export interface WebhookProcessResult {
  status: 'processed' | 'duplicate' | 'ignored';
  eventKey?: string;
  orderId?: string;
  orderNumber?: string;
  orderStatus?: OrderStatus;
  reason?: string;
}

export interface WebhookOrderRecord {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  whatsappPhone?: string;
  shippingAddress?: string;
  shippingCity?: string;
  status: OrderStatus;
  total: number;
  stockDeducted: boolean;
  mpPreferenceId: string | null;
  mpPaymentId: string | null;
  items: Array<{
    variantId: string | null;
    productName: string;
    variantLabel: string;
    quantity: number;
    lineTotal: number;
  }>;
}

export interface RecordWebhookEventInput {
  idempotencyKey: string;
  orderId: string | null;
  topic: string;
  mpStatus: string;
  payload: Prisma.InputJsonValue;
}
