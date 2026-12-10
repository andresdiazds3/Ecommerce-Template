import type { OrderStatus, Prisma } from '../../generated/prisma/client.js';
import { prisma, type DbClient } from '../../shared/db/prisma.js';
import type {
  AdminOrdersQueryDto,
  CatalogDeactivationTarget,
  CreatePendingOrderRecord,
  PendingOrderWithReservation,
} from './orders.dto.js';

/** Campos seguros visibles para el comprador (excluye `adminNote` y datos internos de pasarela). */
const customerOrderSelect = {
  id: true,
  orderNumber: true,
  customerName: true,
  customerEmail: true,
  whatsappPhone: true,
  shippingAddress: true,
  shippingCity: true,
  shippingNotes: true,
  paymentMethod: true,
  status: true,
  subtotal: true,
  discountTotal: true,
  shippingCost: true,
  total: true,
  paidAt: true,
  cancelledAt: true,
  createdAt: true,
  items: {
    select: {
      id: true,
      productName: true,
      variantLabel: true,
      sku: true,
      unitBasePrice: true,
      unitFinalPrice: true,
      quantity: true,
      lineTotal: true,
    },
  },
};

/** Campos administrativos completos (incluye notas internas, stockDeducted y referencias de pasarela). */
const adminOrderSelect = {
  ...customerOrderSelect,
  stockDeducted: true,
  mpPreferenceId: true,
  mpPaymentId: true,
  adminNote: true,
  updatedAt: true,
  user: {
    select: {
      id: true,
      email: true,
      fullName: true,
    },
  },
};

/**
 * Excluye intentos abandonados de Mercado Pago (expirados o reemplazados sin pago acreditado)
 * para evitar ruido en el panel admin, preservando siempre `PAID_OUT_OF_STOCK`, pedidos pagados
 * que luego se cancelaron y pedidos de Transferencia/Contraentrega.
 */
const EXCLUDE_ABANDONED_MP_FOR_ADMIN: Prisma.OrderWhereInput = {
  NOT: {
    paymentMethod: 'MERCADO_PAGO',
    status: 'CANCELLED',
    mpPaymentId: null,
    paidAt: null,
  },
};

/**
 * En `Mis Pedidos` (comprador) oculta tanto intentos abandonados (`CANCELLED`) como sesiones
 * de pago aún abiertas sin acreditar (`PENDING`) de Mercado Pago.
 */
const EXCLUDE_UNPAID_MP_FOR_CUSTOMER: Prisma.OrderWhereInput = {
  NOT: {
    paymentMethod: 'MERCADO_PAGO',
    status: { in: ['PENDING', 'CANCELLED'] },
    mpPaymentId: null,
    paidAt: null,
  },
};

export class OrdersRepository {
  /**
   * Ejecuta un bloque de operaciones dentro de una transacción atómica ACID en PostgreSQL.
   * Mantiene a `OrdersRepository` como único punto de contacto con Prisma (AGENTS.md).
   */
  async withTransaction<T>(
    callback: (tx: DbClient) => Promise<T>,
  ): Promise<T> {
    return prisma.$transaction((tx) => callback(tx));
  }

  /**
   * Consulta en PostgreSQL las variantes solicitadas en el carrito junto con su producto,
   * categoría e imágenes para recalcular precios y validar disponibilidad real en servidor (HU-15).
   */
  async findVariantsForCheckout(
    variantIds: string[],
    tx: DbClient = prisma,
  ) {
    return tx.productVariant.findMany({
      where: {
        id: { in: variantIds },
      },
      select: {
        id: true,
        sku: true,
        color: true,
        size: true,
        attributes: true,
        label: true,
        priceOverride: true,
        applyDiscount: true,
        stock: true,
        isActive: true,
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
            basePrice: true,
            discountPercent: true,
            salePrice: true,
            isOnSale: true,
            isActive: true,
            category: {
              select: {
                id: true,
                isActive: true,
              },
            },
            images: {
              orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
              select: {
                url: true,
                color: true,
                isPrimary: true,
              },
            },
          },
        },
      },
    });
  }

  /**
   * Reserva atómicamente unidades de inventario en PostgreSQL con condición `stock >= quantity`
   * respaldada por `CHECK (stock >= 0)` (AGENTS.md Regla #2).
   *
   * Si dos compradores compiten en el mismo milisegundo por la última unidad (`stock = 1`),
   * el bloqueo a nivel de fila de PostgreSQL garantiza que SOLO UNO obtenga `true`.
   */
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

  /**
   * Busca órdenes `PENDING` previas sin pago acreditado (`mpPaymentId = null`) del mismo comprador
   * junto con sus ítems para liberar su stock instantáneamente si inicia un nuevo intento.
   */
  async findOpenPendingMercadoPagoOrders(
    customerEmail: string,
    userId: string | null,
    tx: DbClient = prisma,
  ): Promise<PendingOrderWithReservation[]> {
    const identityConditions: Prisma.OrderWhereInput[] = [
      { customerEmail: customerEmail.trim().toLowerCase() },
    ];
    if (userId) {
      identityConditions.push({ userId });
    }

    return tx.order.findMany({
      where: {
        status: 'PENDING',
        paymentMethod: 'MERCADO_PAGO',
        mpPaymentId: null,
        OR: identityConditions,
      },
      select: {
        id: true,
        mpPreferenceId: true,
        stockDeducted: true,
        items: {
          select: {
            variantId: true,
            quantity: true,
          },
        },
      },
    });
  }

  /**
   * Busca órdenes `PENDING` de Mercado Pago sin pago acreditado que incluyan una variante,
   * producto o categoría recién desactivada por el administrador (FIX-04).
   */
  async findOpenPendingMercadoPagoOrdersByCatalogTarget(
    target: CatalogDeactivationTarget,
    tx: DbClient = prisma,
  ): Promise<PendingOrderWithReservation[]> {
    const itemFilter: Prisma.OrderItemWhereInput | null = target.variantId
      ? { variantId: target.variantId }
      : target.productId
        ? { variant: { productId: target.productId } }
        : target.categoryId
          ? { variant: { product: { categoryId: target.categoryId } } }
          : null;

    if (!itemFilter) {
      return [];
    }

    return tx.order.findMany({
      where: {
        status: 'PENDING',
        paymentMethod: 'MERCADO_PAGO',
        mpPaymentId: null,
        items: { some: itemFilter },
      },
      select: {
        id: true,
        mpPreferenceId: true,
        stockDeducted: true,
        items: {
          select: {
            variantId: true,
            quantity: true,
          },
        },
      },
      take: 100,
    });
  }

  /**
   * Busca órdenes `PENDING` de Mercado Pago cuya ventana de reserva temporal (`PT10M` + margen)
   * ya venció sin recibir pago, para anularlas y devolver su inventario automáticamente.
   */
  async findExpiredPendingMercadoPagoOrders(
    cutoffDate: Date,
    tx: DbClient = prisma,
  ): Promise<PendingOrderWithReservation[]> {
    return tx.order.findMany({
      where: {
        status: 'PENDING',
        paymentMethod: 'MERCADO_PAGO',
        mpPaymentId: null,
        createdAt: { lte: cutoffDate },
      },
      select: {
        id: true,
        mpPreferenceId: true,
        stockDeducted: true,
        items: {
          select: {
            variantId: true,
            quantity: true,
          },
        },
      },
      take: 50,
    });
  }

  /**
   * Cancela atómicamente una orden `PENDING` sin pago acreditado y, SOLO si la transición ganó
   * con `stockDeducted = true`, devuelve sus unidades al stock.
   *
   * Esta guarda atómica impide doble devolución de stock incluso si dos limpiadores concurrentes
   * o un reintento del usuario compiten al mismo milisegundo, y jamás pisa una orden ya `PAID`.
   */
  async cancelPendingOrderAndRestoreStock(
    order: PendingOrderWithReservation,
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

      if (updated.count === 0) {
        return false;
      }

      // Orden determinístico por variantId para prevenir deadlocks al restaurar múltiples ítems
      const restorableItems = [...order.items]
        .filter((item): item is { variantId: string; quantity: number } =>
          Boolean(item.variantId),
        )
        .sort((a, b) => a.variantId.localeCompare(b.variantId));

      for (const item of restorableItems) {
        await tx.productVariant.updateMany({
          where: { id: item.variantId },
          data: { stock: { increment: item.quantity } },
        });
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

  /**
   * Persiste una orden en estado `PENDING` (con `stockDeducted = true` en reserva temporal)
   * junto con el snapshot inmutable de sus líneas (`OrderItem[]`) en COP enteros.
   */
  async createPendingOrder(
    data: CreatePendingOrderRecord,
    tx: DbClient = prisma,
  ) {
    return tx.order.create({
      data: {
        orderNumber: data.orderNumber,
        userId: data.userId,
        customerName: data.customerName,
        customerEmail: data.customerEmail,
        whatsappPhone: data.whatsappPhone,
        shippingAddress: data.shippingAddress,
        shippingCity: data.shippingCity,
        shippingNotes: data.shippingNotes,
        paymentMethod: data.paymentMethod,
        status: data.status ?? 'PENDING',
        subtotal: data.subtotal,
        discountTotal: data.discountTotal,
        shippingCost: data.shippingCost,
        total: data.total,
        stockDeducted: data.stockDeducted,
        items: {
          create: data.items,
        },
      },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        total: true,
        createdAt: true,
      },
    });
  }

  /**
   * Registra el identificador externo de sesión de pago de Mercado Pago (`ORD...` de Orders API)
   * en la columna `mpPreferenceId` para trazabilidad y auditoría sin alterar el esquema congelado.
   */
  async attachExternalCheckoutSession(
    orderId: string,
    externalOrderId: string,
    tx: DbClient = prisma,
  ): Promise<void> {
    await tx.order.update({
      where: { id: orderId },
      data: { mpPreferenceId: externalOrderId },
    });
  }

  /**
   * Vincula compras previas realizadas como invitado con el mismo correo normalizado (HU-14).
   * Es idempotente: solo actualiza órdenes cuyo `userId` aún sea `null`.
   */
  async linkGuestOrdersByEmail(
    userId: string,
    email: string,
    db: DbClient = prisma,
  ): Promise<number> {
    const normalizedEmail = email.trim().toLowerCase();
    const result = await db.order.updateMany({
      where: {
        userId: null,
        customerEmail: normalizedEmail,
      },
      data: { userId },
    });
    return result.count;
  }

  /**
   * Purga físicamente intentos abandonados de Mercado Pago (`CANCELLED` sin pago acreditado)
   * con más de 72 h de antigüedad para mantener la tabla `orders` limpia sin afectar webhooks tardíos.
   */
  async purgeStaleAbandonedMercadoPagoOrders(
    cutoffDate: Date,
    tx: DbClient = prisma,
  ): Promise<number> {
    const result = await tx.order.deleteMany({
      where: {
        paymentMethod: 'MERCADO_PAGO',
        status: 'CANCELLED',
        mpPaymentId: null,
        paidAt: null,
        updatedAt: { lte: cutoffDate },
      },
    });
    return result.count;
  }

  /** Lista paginada de pedidos pertenecientes al usuario autenticado (HU-14). */
  async findByUserId(
    userId: string,
    page: number,
    limit: number,
    db: DbClient = prisma,
  ) {
    const where: Prisma.OrderWhereInput = {
      userId,
      ...EXCLUDE_UNPAID_MP_FOR_CUSTOMER,
    };

    const [items, total] = await Promise.all([
      db.order.findMany({
        where,
        select: customerOrderSelect,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.order.count({ where }),
    ]);

    return { items, total };
  }

  /** Obtiene un pedido verificando estrictamente la propiedad del usuario (anti-IDOR). */
  async findByIdForUser(
    orderId: string,
    userId: string,
    db: DbClient = prisma,
  ) {
    return db.order.findFirst({
      where: {
        id: orderId,
        userId,
      },
      select: customerOrderSelect,
    });
  }

  /** Lista paginada y filtrable de todos los pedidos para el panel administrativo (HU-20). */
  async findAllForAdmin(
    query: AdminOrdersQueryDto,
    db: DbClient = prisma,
  ) {
    const where: Prisma.OrderWhereInput = {
      ...EXCLUDE_ABANDONED_MP_FOR_ADMIN,
    };

    if (query.status) {
      where.status = query.status;
    }
    if (query.paymentMethod) {
      where.paymentMethod = query.paymentMethod;
    }
    if (query.search) {
      const term = query.search;
      where.OR = [
        { orderNumber: { contains: term, mode: 'insensitive' } },
        { customerName: { contains: term, mode: 'insensitive' } },
        { customerEmail: { contains: term, mode: 'insensitive' } },
        { whatsappPhone: { contains: term, mode: 'insensitive' } },
        { shippingCity: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      db.order.findMany({
        where,
        select: adminOrderSelect,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      db.order.count({ where }),
    ]);

    return { items, total };
  }

  /** Conteos agrupados por estado para tarjetas KPI rápidas en `/admin/pedidos`. */
  async getAdminStatusCounts(db: DbClient = prisma) {
    return db.order.groupBy({
      by: ['status'],
      where: EXCLUDE_ABANDONED_MP_FOR_ADMIN,
      _count: { _all: true },
    });
  }

  /** Obtiene el detalle completo de un pedido para admin, incluyendo auditoría de webhooks. */
  async findByIdForAdmin(orderId: string, db: DbClient = prisma) {
    return db.order.findUnique({
      where: { id: orderId },
      select: {
        ...adminOrderSelect,
        webhookEvents: {
          orderBy: { processedAt: 'desc' },
          take: 10,
          select: {
            id: true,
            topic: true,
            mpStatus: true,
            processedAt: true,
          },
        },
      },
    });
  }

  /**
   * Consulta interna mínima para validar y ejecutar transiciones administrativas ACID (HU-22).
   */
  async findOrderForAdminTransition(orderId: string, tx: DbClient = prisma) {
    return tx.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        paymentMethod: true,
        stockDeducted: true,
        mpPreferenceId: true,
        paidAt: true,
        items: {
          select: {
            variantId: true,
            quantity: true,
          },
        },
      },
    });
  }

  /**
   * Aplica atómicamente una transición de estado administrativa (HU-22):
   * - Usa guarda optimista sobre `status` (y `stockDeducted` al cancelar) para impedir
   *   doble devolución de inventario o carreras concurrentes.
   * - Si el nuevo estado es `CANCELLED` y `stockDeducted === true`, restaura las unidades
   *   ordenadas por `variantId` dentro de la misma transacción ACID.
   */
  async transitionAdminOrderStatus(
    params: {
      orderId: string;
      expectedStatus: OrderStatus;
      nextStatus: OrderStatus;
      expectedStockDeducted: boolean;
      shouldSetPaidAt: boolean;
      adminNote?: string | null;
      items: Array<{ variantId: string | null; quantity: number }>;
    },
    tx: DbClient = prisma,
  ): Promise<boolean> {
    const isCancelling = params.nextStatus === 'CANCELLED';

    const updated = await tx.order.updateMany({
      where: {
        id: params.orderId,
        status: params.expectedStatus,
        ...(isCancelling
          ? { stockDeducted: params.expectedStockDeducted }
          : {}),
      },
      data: {
        status: params.nextStatus,
        ...(params.shouldSetPaidAt ? { paidAt: new Date() } : {}),
        ...(isCancelling
          ? { cancelledAt: new Date(), stockDeducted: false }
          : {}),
        ...(params.adminNote !== undefined
          ? { adminNote: params.adminNote }
          : {}),
      },
    });

    if (updated.count !== 1) {
      return false;
    }

    if (isCancelling && params.expectedStockDeducted) {
      const restorableItems = [...params.items]
        .filter((item): item is { variantId: string; quantity: number } =>
          Boolean(item.variantId),
        )
        .sort((a, b) => a.variantId.localeCompare(b.variantId));

      for (const item of restorableItems) {
        await tx.productVariant.updateMany({
          where: { id: item.variantId },
          data: { stock: { increment: item.quantity } },
        });
      }
    }

    return true;
  }
}
