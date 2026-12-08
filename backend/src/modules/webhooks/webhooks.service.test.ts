import crypto from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IEmailProvider } from '../../shared/providers/email/email.interface.js';
import type {
  IPaymentProvider,
  VerifiedExternalPaymentState,
} from '../../shared/providers/payments/payment.interface.js';
import type { WebhookOrderRecord } from './webhooks.dto.js';
import type { WebhooksRepository } from './webhooks.repository.js';
import { WebhooksService } from './webhooks.service.js';

const WEBHOOK_SECRET = 'test-webhook-secret-hmac-256';
const FIXED_NOW_MS = 1_764_780_000_000; // 2025-12-03T16:40:00Z
const ORDER_UUID = '550e8400-e29b-41d4-a716-446655440000';
const MP_ORDER_ID = 'ORDTST01M8YD48J871HNK6VKBHEK4D03';

function signWebhook(
  dataId: string,
  requestId: string,
  ts: string | number,
  secret = WEBHOOK_SECRET,
): string {
  const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
  const v1 = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
  return `ts=${ts},v1=${v1}`;
}

function buildOrderRecord(
  overrides: Partial<WebhookOrderRecord> = {},
): WebhookOrderRecord {
  return {
    id: ORDER_UUID,
    orderNumber: 'HZ-20261203-AB12CD34',
    customerName: 'Laura Gómez',
    customerEmail: 'laura@ejemplo.co',
    status: 'PENDING',
    total: 87250,
    stockDeducted: true,
    mpPreferenceId: MP_ORDER_ID,
    mpPaymentId: null,
    items: [
      {
        variantId: '11111111-1111-4111-8111-111111111111',
        productName: 'Camiseta Esencial Algodón',
        variantLabel: 'Negro / M',
        quantity: 1,
        lineTotal: 72250,
      },
    ],
    ...overrides,
  };
}

function buildVerifiedOrder(
  overrides: Partial<VerifiedExternalPaymentState> = {},
): VerifiedExternalPaymentState {
  return {
    resourceType: 'order',
    resourceId: MP_ORDER_ID,
    externalReference: ORDER_UUID,
    paymentTransactionId: 'PAY01M8YD48J8',
    status: 'processed',
    statusDetail: 'accredited',
    totalAmountCop: 87250,
    paidAmountCop: 87250,
    rawSnapshot: {
      id: MP_ORDER_ID,
      status: 'processed',
      status_detail: 'accredited',
    },
    ...overrides,
  };
}

describe('WebhooksService — Mercado Pago HMAC-SHA256 e Idempotencia (HU-16)', () => {
  let webhooksRepo: Record<keyof WebhooksRepository, ReturnType<typeof vi.fn>>;
  let paymentProvider: Record<keyof IPaymentProvider, ReturnType<typeof vi.fn>>;
  let emailProvider: Record<keyof IEmailProvider, ReturnType<typeof vi.fn>>;
  let service: WebhooksService;

  beforeEach(() => {
    webhooksRepo = {
      withTransaction: vi.fn(
        async <T>(cb: (tx: unknown) => Promise<T>) => cb({ txMarker: true }),
      ),
      findEventByKey: vi.fn().mockResolvedValue(null),
      createWebhookEvent: vi.fn().mockResolvedValue({ id: 'evt-1' }),
      findOrderForWebhook: vi.fn(),
      reserveVariantStock: vi.fn().mockResolvedValue(true),
      restoreVariantStock: vi.fn().mockResolvedValue(undefined),
      hasInactiveCatalogItems: vi.fn().mockResolvedValue(false),
      markOrderPaid: vi.fn().mockResolvedValue(undefined),
      markOrderPaidOutOfStock: vi.fn().mockResolvedValue(undefined),
      recordPaymentMismatchAlert: vi.fn().mockResolvedValue(undefined),
      cancelPendingOrderAndRestoreStock: vi.fn().mockResolvedValue(true),
    };

    paymentProvider = {
      createCheckoutSession: vi.fn(),
      cancelCheckoutSession: vi.fn(),
      getOrderStatus: vi.fn(),
      getPaymentStatus: vi.fn(),
    };

    emailProvider = {
      sendVerificationOtp: vi.fn(),
      sendPasswordReset: vi.fn(),
      sendOrderConfirmation: vi.fn().mockResolvedValue(undefined),
      sendAdminNewOrderNotification: vi.fn().mockResolvedValue(undefined),
    };

    service = new WebhooksService(
      webhooksRepo as unknown as WebhooksRepository,
      paymentProvider as unknown as IPaymentProvider,
      emailProvider as unknown as IEmailProvider,
      {
        webhookSecret: WEBHOOK_SECRET,
        now: () => FIXED_NOW_MS,
      },
    );
  });

  it('valida firma HMAC-SHA256 (incluyendo data.id en minúsculas y ts en ms), consulta GET /v1/orders/{id}, marca PAID y envía correo al comprador', async () => {
    const requestId = 'req-mp-001';
    // Mercado Pago Orders API suele firmar data.id alfanumérico en minúsculas y ts en milisegundos
    const xSignature = signWebhook(
      MP_ORDER_ID.toLowerCase(),
      requestId,
      FIXED_NOW_MS,
    );

    paymentProvider.getOrderStatus.mockResolvedValueOnce(buildVerifiedOrder());
    webhooksRepo.findOrderForWebhook.mockResolvedValueOnce(buildOrderRecord());

    const result = await service.handleMercadoPagoWebhook({
      xSignature,
      xRequestId: requestId,
      queryDataId: MP_ORDER_ID,
      body: {
        type: 'order',
        action: 'order.processed',
        data: { id: MP_ORDER_ID },
      },
    });

    expect(paymentProvider.getOrderStatus).toHaveBeenCalledWith(MP_ORDER_ID);
    expect(webhooksRepo.createWebhookEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        idempotencyKey: `order:${MP_ORDER_ID}:processed`,
        orderId: ORDER_UUID,
        mpStatus: 'processed',
      }),
      { txMarker: true },
    );
    expect(webhooksRepo.markOrderPaid).toHaveBeenCalledWith(
      ORDER_UUID,
      'PAY01M8YD48J8',
      true,
      { txMarker: true },
    );
    expect(emailProvider.sendOrderConfirmation).toHaveBeenCalledWith(
      'laura@ejemplo.co',
      expect.objectContaining({
        orderNumber: 'HZ-20261203-AB12CD34',
        paymentMethod: 'MERCADO_PAGO',
        total: 87250,
      }),
    );
    expect(result).toMatchObject({
      status: 'processed',
      orderId: ORDER_UUID,
      orderStatus: 'PAID',
    });
  });

  it('rechaza con 401 UNAUTHORIZED una firma HMAC falsificada sin consultar Mercado Pago ni tocar PostgreSQL', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const forgedSignature = signWebhook(
      MP_ORDER_ID,
      'req-forged',
      FIXED_NOW_MS,
      'wrong-secret',
    );

    await expect(
      service.handleMercadoPagoWebhook({
        xSignature: forgedSignature,
        xRequestId: 'req-forged',
        queryDataId: MP_ORDER_ID,
        body: { type: 'order', data: { id: MP_ORDER_ID } },
      }),
    ).rejects.toMatchObject({
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });

    expect(paymentProvider.getOrderStatus).not.toHaveBeenCalled();
    expect(webhooksRepo.withTransaction).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('rechaza con 401 UNAUTHORIZED una firma expirada fuera de ventana anti-replay (> 15 min)', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const oldTsSeconds = Math.floor((FIXED_NOW_MS - 20 * 60 * 1000) / 1000);
    const expiredSignature = signWebhook(
      MP_ORDER_ID,
      'req-replay',
      oldTsSeconds,
    );

    await expect(
      service.handleMercadoPagoWebhook({
        xSignature: expiredSignature,
        xRequestId: 'req-replay',
        queryDataId: MP_ORDER_ID,
        body: { type: 'order', data: { id: MP_ORDER_ID } },
      }),
    ).rejects.toMatchObject({
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });

    expect(paymentProvider.getOrderStatus).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('responde duplicate de forma idempotente si el mismo evento ya fue procesado (fast-path o P2002 concurrente)', async () => {
    const requestId = 'req-dup-1';
    const xSignature = signWebhook(MP_ORDER_ID, requestId, FIXED_NOW_MS);

    paymentProvider.getOrderStatus.mockResolvedValue(buildVerifiedOrder());
    webhooksRepo.findEventByKey.mockResolvedValueOnce({
      id: 'evt-existing',
      orderId: ORDER_UUID,
      mpStatus: 'processed',
    });

    const firstDup = await service.handleMercadoPagoWebhook({
      xSignature,
      xRequestId: requestId,
      queryDataId: MP_ORDER_ID,
      body: { type: 'order', data: { id: MP_ORDER_ID } },
    });

    expect(firstDup.status).toBe('duplicate');
    expect(webhooksRepo.withTransaction).not.toHaveBeenCalled();

    // Segundo caso: colisión concurrente P2002 dentro de la transacción
    webhooksRepo.findEventByKey.mockResolvedValueOnce(null);
    webhooksRepo.findOrderForWebhook.mockResolvedValueOnce(buildOrderRecord());
    webhooksRepo.createWebhookEvent.mockResolvedValueOnce(null);

    const raceDup = await service.handleMercadoPagoWebhook({
      xSignature,
      xRequestId: requestId,
      queryDataId: MP_ORDER_ID,
      body: { type: 'order', data: { id: MP_ORDER_ID } },
    });

    expect(raceDup.status).toBe('duplicate');
    expect(webhooksRepo.markOrderPaid).not.toHaveBeenCalled();
    expect(emailProvider.sendOrderConfirmation).not.toHaveBeenCalled();
  });

  it('bloquea la aprobación y registra alerta si el monto pagado es menor al total del pedido', async () => {
    const requestId = 'req-underpay';
    const xSignature = signWebhook(MP_ORDER_ID, requestId, FIXED_NOW_MS);

    paymentProvider.getOrderStatus.mockResolvedValueOnce(
      buildVerifiedOrder({ paidAmountCop: 50000 }),
    );
    webhooksRepo.findOrderForWebhook.mockResolvedValueOnce(buildOrderRecord());

    const result = await service.handleMercadoPagoWebhook({
      xSignature,
      xRequestId: requestId,
      queryDataId: MP_ORDER_ID,
      body: { type: 'order', data: { id: MP_ORDER_ID } },
    });

    expect(webhooksRepo.markOrderPaid).not.toHaveBeenCalled();
    expect(webhooksRepo.recordPaymentMismatchAlert).toHaveBeenCalledWith(
      ORDER_UUID,
      expect.stringContaining('ALERTA WEBHOOK'),
      { txMarker: true },
    );
    expect(result.orderStatus).toBe('PENDING');
  });

  it('si un pago tardío entra con stockDeducted=false y falla el segundo ítem, revierte el primero y marca PAID_OUT_OF_STOCK', async () => {
    const requestId = 'req-oos';
    const xSignature = signWebhook(MP_ORDER_ID, requestId, FIXED_NOW_MS);

    paymentProvider.getOrderStatus.mockResolvedValueOnce(buildVerifiedOrder());
    webhooksRepo.findOrderForWebhook.mockResolvedValueOnce(
      buildOrderRecord({
        status: 'CANCELLED',
        stockDeducted: false,
        items: [
          {
            variantId: '11111111-1111-4111-8111-111111111111',
            productName: 'Camiseta',
            variantLabel: 'Negro / M',
            quantity: 1,
            lineTotal: 72250,
          },
          {
            variantId: '22222222-2222-4222-8222-222222222222',
            productName: 'Gorra',
            variantLabel: 'Única',
            quantity: 2,
            lineTotal: 130000,
          },
        ],
      }),
    );

    // Primer ítem descuenta bien, segundo ítem ya no tiene stock
    webhooksRepo.reserveVariantStock
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);

    const result = await service.handleMercadoPagoWebhook({
      xSignature,
      xRequestId: requestId,
      queryDataId: MP_ORDER_ID,
      body: { type: 'order', data: { id: MP_ORDER_ID } },
    });

    expect(webhooksRepo.restoreVariantStock).toHaveBeenCalledWith(
      '11111111-1111-4111-8111-111111111111',
      1,
      { txMarker: true },
    );
    expect(webhooksRepo.markOrderPaidOutOfStock).toHaveBeenCalledWith(
      ORDER_UUID,
      'PAY01M8YD48J8',
      expect.stringContaining('reembolso'),
      { txMarker: true },
    );
    expect(emailProvider.sendOrderConfirmation).not.toHaveBeenCalled();
    expect(result.orderStatus).toBe('PAID_OUT_OF_STOCK');
  });

  it('cancela la orden PENDING y restaura stock reservado inmediatamente cuando Mercado Pago notifica expired o canceled', async () => {
    const requestId = 'req-exp';
    const xSignature = signWebhook(MP_ORDER_ID, requestId, FIXED_NOW_MS);

    paymentProvider.getOrderStatus.mockResolvedValueOnce(
      buildVerifiedOrder({
        status: 'expired',
        statusDetail: 'expired',
        paidAmountCop: 0,
      }),
    );
    const pendingOrder = buildOrderRecord();
    webhooksRepo.findOrderForWebhook.mockResolvedValueOnce(pendingOrder);

    const result = await service.handleMercadoPagoWebhook({
      xSignature,
      xRequestId: requestId,
      queryDataId: MP_ORDER_ID,
      body: { type: 'order', action: 'order.expired', data: { id: MP_ORDER_ID } },
    });

    expect(webhooksRepo.cancelPendingOrderAndRestoreStock).toHaveBeenCalledWith(
      pendingOrder,
      expect.stringContaining('expired'),
      { txMarker: true },
    );
    expect(result.orderStatus).toBe('CANCELLED');
  });

  it('soporta también notificaciones de tópico payment (GET /v1/payments/{id}) e ignora tópicos no relevantes', async () => {
    const paymentId = '987654321';
    const xSignature = signWebhook(paymentId, 'req-pay-1', FIXED_NOW_MS);

    paymentProvider.getPaymentStatus.mockResolvedValueOnce(
      buildVerifiedOrder({
        resourceType: 'payment',
        resourceId: paymentId,
        paymentTransactionId: paymentId,
        status: 'approved',
      }),
    );
    webhooksRepo.findOrderForWebhook.mockResolvedValueOnce(buildOrderRecord());

    const payResult = await service.handleMercadoPagoWebhook({
      xSignature,
      xRequestId: 'req-pay-1',
      queryDataId: paymentId,
      body: { type: 'payment', data: { id: paymentId } },
    });

    expect(paymentProvider.getPaymentStatus).toHaveBeenCalledWith(paymentId);
    expect(payResult.orderStatus).toBe('PAID');

    // Tópico no soportado (merchant_order) con firma válida => 200 ignored
    const ignoreSig = signWebhook('MO-1', 'req-mo', FIXED_NOW_MS);
    const ignored = await service.handleMercadoPagoWebhook({
      xSignature: ignoreSig,
      xRequestId: 'req-mo',
      queryDataId: 'MO-1',
      body: { type: 'merchant_order', data: { id: 'MO-1' } },
    });
    expect(ignored.status).toBe('ignored');
  });

  it('confirma PAID sin descontar stock ni marcar PAID_OUT_OF_STOCK cuando trackInventory=false, y registra alerta si un ítem fue desactivado (FIX-04)', async () => {
    const untrackedSettingsRepo = {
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
        enableCashOnDelivery: false,
        trackInventory: false,
        whatsappMessageTemplate: null,
        codEmailMessageTemplate: null,
        orderNotificationEmail: 'dueno@tienda.co',
        updatedAt: new Date(),
      }),
    };

    webhooksRepo.hasInactiveCatalogItems.mockResolvedValueOnce(true);

    const untrackedService = new WebhooksService(
      webhooksRepo as unknown as WebhooksRepository,
      paymentProvider as unknown as IPaymentProvider,
      emailProvider as unknown as IEmailProvider,
      {
        webhookSecret: WEBHOOK_SECRET,
        now: () => FIXED_NOW_MS,
        settingsRepo: untrackedSettingsRepo,
      },
    );

    const requestId = 'req-untracked-1';
    const xSignature = signWebhook(MP_ORDER_ID, requestId, FIXED_NOW_MS);

    paymentProvider.getOrderStatus.mockResolvedValueOnce(buildVerifiedOrder());
    webhooksRepo.findOrderForWebhook.mockResolvedValueOnce(
      buildOrderRecord({ stockDeducted: false }),
    );

    const result = await untrackedService.handleMercadoPagoWebhook({
      xSignature,
      xRequestId: requestId,
      queryDataId: MP_ORDER_ID,
      body: { type: 'order', data: { id: MP_ORDER_ID } },
    });

    expect(result.orderStatus).toBe('PAID');
    expect(webhooksRepo.reserveVariantStock).not.toHaveBeenCalled();
    expect(webhooksRepo.markOrderPaidOutOfStock).not.toHaveBeenCalled();
    expect(webhooksRepo.markOrderPaid).toHaveBeenCalledWith(
      ORDER_UUID,
      'PAY01M8YD48J8',
      false,
      { txMarker: true },
      expect.stringContaining('desactivados mientras el pago estaba en curso'),
    );
    expect(emailProvider.sendOrderConfirmation).toHaveBeenCalledTimes(1);
    expect(emailProvider.sendAdminNewOrderNotification).toHaveBeenCalledWith(
      'dueno@tienda.co',
      expect.objectContaining({
        orderNumber: 'HZ-20261203-AB12CD34',
        status: 'PAID',
        paymentMethod: 'MERCADO_PAGO',
      }),
    );
  });
});
