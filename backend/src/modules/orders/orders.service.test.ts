import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrdersRepository } from './orders.repository.js';
import { OrdersService } from './orders.service.js';

function buildOrder(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'ord-1',
    orderNumber: 'HZ-2026-0001',
    customerName: 'Laura Gómez',
    customerEmail: 'laura@ejemplo.co',
    whatsappPhone: '573001234567',
    shippingAddress: 'Calle 10 # 20-30',
    shippingCity: 'Medellín',
    shippingNotes: null,
    paymentMethod: 'MERCADO_PAGO',
    status: 'PAID',
    subtotal: 85000,
    discountTotal: 12750,
    shippingCost: 15000,
    total: 87250,
    paidAt: new Date('2026-12-01T15:00:00Z'),
    cancelledAt: null,
    createdAt: new Date('2026-12-01T14:55:00Z'),
    items: [
      {
        id: 'item-1',
        productName: 'Camiseta Esencial Algodón',
        variantLabel: 'Negro / M',
        sku: 'CAM-NEG-M',
        unitBasePrice: 85000,
        unitFinalPrice: 72250,
        quantity: 1,
        lineTotal: 72250,
      },
    ],
    ...overrides,
  };
}

describe('OrdersService — Mis Pedidos (HU-14)', () => {
  let ordersRepo: Record<keyof OrdersRepository, ReturnType<typeof vi.fn>>;
  let service: OrdersService;

  beforeEach(() => {
    ordersRepo = {
      linkGuestOrdersByEmail: vi.fn().mockResolvedValue(0),
      findByUserId: vi.fn(),
      findByIdForUser: vi.fn(),
    };

    service = new OrdersService(ordersRepo as unknown as OrdersRepository);
  });

  it('vincula compras previas de invitado por correo y lista pedidos paginados del comprador', async () => {
    const order = buildOrder();
    ordersRepo.linkGuestOrdersByEmail.mockResolvedValueOnce(2);
    ordersRepo.findByUserId.mockResolvedValueOnce({
      items: [order],
      total: 12,
    });

    const result = await service.listMyOrders('user-1', 'laura@ejemplo.co', {
      page: 1,
      limit: 10,
    });

    expect(ordersRepo.linkGuestOrdersByEmail).toHaveBeenCalledWith(
      'user-1',
      'laura@ejemplo.co',
    );
    expect(ordersRepo.findByUserId).toHaveBeenCalledWith('user-1', 1, 10);
    expect(result.linkedGuestOrders).toBe(2);
    expect(result.orders).toHaveLength(1);
    expect(result.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 12,
      totalPages: 2,
    });
  });

  it('devuelve el detalle de un pedido perteneciente al usuario autenticado', async () => {
    const order = buildOrder();
    ordersRepo.findByIdForUser.mockResolvedValueOnce(order);

    const found = await service.getMyOrderById(
      'ord-1',
      'user-1',
      'laura@ejemplo.co',
    );

    expect(ordersRepo.linkGuestOrdersByEmail).toHaveBeenCalledWith(
      'user-1',
      'laura@ejemplo.co',
    );
    expect(ordersRepo.findByIdForUser).toHaveBeenCalledWith('ord-1', 'user-1');
    expect(found.orderNumber).toBe('HZ-2026-0001');
  });

  it('rechaza con 404 si el pedido no existe o pertenece a otro usuario (anti-IDOR)', async () => {
    ordersRepo.findByIdForUser.mockResolvedValueOnce(null);

    await expect(
      service.getMyOrderById('ord-ajeno', 'user-1', 'laura@ejemplo.co'),
    ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
  });
});
