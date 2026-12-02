import { AppError } from '../../shared/errors/AppError.js';
import type { MyOrdersQueryDto } from './orders.dto.js';
import type { OrdersRepository } from './orders.repository.js';

export class OrdersService {
  constructor(private readonly ordersRepo: OrdersRepository) {}

  /**
   * Lista el historial de pedidos del comprador verificado (HU-14 / RF-09).
   * Ejecuta vinculación idempotente de compras de invitado previas con el mismo correo.
   */
  async listMyOrders(
    userId: string,
    userEmail: string,
    query: MyOrdersQueryDto,
  ) {
    const linkedGuestOrders = await this.ordersRepo.linkGuestOrdersByEmail(
      userId,
      userEmail,
    );
    const { items, total } = await this.ordersRepo.findByUserId(
      userId,
      query.page,
      query.limit,
    );

    return {
      orders: items,
      linkedGuestOrders,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  /** Obtiene el detalle de un pedido propio del usuario (404 si no existe o es de otro usuario). */
  async getMyOrderById(orderId: string, userId: string, userEmail: string) {
    await this.ordersRepo.linkGuestOrdersByEmail(userId, userEmail);
    const order = await this.ordersRepo.findByIdForUser(orderId, userId);

    if (!order) {
      throw AppError.notFound('Pedido no encontrado');
    }

    return order;
  }
}
