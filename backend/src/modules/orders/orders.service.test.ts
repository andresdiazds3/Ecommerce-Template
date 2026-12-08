import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../../shared/errors/AppError.js';
import type { IPaymentProvider } from '../../shared/providers/payments/payment.interface.js';
import {
  checkoutQuoteSchema,
  createMercadoPagoCheckoutSchema,
} from './orders.dto.js';
import type { OrdersRepository } from './orders.repository.js';
import { OrdersService, parseIsoDurationToMs } from './orders.service.js';

const VARIANT_ID_1 = '11111111-1111-4111-8111-111111111111';
const VARIANT_ID_2 = '22222222-2222-4222-8222-222222222222';

function buildOrder(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'ord-1',
    orderNumber: 'HZ-20261201-AB12CD34',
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

function buildDbVariant(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: VARIANT_ID_1,
    sku: 'CAM-NEG-M',
    color: 'Negro',
    size: 'M',
    label: 'Negro / M',
    priceOverride: null,
    stock: 10,
    isActive: true,
    product: {
      id: 'prod-1',
      name: 'Camiseta Esencial Algodón',
      slug: 'camiseta-esencial-algodon',
      basePrice: 85000,
      discountPercent: 15,
      salePrice: 72250,
      isOnSale: true,
      isActive: true,
      category: {
        id: 'cat-1',
        isActive: true,
      },
      images: [
        {
          url: 'https://cdn.horizon.co/blanco.webp',
          color: 'Blanco',
          isPrimary: true,
        },
        {
          url: 'https://cdn.horizon.co/negro.webp',
          color: 'Negro',
          isPrimary: false,
        },
      ],
    },
    ...overrides,
  };
}

describe('Orders DTOs y helpers — Validación y seguridad de entrada (HU-15)', () => {
  it('convierte duraciones ISO 8601 a milisegundos correctamente (PT10M = 600.000 ms)', () => {
    expect(parseIsoDurationToMs('PT10M')).toBe(10 * 60 * 1000);
    expect(parseIsoDurationToMs('PT1H')).toBe(60 * 60 * 1000);
    expect(parseIsoDurationToMs('P1D')).toBe(24 * 60 * 60 * 1000);
  });

  it('descarta precios manipulados, limpia caracteres de control invisibles y normaliza WhatsApp (+57)', () => {
    const parsed = createMercadoPagoCheckoutSchema.parse({
      customerName: '  Laura\r\nGómez  ',
      customerEmail: '  LAURA@Ejemplo.CO ',
      whatsappPhone: '300 123-4567',
      shippingAddress: '  Calle 10 # 20-30\tApto 401  ',
      shippingCity: ' Medellín ',
      shippingNotes: ' \r\n ',
      items: [
        {
          variantId: VARIANT_ID_1,
          quantity: 2,
          unitFinalPrice: 1,
          total: 2,
        },
      ],
    });

    expect(parsed.customerName).toBe('Laura Gómez');
    expect(parsed.customerEmail).toBe('laura@ejemplo.co');
    expect(parsed.whatsappPhone).toBe('573001234567');
    expect(parsed.shippingAddress).toBe('Calle 10 # 20-30 Apto 401');
    expect(parsed.shippingNotes).toBeNull();
    expect(parsed.items[0]).toEqual({
      variantId: VARIANT_ID_1,
      quantity: 2,
    });
    expect(
      Object.prototype.hasOwnProperty.call(parsed.items[0], 'unitFinalPrice'),
    ).toBe(false);
  });

  it('rechaza variantes duplicadas en el mismo payload para impedir evasión de límite de stock', () => {
    const result = checkoutQuoteSchema.safeParse({
      items: [
        { variantId: VARIANT_ID_1, quantity: 5 },
        { variantId: VARIANT_ID_1, quantity: 6 },
      ],
    });

    expect(result.success).toBe(false);
  });
});

describe('OrdersService — Mis Pedidos (HU-14) y Reserva Atómica Temporal (HU-15)', () => {
  let ordersRepo: Record<keyof OrdersRepository, ReturnType<typeof vi.fn>>;
  let paymentProvider: {
    createCheckoutSession: ReturnType<typeof vi.fn>;
    cancelCheckoutSession: ReturnType<typeof vi.fn>;
  };
  let service: OrdersService;

  beforeEach(() => {
    ordersRepo = {
      withTransaction: vi.fn(
        async <T>(cb: (tx: unknown) => Promise<T>) => cb({ txMarker: true }),
      ),
      findVariantsForCheckout: vi.fn(),
      reserveVariantStock: vi.fn().mockResolvedValue(true),
      findOpenPendingMercadoPagoOrders: vi.fn().mockResolvedValue([]),
      findOpenPendingMercadoPagoOrdersByCatalogTarget: vi.fn().mockResolvedValue([]),
      findExpiredPendingMercadoPagoOrders: vi.fn().mockResolvedValue([]),
      purgeStaleAbandonedMercadoPagoOrders: vi.fn().mockResolvedValue(0),
      cancelPendingOrderAndRestoreStock: vi.fn().mockResolvedValue(true),
      createPendingOrder: vi.fn(),
      attachExternalCheckoutSession: vi.fn().mockResolvedValue(undefined),
      linkGuestOrdersByEmail: vi.fn().mockResolvedValue(0),
      findByUserId: vi.fn(),
      findByIdForUser: vi.fn(),
      findAllForAdmin: vi.fn(),
      getAdminStatusCounts: vi.fn(),
      findByIdForAdmin: vi.fn(),
      findOrderForAdminTransition: vi.fn(),
      transitionAdminOrderStatus: vi.fn(),
    };

    paymentProvider = {
      createCheckoutSession: vi.fn(),
      cancelCheckoutSession: vi.fn().mockResolvedValue(undefined),
    };

    service = new OrdersService(
      ordersRepo as unknown as OrdersRepository,
      paymentProvider as unknown as IPaymentProvider,
      {
        flatRateCop: 15000,
        freeThresholdCop: 200000,
        reservationTtlMs: 10 * 60 * 1000,
      },
    );
  });

  // ==========================================
  // HU-14: Mis Pedidos
  // ==========================================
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

    expect(ordersRepo.findByIdForUser).toHaveBeenCalledWith('ord-1', 'user-1');
    expect(found.orderNumber).toBe('HZ-20261201-AB12CD34');
  });

  it('rechaza con 404 si el pedido no existe o pertenece a otro usuario (anti-IDOR)', async () => {
    ordersRepo.findByIdForUser.mockResolvedValueOnce(null);

    await expect(
      service.getMyOrderById('ord-ajeno', 'user-1', 'laura@ejemplo.co'),
    ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
  });

  // ==========================================
  // HU-15: Cotización, Reserva Atómica Temporal (10 min) y Mercado Pago Orders API
  // ==========================================
  it('cotiza precios efectivos en COP, imagen por color y aplica tarifa plana de envío bajo el umbral', async () => {
    ordersRepo.findVariantsForCheckout.mockResolvedValueOnce([
      buildDbVariant(),
    ]);

    const quote = await service.quoteCheckout({
      items: [{ variantId: VARIANT_ID_1, quantity: 1 }],
    });

    expect(quote.items[0]).toMatchObject({
      variantId: VARIANT_ID_1,
      unitBasePrice: 85000,
      unitFinalPrice: 72250,
      imageUrl: 'https://cdn.horizon.co/negro.webp',
      lineTotal: 72250,
    });
    expect(quote.summary).toEqual({
      itemCount: 1,
      subtotal: 85000,
      discountTotal: 12750,
      subtotalFinal: 72250,
      shippingCost: 15000,
      freeShippingThreshold: 200000,
      freeShippingRemaining: 127750,
      appliedShippingZone: 'FLAT',
      total: 87250,
    });
  });

  it('otorga envío gratis (0 COP) cuando el subtotal con descuento alcanza o supera el umbral', async () => {
    ordersRepo.findVariantsForCheckout.mockResolvedValueOnce([
      buildDbVariant({
        id: VARIANT_ID_2,
        priceOverride: 120000,
        product: {
          ...buildDbVariant().product,
          isOnSale: false,
          salePrice: null,
          discountPercent: null,
        },
      }),
    ]);

    const quote = await service.quoteCheckout({
      items: [{ variantId: VARIANT_ID_2, quantity: 2 }],
    });

    expect(quote.summary.subtotalFinal).toBe(240000);
    expect(quote.summary.shippingCost).toBe(0);
    expect(quote.summary.freeShippingRemaining).toBe(0);
    expect(quote.summary.total).toBe(240000);
  });

  it('libera al instante la reserva previa del mismo comprador (0 s de espera), reserva atómicamente el nuevo carrito y anula el link viejo', async () => {
    const previousReservation = {
      id: 'ord-previa-1',
      mpPreferenceId: 'ORD-VIEJA-123',
      stockDeducted: true,
      items: [{ variantId: VARIANT_ID_1, quantity: 1 }],
    };

    ordersRepo.findOpenPendingMercadoPagoOrders.mockResolvedValueOnce([
      previousReservation,
    ]);
    ordersRepo.findVariantsForCheckout.mockResolvedValueOnce([
      buildDbVariant({ stock: 1 }),
    ]);
    ordersRepo.createPendingOrder.mockResolvedValueOnce({
      id: 'ord-uuid-99',
      orderNumber: 'HZ-20261203-1A2B3C4D',
      status: 'PENDING',
      total: 87250,
      createdAt: new Date(),
    });
    paymentProvider.createCheckoutSession.mockResolvedValueOnce({
      externalOrderId: 'ORD01MP999',
      checkoutUrl:
        'https://www.mercadopago.com.co/checkout/v1/redirect?order_id=ORD01MP999',
      status: 'created',
    });

    const result = await service.createMercadoPagoCheckout(
      {
        customerName: 'Laura Gómez',
        customerEmail: 'laura@ejemplo.co',
        whatsappPhone: '573001234567',
        shippingAddress: 'Calle 10 # 20-30',
        shippingCity: 'Medellín',
        shippingNotes: 'Portería principal',
        items: [{ variantId: VARIANT_ID_1, quantity: 1 }],
      },
      'user-verified-1',
    );

    expect(ordersRepo.cancelPendingOrderAndRestoreStock).toHaveBeenCalledWith(
      previousReservation,
      expect.stringContaining('Reemplazada'),
      { txMarker: true },
    );
    expect(ordersRepo.reserveVariantStock).toHaveBeenCalledWith(
      VARIANT_ID_1,
      1,
      { txMarker: true },
    );
    expect(ordersRepo.createPendingOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        stockDeducted: true,
        paymentMethod: 'MERCADO_PAGO',
      }),
      { txMarker: true },
    );
    expect(paymentProvider.cancelCheckoutSession).toHaveBeenCalledWith(
      'ORD-VIEJA-123',
    );
    expect(result.mpOrderId).toBe('ORD01MP999');
  });

  it('bloquea con 409 CONFLICT al comprador B si la última unidad ya fue reservada atómicamente por A (nunca emite link ni cobra a B)', async () => {
    ordersRepo.findVariantsForCheckout.mockResolvedValueOnce([
      buildDbVariant({ stock: 1 }),
    ]);
    // Simula que A ganó el lock de fila en PostgreSQL 1 milisegundo antes
    ordersRepo.reserveVariantStock.mockResolvedValueOnce(false);

    await expect(
      service.createMercadoPagoCheckout({
        customerName: 'Comprador B',
        customerEmail: 'b@ejemplo.co',
        whatsappPhone: '573009998877',
        shippingAddress: 'Carrera 15 # 80-20',
        shippingCity: 'Bogotá',
        shippingNotes: null,
        items: [{ variantId: VARIANT_ID_1, quantity: 1 }],
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'CONFLICT',
    });

    expect(ordersRepo.createPendingOrder).not.toHaveBeenCalled();
    expect(paymentProvider.createCheckoutSession).not.toHaveBeenCalled();
  });

  it('deduplica múltiples clics simultáneos y reintentos con la misma Idempotency-Key creando una sola reserva', async () => {
    ordersRepo.findVariantsForCheckout.mockResolvedValue([buildDbVariant()]);
    ordersRepo.createPendingOrder.mockResolvedValue({
      id: 'ord-unica-1',
      orderNumber: 'HZ-20261203-UNICA111',
      status: 'PENDING',
      total: 87250,
      createdAt: new Date(),
    });
    paymentProvider.createCheckoutSession.mockImplementation(
      async () =>
        new Promise((resolve) => {
          setTimeout(() => {
            resolve({
              externalOrderId: 'ORD-UNICA-MP',
              checkoutUrl:
                'https://www.mercadopago.com.co/checkout/v1/redirect?order_id=ORD-UNICA-MP',
              status: 'created',
            });
          }, 15);
        }),
    );

    const payload = {
      customerName: 'Laura Gómez',
      customerEmail: 'laura@ejemplo.co',
      whatsappPhone: '573001234567',
      shippingAddress: 'Calle 10 # 20-30',
      shippingCity: 'Medellín',
      shippingNotes: null,
      items: [{ variantId: VARIANT_ID_1, quantity: 1 }],
    };

    const [first, second] = await Promise.all([
      service.createMercadoPagoCheckout(payload, undefined, 'hz-chk-idem-12345'),
      service.createMercadoPagoCheckout(payload, undefined, 'hz-chk-idem-12345'),
    ]);
    const third = await service.createMercadoPagoCheckout(
      payload,
      undefined,
      'hz-chk-idem-12345',
    );

    expect(first).toEqual(second);
    expect(third).toEqual(first);
    expect(ordersRepo.reserveVariantStock).toHaveBeenCalledTimes(1);
    expect(ordersRepo.createPendingOrder).toHaveBeenCalledTimes(1);
    expect(paymentProvider.createCheckoutSession).toHaveBeenCalledTimes(1);
  });

  it('libera automáticamente las reservas vencidas (> 10 min + margen) cancelando el link en Mercado Pago y restaurando stock', async () => {
    const expiredOrder = {
      id: 'ord-exp-1',
      mpPreferenceId: 'ORD-EXPIRADA-1',
      stockDeducted: true,
      items: [{ variantId: VARIANT_ID_1, quantity: 2 }],
    };
    ordersRepo.findExpiredPendingMercadoPagoOrders.mockResolvedValueOnce([
      expiredOrder,
    ]);

    const released = await service.releaseExpiredMercadoPagoReservations(
      new Date('2026-12-03T12:00:00Z'),
    );

    expect(released).toBe(1);
    expect(paymentProvider.cancelCheckoutSession).toHaveBeenCalledWith(
      'ORD-EXPIRADA-1',
    );
    expect(ordersRepo.cancelPendingOrderAndRestoreStock).toHaveBeenCalledWith(
      expiredOrder,
      expect.stringContaining('expiración'),
      { txMarker: true },
    );
  });

  it('restaura atómicamente el stock reservado si falla la creación de la orden en Mercado Pago Orders API', async () => {
    ordersRepo.findVariantsForCheckout.mockResolvedValueOnce([
      buildDbVariant(),
    ]);
    ordersRepo.createPendingOrder.mockResolvedValueOnce({
      id: 'ord-orphan-1',
      orderNumber: 'HZ-20261203-ORPHAN01',
      status: 'PENDING',
      total: 87250,
      createdAt: new Date(),
    });
    paymentProvider.createCheckoutSession.mockRejectedValueOnce(
      new AppError('Fallo externo MP', 502, 'PAYMENT_GATEWAY_ERROR'),
    );

    await expect(
      service.createMercadoPagoCheckout({
        customerName: 'Invitado',
        customerEmail: 'invitado@ejemplo.co',
        whatsappPhone: '573009998877',
        shippingAddress: 'Carrera 7 # 72-41',
        shippingCity: 'Bogotá',
        shippingNotes: null,
        items: [{ variantId: VARIANT_ID_1, quantity: 1 }],
      }),
    ).rejects.toMatchObject({
      statusCode: 502,
      code: 'PAYMENT_GATEWAY_ERROR',
    });

    expect(ordersRepo.cancelPendingOrderAndRestoreStock).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'ord-orphan-1',
        stockDeducted: true,
        items: [{ variantId: VARIANT_ID_1, quantity: 1 }],
      }),
      expect.stringContaining('Mercado Pago Orders API'),
      { txMarker: true },
    );
    expect(ordersRepo.attachExternalCheckoutSession).not.toHaveBeenCalled();
  });

  // ==========================================
  // HU-19: Checkout por Transferencia Bancaria + WhatsApp (+57)
  // ==========================================
  it('crea orden PENDING_TRANSFER reservando stock atómicamente y guarda el WhatsApp del comprador (+57)', async () => {
    ordersRepo.findVariantsForCheckout.mockResolvedValueOnce([
      buildDbVariant(),
    ]);
    ordersRepo.createPendingOrder.mockResolvedValueOnce({
      id: 'ord-bt-1',
      orderNumber: 'HZ-20261203-BT000001',
      status: 'PENDING_TRANSFER',
      total: 87250,
      createdAt: new Date(),
    });

    const result = await service.createBankTransferCheckout(
      {
        customerName: 'Carlos Ruiz',
        customerEmail: 'carlos@ejemplo.co',
        whatsappPhone: '573005554433',
        shippingAddress: 'Calle 50 # 30-10',
        shippingCity: 'Cali',
        shippingNotes: null,
        items: [{ variantId: VARIANT_ID_1, quantity: 1 }],
      },
      'user-bt-1',
    );

    expect(ordersRepo.reserveVariantStock).toHaveBeenCalledWith(
      VARIANT_ID_1,
      1,
      { txMarker: true },
    );
    expect(ordersRepo.createPendingOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-bt-1',
        paymentMethod: 'BANK_TRANSFER',
        status: 'PENDING_TRANSFER',
        whatsappPhone: '573005554433',
        stockDeducted: true,
        total: 87250,
      }),
      { txMarker: true },
    );
    expect(paymentProvider.createCheckoutSession).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      orderId: 'ord-bt-1',
      orderNumber: 'HZ-20261203-BT000001',
      status: 'PENDING_TRANSFER',
      paymentMethod: 'BANK_TRANSFER',
      customerName: 'Carlos Ruiz',
      whatsappPhone: '573005554433',
    });
  });

  it('bloquea con 409 CONFLICT en transferencia si otra compra reservó la última unidad al mismo instante', async () => {
    ordersRepo.findVariantsForCheckout.mockResolvedValueOnce([
      buildDbVariant({ stock: 1 }),
    ]);
    ordersRepo.reserveVariantStock.mockResolvedValueOnce(false);

    await expect(
      service.createBankTransferCheckout({
        customerName: 'Comprador B',
        customerEmail: 'b@ejemplo.co',
        whatsappPhone: '573009998877',
        shippingAddress: 'Carrera 15 # 80-20',
        shippingCity: 'Bogotá',
        shippingNotes: null,
        items: [{ variantId: VARIANT_ID_1, quantity: 1 }],
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'CONFLICT',
    });

    expect(ordersRepo.createPendingOrder).not.toHaveBeenCalled();
  });

  it('deduplica clics concurrentes y reintentos con Idempotency-Key en transferencia bancaria', async () => {
    ordersRepo.findVariantsForCheckout.mockResolvedValue([buildDbVariant()]);
    ordersRepo.createPendingOrder.mockImplementation(
      async () =>
        new Promise((resolve) => {
          setTimeout(() => {
            resolve({
              id: 'ord-bt-idem-1',
              orderNumber: 'HZ-20261203-BTIDEM01',
              status: 'PENDING_TRANSFER',
              total: 87250,
              createdAt: new Date(),
            });
          }, 15);
        }),
    );

    const payload = {
      customerName: 'Carlos Ruiz',
      customerEmail: 'carlos@ejemplo.co',
      whatsappPhone: '573005554433',
      shippingAddress: 'Calle 50 # 30-10',
      shippingCity: 'Cali',
      shippingNotes: null,
      items: [{ variantId: VARIANT_ID_1, quantity: 1 }],
    };

    const [first, second] = await Promise.all([
      service.createBankTransferCheckout(payload, undefined, 'hz-bt-key-12345'),
      service.createBankTransferCheckout(payload, undefined, 'hz-bt-key-12345'),
    ]);
    const third = await service.createBankTransferCheckout(
      payload,
      undefined,
      'hz-bt-key-12345',
    );

    expect(first).toEqual(second);
    expect(third).toEqual(first);
    expect(ordersRepo.reserveVariantStock).toHaveBeenCalledTimes(1);
    expect(ordersRepo.createPendingOrder).toHaveBeenCalledTimes(1);
  });

  it('crea orden CASH_ON_DELIVERY con tarifa local cuando está habilitado y rechaza si el admin lo desactivó', async () => {
    const settingsRepoMock = {
      getOrCreate: vi.fn().mockResolvedValue({
        originCity: 'Medellín',
        shippingMode: 'LOCAL_AND_NATIONAL',
        flatShippingCop: 15000,
        localCityShippingCop: 6000,
        nationalShippingCop: 16000,
        freeShippingThresholdCop: 200000,
        enableMercadoPago: true,
        enableBankTransfer: true,
        enableCashOnDelivery: true,
      }),
    };

    const codService = new OrdersService(
      ordersRepo as unknown as OrdersRepository,
      paymentProvider as unknown as IPaymentProvider,
      undefined,
      settingsRepoMock,
    );

    ordersRepo.findVariantsForCheckout.mockResolvedValueOnce([
      buildDbVariant(),
    ]);
    ordersRepo.createPendingOrder.mockResolvedValueOnce({
      id: 'ord-cod-1',
      orderNumber: 'HZ-20261203-COD00001',
      status: 'PENDING',
      total: 78250,
      createdAt: new Date(),
    });

    const codOrder = await codService.createCashOnDeliveryCheckout({
      customerName: 'Ana Pérez',
      customerEmail: 'ana@ejemplo.co',
      whatsappPhone: '573004445566',
      shippingAddress: 'Calle 30 # 10-20',
      shippingCity: 'Medellin, Antioquia',
      shippingNotes: null,
      items: [{ variantId: VARIANT_ID_1, quantity: 1 }],
    });

    expect(codOrder.paymentMethod).toBe('CASH_ON_DELIVERY');
    expect(codOrder.summary.shippingCost).toBe(6000);
    expect(codOrder.summary.appliedShippingZone).toBe('LOCAL');
    expect(codOrder.summary.total).toBe(78250);

    // Si el admin apaga Contraentrega => 400 BAD_REQUEST
    settingsRepoMock.getOrCreate.mockResolvedValueOnce({
      originCity: 'Medellín',
      shippingMode: 'FLAT_NATIONAL',
      flatShippingCop: 15000,
      localCityShippingCop: 6000,
      nationalShippingCop: 16000,
      freeShippingThresholdCop: 200000,
      enableMercadoPago: true,
      enableBankTransfer: true,
      enableCashOnDelivery: false,
    });

    await expect(
      codService.createCashOnDeliveryCheckout({
        customerName: 'Ana Pérez',
        customerEmail: 'ana@ejemplo.co',
        whatsappPhone: '573004445566',
        shippingAddress: 'Calle 30 # 10-20',
        shippingCity: 'Medellín',
        shippingNotes: null,
        items: [{ variantId: VARIANT_ID_1, quantity: 1 }],
      }),
    ).rejects.toMatchObject({
      statusCode: 400,
      code: 'BAD_REQUEST',
    });
  });

  // ==========================================
  // HU-20 & HU-21: Panel Admin de Pedidos + WhatsApp 1-clic
  // ==========================================
  it('lista pedidos administrativos con conteos KPI y enlace WhatsApp dinámico por pedido', async () => {
    ordersRepo.findAllForAdmin.mockResolvedValueOnce({
      items: [
        buildOrder({
          status: 'PENDING_TRANSFER',
          paymentMethod: 'BANK_TRANSFER',
        }),
      ],
      total: 1,
    });
    ordersRepo.getAdminStatusCounts.mockResolvedValueOnce([
      { status: 'PENDING_TRANSFER', _count: { _all: 3 } },
      { status: 'PAID', _count: { _all: 5 } },
      { status: 'PAID_OUT_OF_STOCK', _count: { _all: 1 } },
    ]);

    const result = await service.listAdminOrders({
      page: 1,
      limit: 15,
      status: 'PENDING_TRANSFER',
    });

    expect(result.counts).toEqual({
      all: 9,
      pendingTransfer: 3,
      paid: 5,
      paidOutOfStock: 1,
      preparing: 0,
      shipped: 0,
    });
    expect(result.orders[0]?.whatsappUrl).toContain(
      'https://wa.me/573001234567?text=',
    );
  });

  it('obtiene el detalle administrativo con whatsappUrl o responde 404 si no existe', async () => {
    ordersRepo.findByIdForAdmin.mockResolvedValueOnce(buildOrder());
    const found = await service.getAdminOrderById('ord-1');
    expect(found.whatsappUrl).toContain('https://wa.me/573001234567?text=');

    ordersRepo.findByIdForAdmin.mockResolvedValueOnce(null);
    await expect(
      service.getAdminOrderById('ord-inexistente'),
    ).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    });
  });

  // ==========================================
  // FIX-04: Modo sin control de inventario + cancelación segura al desactivar
  // ==========================================
  it('permite cotizar y confirmar checkout MP/Transferencia con stock=0 sin descontar inventario cuando trackInventory=false (FIX-04)', async () => {
    const settingsRepoMock = {
      getOrCreate: vi.fn().mockResolvedValue({
        storeName: 'Horizon',
        originCity: 'Medellín',
        shippingMode: 'FLAT_NATIONAL',
        flatShippingCop: 15000,
        localCityShippingCop: 8000,
        nationalShippingCop: 15000,
        freeShippingThresholdCop: 200000,
        enableMercadoPago: true,
        enableBankTransfer: true,
        enableCashOnDelivery: true,
        trackInventory: false,
        whatsappMessageTemplate: null,
        updatedAt: new Date(),
      }),
    };

    const untrackedService = new OrdersService(
      ordersRepo as unknown as OrdersRepository,
      paymentProvider as unknown as IPaymentProvider,
      undefined,
      settingsRepoMock,
    );

    const zeroStockVariant = buildDbVariant({ stock: 0 });
    ordersRepo.findVariantsForCheckout.mockResolvedValue([zeroStockVariant]);

    const quote = await untrackedService.quoteCheckout({
      shippingCity: 'Bogotá',
      items: [{ variantId: VARIANT_ID_1, quantity: 3 }],
    });

    expect(quote.trackInventory).toBe(false);
    expect(quote.items[0]?.availableStock).toBe(99);
    expect(quote.summary.itemCount).toBe(3);

    ordersRepo.createPendingOrder.mockResolvedValueOnce({
      id: 'ord-untracked-1',
      orderNumber: 'HZ-20261205-UNTR0001',
      status: 'PENDING_TRANSFER',
      total: quote.summary.total,
      createdAt: new Date(),
    });

    await untrackedService.createBankTransferCheckout({
      customerName: 'Laura Gómez',
      customerEmail: 'laura@ejemplo.co',
      whatsappPhone: '573001234567',
      shippingAddress: 'Calle 10 # 20-30',
      shippingCity: 'Bogotá',
      shippingNotes: null,
      items: [{ variantId: VARIANT_ID_1, quantity: 3 }],
    });

    expect(ordersRepo.reserveVariantStock).not.toHaveBeenCalled();
    expect(ordersRepo.createPendingOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        stockDeducted: false,
        status: 'PENDING_TRANSFER',
      }),
      expect.anything(),
    );
  });

  it('cancela atómicamente checkouts PENDING de Mercado Pago y anula sus links al desactivar un producto/variante (FIX-04)', async () => {
    const openOrder = {
      id: 'ord-pending-99',
      mpPreferenceId: 'ORD_MP_OPEN_99',
      stockDeducted: true,
      items: [{ variantId: VARIANT_ID_1, quantity: 2 }],
    };
    ordersRepo.findOpenPendingMercadoPagoOrdersByCatalogTarget.mockResolvedValueOnce([
      openOrder,
    ]);
    ordersRepo.cancelPendingOrderAndRestoreStock.mockResolvedValueOnce(true);

    const cancelled = await service.cancelPendingCheckoutsForCatalogTarget(
      { productId: 'prod-1' },
      'Producto desactivado por el admin',
    );

    expect(cancelled).toBe(1);
    expect(ordersRepo.cancelPendingOrderAndRestoreStock).toHaveBeenCalledWith(
      openOrder,
      'Producto desactivado por el admin',
      expect.anything(),
    );
    expect(paymentProvider.cancelCheckoutSession).toHaveBeenCalledWith(
      'ORD_MP_OPEN_99',
    );
  });

  it('cobra descuento solo en las variantes con applyDiscount=true durante la cotización de checkout (FIX-02)', async () => {
    const discountedVariant = buildDbVariant({
      id: VARIANT_ID_1,
      applyDiscount: true,
    });
    const fullPriceVariant = buildDbVariant({
      id: VARIANT_ID_2,
      sku: 'CAM-BLA-M',
      label: 'Blanco / M',
      applyDiscount: false,
    });

    ordersRepo.findVariantsForCheckout.mockResolvedValueOnce([
      discountedVariant,
      fullPriceVariant,
    ]);

    const quote = await service.quoteCheckout({
      shippingCity: 'Bogotá',
      items: [
        { variantId: VARIANT_ID_1, quantity: 1 },
        { variantId: VARIANT_ID_2, quantity: 1 },
      ],
    });

    expect(quote.items[0]?.unitFinalPrice).toBe(72250);
    expect(quote.items[0]?.hasActiveDiscount).toBe(true);
    expect(quote.items[1]?.unitFinalPrice).toBe(85000);
    expect(quote.items[1]?.hasActiveDiscount).toBe(false);
    expect(quote.summary.subtotalFinal).toBe(72250 + 85000);
  });

  it('envía correo personalizado al comprador y alerta al dueño en Transferencia/Contraentrega sin fallar si SES falla', async () => {
    const settingsRepoMock = {
      getOrCreate: vi.fn().mockResolvedValue({
        storeName: 'Horizon',
        originCity: 'Medellín',
        shippingMode: 'FLAT_NATIONAL',
        flatShippingCop: 15000,
        localCityShippingCop: 8000,
        nationalShippingCop: 15000,
        freeShippingThresholdCop: 200000,
        enableMercadoPago: true,
        enableBankTransfer: true,
        enableCashOnDelivery: true,
        trackInventory: false,
        whatsappMessageTemplate: 'Hola {cliente}, paga por Nequi tu pedido {pedido}.',
        codEmailMessageTemplate: 'Hola {cliente}, ten listo {total} al recibir {pedido}.',
        orderNotificationEmail: 'dueno@tienda.co',
        updatedAt: new Date(),
      }),
    };
    const emailProviderMock = {
      sendVerificationOtp: vi.fn().mockResolvedValue(undefined),
      sendPasswordReset: vi.fn().mockResolvedValue(undefined),
      sendOrderConfirmation: vi.fn().mockResolvedValue(undefined),
      sendAdminNewOrderNotification: vi
        .fn()
        .mockRejectedValueOnce(new Error('SES transient error')),
    };

    const emailOrdersService = new OrdersService(
      ordersRepo as unknown as OrdersRepository,
      paymentProvider as unknown as IPaymentProvider,
      undefined,
      settingsRepoMock,
      emailProviderMock,
    );

    ordersRepo.findVariantsForCheckout.mockResolvedValueOnce([buildDbVariant()]);
    ordersRepo.createPendingOrder.mockResolvedValueOnce({
      id: 'ord-cod-email-1',
      orderNumber: 'HZ-20261208-COD00001',
      status: 'PENDING',
      total: 87250,
      createdAt: new Date(),
    });

    const result = await emailOrdersService.createCashOnDeliveryCheckout({
      customerName: 'Laura Gómez',
      customerEmail: 'laura@ejemplo.co',
      whatsappPhone: '573001234567',
      shippingAddress: 'Calle 10 # 20-30',
      shippingCity: 'Bogotá',
      shippingNotes: null,
      items: [{ variantId: VARIANT_ID_1, quantity: 1 }],
    });

    expect(result.orderNumber).toBe('HZ-20261208-COD00001');
    expect(emailProviderMock.sendOrderConfirmation).toHaveBeenCalledWith(
      'laura@ejemplo.co',
      expect.objectContaining({
        paymentMethod: 'CASH_ON_DELIVERY',
        customMessage: 'Hola {cliente}, ten listo {total} al recibir {pedido}.',
      }),
    );
    expect(emailProviderMock.sendAdminNewOrderNotification).toHaveBeenCalledWith(
      'dueno@tienda.co',
      expect.objectContaining({
        orderNumber: 'HZ-20261208-COD00001',
        paymentMethod: 'CASH_ON_DELIVERY',
      }),
    );
  });

  // ==========================================
  // HU-22: Aprobación de transferencias, ciclo logístico y cancelación ACID
  // ==========================================
  it('aprueba transferencia bancaria (PENDING_TRANSFER -> PAID) sellando paidAt y sin reenviar correo (HU-22)', async () => {
    ordersRepo.findOrderForAdminTransition.mockResolvedValueOnce({
      id: 'ord-tr-1',
      orderNumber: 'HZ-20261208-TR000001',
      status: 'PENDING_TRANSFER',
      paymentMethod: 'BANK_TRANSFER',
      stockDeducted: true,
      mpPreferenceId: null,
      paidAt: null,
      items: [{ variantId: VARIANT_ID_1, quantity: 2 }],
    });
    ordersRepo.transitionAdminOrderStatus.mockResolvedValueOnce(true);
    ordersRepo.findByIdForAdmin.mockResolvedValueOnce(
      buildOrder({
        id: 'ord-tr-1',
        orderNumber: 'HZ-20261208-TR000001',
        status: 'PAID',
        paymentMethod: 'BANK_TRANSFER',
        adminNote: 'Transferencia Bancolombia verificada',
      }),
    );

    const updated = await service.updateAdminOrderStatus('ord-tr-1', {
      status: 'PAID',
      adminNote: 'Transferencia Bancolombia verificada',
    });

    expect(ordersRepo.transitionAdminOrderStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: 'ord-tr-1',
        expectedStatus: 'PENDING_TRANSFER',
        nextStatus: 'PAID',
        shouldSetPaidAt: true,
        adminNote: 'Transferencia Bancolombia verificada',
      }),
      expect.anything(),
    );
    expect(updated.status).toBe('PAID');
    expect(paymentProvider.cancelCheckoutSession).not.toHaveBeenCalled();
  });

  it('cancela orden PENDING de Mercado Pago restaurando stock y anulando la sesión externa (HU-22)', async () => {
    ordersRepo.findOrderForAdminTransition.mockResolvedValueOnce({
      id: 'ord-mp-1',
      orderNumber: 'HZ-20261208-MP000001',
      status: 'PENDING',
      paymentMethod: 'MERCADO_PAGO',
      stockDeducted: true,
      mpPreferenceId: 'ORD_MP_CANCEL_1',
      paidAt: null,
      items: [{ variantId: VARIANT_ID_1, quantity: 1 }],
    });
    ordersRepo.transitionAdminOrderStatus.mockResolvedValueOnce(true);
    ordersRepo.findByIdForAdmin.mockResolvedValueOnce(
      buildOrder({
        id: 'ord-mp-1',
        status: 'CANCELLED',
        stockDeducted: false,
      }),
    );

    const cancelled = await service.updateAdminOrderStatus('ord-mp-1', {
      status: 'CANCELLED',
      adminNote: 'Cancelado a solicitud del cliente',
    });

    expect(ordersRepo.transitionAdminOrderStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: 'ord-mp-1',
        expectedStatus: 'PENDING',
        nextStatus: 'CANCELLED',
        expectedStockDeducted: true,
      }),
      expect.anything(),
    );
    expect(paymentProvider.cancelCheckoutSession).toHaveBeenCalledWith(
      'ORD_MP_CANCEL_1',
    );
    expect(cancelled.status).toBe('CANCELLED');
  });

  it('rechaza transiciones inválidas (PENDING MP -> PAID, estados terminales o carrera concurrente) con 409 CONFLICT (HU-22)', async () => {
    // 1. No se puede aprobar manualmente un PENDING de Mercado Pago sin webhook
    ordersRepo.findOrderForAdminTransition.mockResolvedValueOnce({
      id: 'ord-mp-pending',
      orderNumber: 'HZ-20261208-MP000002',
      status: 'PENDING',
      paymentMethod: 'MERCADO_PAGO',
      stockDeducted: true,
      mpPreferenceId: 'ORD_MP_2',
      paidAt: null,
      items: [],
    });
    await expect(
      service.updateAdminOrderStatus('ord-mp-pending', { status: 'PAID' }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });

    // 2. Estado terminal DELIVERED no permite cambios
    ordersRepo.findOrderForAdminTransition.mockResolvedValueOnce({
      id: 'ord-done',
      orderNumber: 'HZ-20261208-DONE0001',
      status: 'DELIVERED',
      paymentMethod: 'BANK_TRANSFER',
      stockDeducted: true,
      mpPreferenceId: null,
      paidAt: new Date(),
      items: [],
    });
    await expect(
      service.updateAdminOrderStatus('ord-done', { status: 'CANCELLED' }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });

    // 3. Carrera concurrente en updateMany => 409 CONFLICT
    ordersRepo.findOrderForAdminTransition.mockResolvedValueOnce({
      id: 'ord-race',
      orderNumber: 'HZ-20261208-RACE0001',
      status: 'PAID',
      paymentMethod: 'BANK_TRANSFER',
      stockDeducted: true,
      mpPreferenceId: null,
      paidAt: new Date(),
      items: [],
    });
    ordersRepo.transitionAdminOrderStatus.mockResolvedValueOnce(false);
    await expect(
      service.updateAdminOrderStatus('ord-race', { status: 'PREPARING' }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });
  });

  it('purga intentos abandonados de Mercado Pago (>72 h) con throttle de 1 h durante la limpieza automática', async () => {
    const baseTime = new Date('2026-12-08T12:00:00Z');
    await service.releaseExpiredMercadoPagoReservations(baseTime);

    expect(ordersRepo.purgeStaleAbandonedMercadoPagoOrders).toHaveBeenCalledTimes(
      1,
    );
    const firstCutoff = ordersRepo.purgeStaleAbandonedMercadoPagoOrders.mock
      .calls[0]?.[0] as Date;
    expect(firstCutoff.toISOString()).toBe('2026-12-05T12:00:00.000Z');

    // Dentro de la misma hora no repite el deleteMany
    await service.releaseExpiredMercadoPagoReservations(
      new Date('2026-12-08T12:20:00Z'),
    );
    expect(ordersRepo.purgeStaleAbandonedMercadoPagoOrders).toHaveBeenCalledTimes(
      1,
    );

    // Pasada 1 hora vuelve a ejecutar la purga
    await service.releaseExpiredMercadoPagoReservations(
      new Date('2026-12-08T13:05:00Z'),
    );
    expect(ordersRepo.purgeStaleAbandonedMercadoPagoOrders).toHaveBeenCalledTimes(
      2,
    );
  });
});
