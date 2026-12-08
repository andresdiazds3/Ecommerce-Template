import { MercadoPagoError, Order } from 'mercadopago';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CreateCheckoutSessionInput } from './payment.interface.js';
import { MercadoPagoPaymentProvider } from './mercadopago.payment.js';

function buildCheckoutInput(
  overrides: Partial<CreateCheckoutSessionInput> = {},
): CreateCheckoutSessionInput {
  return {
    orderId: '550e8400-e29b-41d4-a716-446655440000',
    orderNumber: 'HZ-20261203-AB12CD34',
    totalCop: 87250,
    shippingCostCop: 15000,
    payer: {
      fullName: 'Laura Gómez Pérez',
      email: 'Laura@Ejemplo.co',
      phone: '573001234567',
    },
    items: [
      {
        sku: 'CAM-NEG-M',
        title: 'Camiseta Esencial Algodón (Negro / M)',
        pictureUrl: 'https://cdn.horizon.co/products/camiseta.webp',
        quantity: 1,
        unitPriceCop: 72250,
      },
    ],
    ...overrides,
  };
}

describe('MercadoPagoPaymentProvider — Orders API (/v1/orders)', () => {
  let createOrderSpy: ReturnType<typeof vi.spyOn>;
  let cancelOrderSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    createOrderSpy = vi.spyOn(Order.prototype, 'create');
    cancelOrderSpy = vi.spyOn(Order.prototype, 'cancel');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('crea una orden Checkout Pro con vigencia corta (PT10M), montos COP enteros, auto_return y callback_url en HTTPS', async () => {
    createOrderSpy.mockResolvedValueOnce({
      id: 'ORD01J9XYZ123456',
      status: 'created',
      checkout_url:
        'https://www.mercadopago.com.co/checkout/v1/redirect?order_id=ORD01J9XYZ123456',
      api_response: { status: 201, headers: [] },
    } as never);

    const provider = new MercadoPagoPaymentProvider({
      accessToken: 'TEST-1234567890-token',
      frontendUrl: 'https://tienda.horizon.co/',
      backendPublicUrl: 'https://api.horizon.co/',
      expirationTime: 'PT10M',
    });

    const result = await provider.createCheckoutSession(buildCheckoutInput());

    expect(result).toEqual({
      externalOrderId: 'ORD01J9XYZ123456',
      checkoutUrl:
        'https://www.mercadopago.com.co/checkout/v1/redirect?order_id=ORD01J9XYZ123456',
      status: 'created',
    });

    expect(createOrderSpy).toHaveBeenCalledTimes(1);
    const callArg = createOrderSpy.mock.calls[0]?.[0];
    expect(callArg?.body).toMatchObject({
      type: 'online',
      processing_mode: 'manual',
      currency: 'COP',
      external_reference: '550e8400-e29b-41d4-a716-446655440000',
      total_amount: '87250',
      expiration_time: 'PT10M',
      payer: {
        email: 'laura@ejemplo.co',
        first_name: 'Laura',
        last_name: 'Gómez Pérez',
      },
      items: [
        {
          external_code: 'CAM-NEG-M',
          title: 'Camiseta Esencial Algodón (Negro / M)',
          picture_url: 'https://cdn.horizon.co/products/camiseta.webp',
          quantity: 1,
          unit_price: '72250',
        },
        {
          external_code: 'SHIPPING-COP',
          title: 'Costo de envío nacional',
          quantity: 1,
          unit_price: '15000',
        },
      ],
      config: {
        statement_descriptor: 'HORIZON',
        online: {
          success_url:
            'https://tienda.horizon.co/checkout/resultado?status=success&orderNumber=HZ-20261203-AB12CD34',
          pending_url:
            'https://tienda.horizon.co/checkout/resultado?status=pending&orderNumber=HZ-20261203-AB12CD34',
          failure_url:
            'https://tienda.horizon.co/checkout/resultado?status=failure&orderNumber=HZ-20261203-AB12CD34',
          auto_return: 'approved',
          callback_url: 'https://api.horizon.co/api/webhooks/mercadopago',
        },
        payment_method: {
          not_allowed_types: ['ticket'],
        },
      },
    });
  });

  it('omite auto_return, callback_url e ítem de envío cuando es localhost HTTP y el envío es gratis', async () => {
    createOrderSpy.mockResolvedValueOnce({
      id: 'ORD01LOCAL',
      status: 'created',
      checkout_url:
        'https://www.mercadopago.com.co/checkout/v1/redirect?order_id=ORD01LOCAL',
      api_response: { status: 201, headers: [] },
    } as never);

    const provider = new MercadoPagoPaymentProvider({
      accessToken: 'TEST-local-token',
      frontendUrl: 'http://localhost:5173',
      backendPublicUrl: 'http://localhost:4000',
    });

    await provider.createCheckoutSession(
      buildCheckoutInput({
        totalCop: 210000,
        shippingCostCop: 0,
        items: [
          {
            sku: 'CAM-NEG-M',
            title: 'Pack Camisetas',
            pictureUrl: 'http://localhost:9000/insecure.webp',
            quantity: 3,
            unitPriceCop: 70000,
          },
        ],
      }),
    );

    const sentBody = createOrderSpy.mock.calls[0]?.[0]?.body;
    expect(sentBody?.items).toHaveLength(1);
    expect(sentBody?.items?.[0]?.picture_url).toBeUndefined();
    expect(sentBody?.config?.online).toBeUndefined();
  });

  it('cancela una orden previa en Mercado Pago (/v1/orders/{id}/cancel) en modo best-effort sin propagar errores', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    cancelOrderSpy
      .mockResolvedValueOnce({ id: 'ORD-OLD-1', status: 'cancelled' } as never)
      .mockRejectedValueOnce(
        new MercadoPagoError({ status: 409, message: 'Already cancelled\r\nFakeLine' }),
      );

    const provider = new MercadoPagoPaymentProvider({
      accessToken: 'TEST-token',
      frontendUrl: 'http://localhost:5173',
    });

    await expect(
      provider.cancelCheckoutSession('ORD-OLD-1'),
    ).resolves.toBeUndefined();
    await expect(
      provider.cancelCheckoutSession('ORD-OLD-2'),
    ).resolves.toBeUndefined();

    expect(cancelOrderSpy).toHaveBeenCalledTimes(2);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(String(warnSpy.mock.calls[0]?.[0])).not.toContain('\r\n');
    warnSpy.mockRestore();
  });

  it('lanza 503 PAYMENT_PROVIDER_UNAVAILABLE si falta MP_ACCESS_TOKEN', async () => {
    const provider = new MercadoPagoPaymentProvider({
      accessToken: '   ',
      frontendUrl: 'http://localhost:5173',
    });

    await expect(
      provider.createCheckoutSession(buildCheckoutInput()),
    ).rejects.toMatchObject({
      statusCode: 503,
      code: 'PAYMENT_PROVIDER_UNAVAILABLE',
    });
    expect(createOrderSpy).not.toHaveBeenCalled();
  });

  it('lanza 500 PAYMENT_TOTAL_MISMATCH si la suma de ítems + envío no coincide con totalCop', async () => {
    const provider = new MercadoPagoPaymentProvider({
      accessToken: 'TEST-token',
      frontendUrl: 'http://localhost:5173',
    });

    await expect(
      provider.createCheckoutSession(
        buildCheckoutInput({
          totalCop: 999999,
        }),
      ),
    ).rejects.toMatchObject({
      statusCode: 500,
      code: 'PAYMENT_TOTAL_MISMATCH',
    });
    expect(createOrderSpy).not.toHaveBeenCalled();
  });

  it('envuelve errores del SDK de Mercado Pago en 502 PAYMENT_GATEWAY_ERROR sanitizando saltos de línea', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    createOrderSpy.mockRejectedValueOnce(
      new MercadoPagoError({
        status: 401,
        message: 'Invalid credentials\r\nForged log line',
      }),
    );

    const provider = new MercadoPagoPaymentProvider({
      accessToken: 'TEST-secret-token',
      frontendUrl: 'http://localhost:5173',
    });

    await expect(
      provider.createCheckoutSession(buildCheckoutInput()),
    ).rejects.toMatchObject({
      statusCode: 502,
      code: 'PAYMENT_GATEWAY_ERROR',
    });

    expect(String(consoleSpy.mock.calls[0]?.[0])).not.toContain('\r\n');
    expect(String(consoleSpy.mock.calls[0]?.[0])).not.toContain(
      'TEST-secret-token',
    );
    consoleSpy.mockRestore();
  });

  it('consulta el estado real de una orden vía GET /v1/orders/{id} (getOrderStatus)', async () => {
    const getOrderSpy = vi.spyOn(Order.prototype, 'get').mockResolvedValueOnce({
      id: 'ORDTST01M8YD',
      status: 'processed',
      status_detail: 'accredited',
      external_reference: '550e8400-e29b-41d4-a716-446655440000',
      total_amount: '87250',
      total_paid_amount: '87250',
      transactions: {
        payments: [{ id: 'PAY01M8YD', status: 'processed', paid_amount: '87250' }],
      },
      api_response: { status: 200, headers: [] },
    } as never);

    const provider = new MercadoPagoPaymentProvider({
      accessToken: 'TEST-token',
      frontendUrl: 'http://localhost:5173',
    });

    const verified = await provider.getOrderStatus('ORDTST01M8YD');

    expect(getOrderSpy).toHaveBeenCalledWith({ id: 'ORDTST01M8YD' });
    expect(verified).toMatchObject({
      resourceType: 'order',
      resourceId: 'ORDTST01M8YD',
      externalReference: '550e8400-e29b-41d4-a716-446655440000',
      paymentTransactionId: 'PAY01M8YD',
      status: 'processed',
      statusDetail: 'accredited',
      totalAmountCop: 87250,
      paidAmountCop: 87250,
    });
  });
});
