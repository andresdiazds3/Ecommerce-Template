import { prisma, type DbClient } from '../../shared/db/prisma.js';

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

export class OrdersRepository {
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

  /** Lista paginada de pedidos pertenecientes al usuario autenticado (HU-14). */
  async findByUserId(
    userId: string,
    page: number,
    limit: number,
    db: DbClient = prisma,
  ) {
    const where = { userId };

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
}
