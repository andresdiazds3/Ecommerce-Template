import { Prisma } from '../../generated/prisma/client.js';
import { prisma, type DbClient } from '../../shared/db/prisma.js';
import type {
  RecordWebhookEventInput,
  WebhookOrderRecord,
} from './webhooks.dto.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const webhookOrderSelect = {
  id: true,
  orderNumber: true,
  customerName: true,
  customerEmail: true,
  whatsappPhone: true,
  shippingAddress: true,
  shippingCity: true,
  status: true,
  total: true,
  stockDeducted: true,
  mpPreferenceId: true,
  mpPaymentId: true,
  items: {
    select: {
      variantId: true,
      productName: true,
      variantLabel: true,
      quantity: true,
      lineTotal: true,
    },
  },
} as const;

export class WebhooksRepository {
  /** Ejecuta el procesamiento del webhook dentro de una transacción ACID en PostgreSQL. */
  async withTransaction<T>(
    callback: (tx: DbClient) => Promise<T>,
  ): Promise<T> {
    return prisma.$transaction((tx) => callback(tx));
  }

  /** Consulta rápida de idempotencia en `webhook_events` por llave única `mp_payment_id`. */
  async findEventByKey(idempotencyKey: string, tx: DbClient = prisma) {
    return tx.webhookEvent.findUnique({
      where: { mpPaymentId: idempotencyKey },
      select: { id: true, orderId: true, mpStatus: true },
    });
  }

  /**
   * Registra el evento en `webhook_events`.
   * Si otro worker concurrente insertó la misma llave milisegundos antes (`P2002`),
   * devuelve `null` para tratarlo de forma idempotente sin lanzar 500.
   */
  async createWebhookEvent(
    data: RecordWebhookEventInput,
    tx: DbClient = prisma,
  ): Promise<{ id: string } | null> {
    try {
      return await tx.webhookEvent.create({
        data: {
          mpPaymentId: data.idempotencyKey,
          orderId: data.orderId,
          topic: data.topic,
          mpStatus: data.mpStatus,
          payload: data.payload,
        },
        select: { id: true },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return null;
      }
      throw error;
    }
  }

  /**
   * Localiza la orden interna por `external_reference` (`Order.id` UUID) o, como respaldo,
   * por el ID de orden de Mercado Pago almacenado en `Order.mpPreferenceId`.
   */
  async findOrderForWebhook(
    externalReference: string | null,
    externalOrderId: string,
    tx: DbClient = prisma,
  ): Promise<WebhookOrderRecord | null> {
    if (externalReference && UUID_REGEX.test(externalReference)) {
      const byId = await tx.order.findUnique({
        where: { id: externalReference },
        select: webhookOrderSelect,
      });
      if (byId) return byId;
    }

    return tx.order.findFirst({
      where: { mpPreferenceId: externalOrderId },
      select: webhookOrderSelect,
    });
  }

  /** Descuenta atómicamente stock con condición `stock >= quantity` (respaldada por `CHECK (stock >= 0)`). */
  async reserveVariantStock(
    variantId: string,
    quantity: number,
    tx: DbClient = prisma,
  ): Promise<boolean> {
    const result = await tx.productVariant.updateMany({
      where: {
        id: variantId,
        isActive: true,
        stock: { gte: quantity },
      },
      data: {
        stock: { decrement: quantity },
      },
    });
    return result.count === 1;
  }

  /** Devuelve unidades al stock dentro de la misma transacción (reversión o cancelación). */
  async restoreVariantStock(
    variantId: string,
    quantity: number,
    tx: DbClient = prisma,
  ): Promise<void> {
    await tx.productVariant.updateMany({
      where: { id: variantId },
      data: { stock: { increment: quantity } },
    });
  }

  /**
   * Verifica si alguna de las variantes de una orden fue eliminada o desactivada
   * (variante, producto o categoría) mientras el pago estaba en vuelo (FIX-04).
   */
  async hasInactiveCatalogItems(
    variantIds: string[],
    tx: DbClient = prisma,
    enableCategories = true,
  ): Promise<boolean> {
    if (variantIds.length === 0) return false;
    const uniqueIds = [...new Set(variantIds)];
    const activeCount = await tx.productVariant.count({
      where: {
        id: { in: uniqueIds },
        isActive: true,
        product: {
          isActive: true,
          ...(enableCategories
            ? {
                OR: [{ categoryId: null }, { category: { isActive: true } }],
              }
            : {}),
        },
      },
    });
    return activeCount < uniqueIds.length;
  }

  /** Confirma el pedido como `PAID`, registra `mpPaymentId` y sella `paidAt`. */
  async markOrderPaid(
    orderId: string,
    mpPaymentId: string,
    stockDeducted: boolean,
    tx: DbClient = prisma,
    adminNote?: string,
  ): Promise<void> {
    await tx.order.update({
      where: { id: orderId },
      data: {
        status: 'PAID',
        paidAt: new Date(),
        cancelledAt: null,
        mpPaymentId,
        stockDeducted,
        ...(adminNote !== undefined ? { adminNote } : {}),
      },
    });
  }

  /** Marca el pedido en alerta `PAID_OUT_OF_STOCK` (RF-13) si el pago llegó sin stock disponible. */
  async markOrderPaidOutOfStock(
    orderId: string,
    mpPaymentId: string,
    adminNote: string,
    tx: DbClient = prisma,
  ): Promise<void> {
    await tx.order.update({
      where: { id: orderId },
      data: {
        status: 'PAID_OUT_OF_STOCK',
        paidAt: new Date(),
        mpPaymentId,
        adminNote,
      },
    });
  }

  /** Registra una alerta administrativa sin aprobar el pedido si el monto acreditado no coincide. */
  async recordPaymentMismatchAlert(
    orderId: string,
    adminNote: string,
    tx: DbClient = prisma,
  ): Promise<void> {
    await tx.order.update({
      where: { id: orderId },
      data: { adminNote },
    });
  }

  /**
   * Cancela atómicamente una orden `PENDING` cuando Mercado Pago notifica expiración/cancelación/fallo
   * y restaura su stock reservado únicamente si ganó la transición con `stockDeducted = true`.
   */
  async cancelPendingOrderAndRestoreStock(
    order: WebhookOrderRecord,
    reason: string,
    tx: DbClient = prisma,
  ): Promise<boolean> {
    if (order.stockDeducted) {
      const updated = await tx.order.updateMany({
        where: {
          id: order.id,
          status: 'PENDING',
          mpPaymentId: null,
          stockDeducted: true,
        },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          stockDeducted: false,
          adminNote: reason,
        },
      });

      if (updated.count === 0) return false;

      const restorable = [...order.items]
        .filter(
          (
            item,
          ): item is WebhookOrderRecord['items'][number] & {
            variantId: string;
          } => Boolean(item.variantId),
        )
        .sort((a, b) => a.variantId.localeCompare(b.variantId));

      for (const item of restorable) {
        await this.restoreVariantStock(item.variantId, item.quantity, tx);
      }
      return true;
    }

    const updated = await tx.order.updateMany({
      where: {
        id: order.id,
        status: 'PENDING',
        mpPaymentId: null,
      },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        adminNote: reason,
      },
    });
    return updated.count === 1;
  }
}
