import {
  MercadoPagoConfig,
  MercadoPagoError,
  Order,
  Payment,
} from 'mercadopago';
import type { CreateOrderRequest } from 'mercadopago/dist/clients/order/create/types.js';
import { env } from '../../../config/env.js';
import { AppError } from '../../errors/AppError.js';
import { sanitizeForLog } from '../../utils/logSanitizer.js';
import type {
  CheckoutSessionResult,
  CreateCheckoutSessionInput,
  IPaymentProvider,
  VerifiedExternalPaymentState,
} from './payment.interface.js';

export interface MercadoPagoProviderOptions {
  accessToken?: string;
  frontendUrl?: string;
  backendPublicUrl?: string;
  expirationTime?: string;
  statementDescriptor?: string;
}

/**
 * Divide un nombre completo en `first_name` y `last_name` para `payer` en Mercado Pago Orders API.
 */
function splitFullName(fullName: string): {
  firstName: string;
  lastName?: string;
} {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = parts[0] ?? 'Cliente';
  const lastName = parts.length > 1 ? parts.slice(1).join(' ') : undefined;
  return { firstName, lastName };
}

/**
 * Formatea un entero COP a cadena sin decimales según la regla de Mercado Pago Colombia (`MCO`):
 * En moneda `COP` no se admiten centavos/decimales en `unit_price` ni en `total_amount`.
 */
function formatCopAmountString(amountCop: number): string {
  const rounded = Math.round(amountCop);
  if (!Number.isSafeInteger(rounded) || rounded <= 0) {
    throw new AppError(
      'El monto en COP para Mercado Pago debe ser un entero positivo.',
      500,
      'INVALID_PAYMENT_AMOUNT',
    );
  }
  return String(rounded);
}

/**
 * Implementación oficial de Checkout Pro sobre **Mercado Pago Orders API (`POST /v1/orders`)**.
 *
 * Decisiones técnicas clave documentadas:
 * 1. **Migración desde Preferences API:** Usa el cliente `Order` (`POST /v1/orders`) con
 *    `type: "online"` y `processing_mode: "manual"`, que retorna `checkout_url` para redirigir
 *    al comprador al entorno seguro de Checkout Pro sin usar `/checkout/preferences` (en retiro).
 * 2. **Expiración acotada (`PT10M` por defecto):** El link de pago caduca a los 10 minutos
 *    (`MP_ORDER_EXPIRATION`), sincronizado con la reserva atómica temporal de stock para que
 *    ningún comprador pague sobre inventario agotado o promociones finalizadas.
 * 3. **Aislamiento de concurrencia e idempotencia:** El SDK `mercadopago` v3 muta `config.options`
 *    internamente en `Order.create()`. Por ello se instancia un `MercadoPagoConfig` fresco por
 *    operación con `idempotencyKey` determinística (`hz-order-${orderId}` -> `X-Idempotency-Key`).
 * 4. **Exactitud matemática en COP (`MCO`):** En Colombia los montos son enteros sin decimales y
 *    `total_amount` debe igualar exactamente `sum(items[].unit_price * items[].quantity)`.
 * 5. **Sanitización de logs (CWE-117):** Ninguna respuesta de error externo se registra con saltos
 *    de línea ni caracteres de control, y el `accessToken` jamás se expone.
 */
export class MercadoPagoPaymentProvider implements IPaymentProvider {
  private readonly accessToken?: string;
  private readonly frontendUrl: string;
  private readonly backendPublicUrl?: string;
  private readonly expirationTime: string;
  private readonly statementDescriptor: string;

  constructor(options: MercadoPagoProviderOptions = {}) {
    this.accessToken = options.accessToken ?? env.MP_ACCESS_TOKEN;
    this.frontendUrl = (options.frontendUrl ?? env.FRONTEND_URL).replace(
      /\/+$/,
      '',
    );
    this.backendPublicUrl =
      options.backendPublicUrl ?? env.BACKEND_PUBLIC_URL;
    this.expirationTime = options.expirationTime ?? env.MP_ORDER_EXPIRATION;
    this.statementDescriptor = options.statementDescriptor ?? 'HORIZON';
  }

  private createOrderClient(idempotencyKey: string): Order {
    const token = this.accessToken?.trim();
    if (!token) {
      throw new AppError(
        'El pago en línea con Mercado Pago no está disponible temporalmente.',
        503,
        'PAYMENT_PROVIDER_UNAVAILABLE',
      );
    }

    const mpConfig = new MercadoPagoConfig({
      accessToken: token,
      options: {
        timeout: 10_000,
        idempotencyKey,
      },
    });

    return new Order(mpConfig);
  }

  async createCheckoutSession(
    input: CreateCheckoutSessionInput,
  ): Promise<CheckoutSessionResult> {
    const orderClient = this.createOrderClient(`hz-order-${input.orderId}`);

    const mpItems: NonNullable<CreateOrderRequest['items']> = input.items.map(
      (item) => ({
        external_code: item.sku,
        title: item.title,
        description: item.description,
        ...(item.pictureUrl && item.pictureUrl.startsWith('https://')
          ? { picture_url: item.pictureUrl }
          : {}),
        quantity: item.quantity,
        unit_price: formatCopAmountString(item.unitPriceCop),
      }),
    );

    if (input.shippingCostCop > 0) {
      mpItems.push({
        external_code: 'SHIPPING-COP',
        title: 'Costo de envío nacional',
        quantity: 1,
        unit_price: formatCopAmountString(input.shippingCostCop),
      });
    }

    // Invariante exigida por POST /v1/orders: sum(unit_price * quantity) === total_amount
    const computedItemsSum = mpItems.reduce(
      (acc, item) => acc + Number(item.unit_price) * (item.quantity ?? 1),
      0,
    );
    const expectedTotal = Math.round(input.totalCop);

    if (computedItemsSum !== expectedTotal) {
      throw new AppError(
        'Inconsistencia interna al construir el total de la orden para Mercado Pago.',
        500,
        'PAYMENT_TOTAL_MISMATCH',
      );
    }

    const encodedOrderNumber = encodeURIComponent(input.orderNumber);
    const isFrontendPublicHttps =
      this.frontendUrl.startsWith('https://') &&
      !this.frontendUrl.includes('localhost') &&
      !this.frontendUrl.includes('127.0.0.1');
    const cleanBackendUrl = this.backendPublicUrl?.trim().replace(/\/+$/, '');
    const isBackendPublicHttps = Boolean(
      cleanBackendUrl &&
        cleanBackendUrl.startsWith('https://') &&
        !cleanBackendUrl.includes('localhost') &&
        !cleanBackendUrl.includes('127.0.0.1'),
    );

    const { firstName, lastName } = splitFullName(input.payer.fullName);

    // En POST /v1/orders Mercado Pago exige HTTPS público en success_url/pending_url/failure_url/callback_url.
    // En desarrollo local (http://localhost) se omiten para permitir pruebas inmediatas sin error 400.
    const onlineConfig =
      isFrontendPublicHttps || isBackendPublicHttps
        ? {
            ...(isFrontendPublicHttps
              ? {
                  success_url: `${this.frontendUrl}/checkout/resultado?status=success&orderNumber=${encodedOrderNumber}`,
                  pending_url: `${this.frontendUrl}/checkout/resultado?status=pending&orderNumber=${encodedOrderNumber}`,
                  failure_url: `${this.frontendUrl}/checkout/resultado?status=failure&orderNumber=${encodedOrderNumber}`,
                  auto_return: 'approved' as const,
                }
              : {}),
            ...(isBackendPublicHttps
              ? { callback_url: `${cleanBackendUrl}/api/webhooks/mercadopago` }
              : {}),
          }
        : undefined;

    const body: CreateOrderRequest = {
      type: 'online',
      processing_mode: 'manual',
      currency: 'COP',
      external_reference: input.orderId,
      description: `Pedido ${input.orderNumber}`,
      expiration_time: this.expirationTime,
      total_amount: formatCopAmountString(expectedTotal),
      payer: {
        email: input.payer.email.trim().toLowerCase(),
        first_name: firstName,
        ...(lastName ? { last_name: lastName } : {}),
      },
      items: mpItems,
      config: {
        statement_descriptor: this.statementDescriptor,
        ...(onlineConfig ? { online: onlineConfig } : {}),
        // Excluye medios offline tipo cupón (Efecty) incompatibles con reserva corta de 10 min
        payment_method: {
          not_allowed_types: ['ticket'],
        },
      },
    };

    try {
      const response = await orderClient.create({ body });

      if (!response.id || !response.checkout_url) {
        throw new AppError(
          'Mercado Pago no devolvió una URL de pago válida para la orden.',
          502,
          'PAYMENT_GATEWAY_INVALID_RESPONSE',
        );
      }

      return {
        externalOrderId: response.id,
        checkoutUrl: response.checkout_url,
        status: response.status ?? 'created',
      };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      if (error instanceof MercadoPagoError) {
        console.error(
          `[MERCADOPAGO ORDERS ERROR] order=${sanitizeForLog(input.orderNumber, 40)} status=${error.status} msg=${sanitizeForLog(error.message)}`,
        );
      } else {
        console.error(
          `[MERCADOPAGO UNEXPECTED ERROR] order=${sanitizeForLog(input.orderNumber, 40)} msg=${sanitizeForLog(error)}`,
        );
      }

      throw new AppError(
        'No pudimos conectar con Mercado Pago en este momento. Intenta nuevamente en unos segundos.',
        502,
        'PAYMENT_GATEWAY_ERROR',
      );
    }
  }

  async cancelCheckoutSession(externalOrderId: string): Promise<void> {
    const cleanId = externalOrderId.trim();
    if (!cleanId || !this.accessToken?.trim()) {
      return;
    }

    try {
      const orderClient = this.createOrderClient(`hz-cancel-${cleanId}`);
      await orderClient.cancel({ id: cleanId });
    } catch (error) {
      // Best-effort: si ya estaba expirada o en transición en MP, registramos de forma segura sin abortar el nuevo cobro
      console.warn(
        `[MERCADOPAGO CANCEL WARN] externalOrderId=${sanitizeForLog(cleanId, 64)} msg=${sanitizeForLog(error)}`,
      );
    }
  }

  /**
   * Consulta servidor-a-servidor `GET /v1/orders/{id}` tras validar la firma HMAC del webhook (HU-16).
   */
  async getOrderStatus(
    externalOrderId: string,
  ): Promise<VerifiedExternalPaymentState> {
    const cleanId = externalOrderId.trim();
    const orderClient = this.createOrderClient(`hz-get-order-${cleanId}`);

    try {
      const response = await orderClient.get({ id: cleanId });
      const firstPayment = response.transactions?.payments?.[0];
      const totalAmountCop = Math.round(Number(response.total_amount ?? 0));
      const paidAmountCop = Math.round(
        Number(
          response.total_paid_amount ??
            firstPayment?.paid_amount ??
            (response.status === 'processed' ? response.total_amount : 0),
        ),
      );

      return {
        resourceType: 'order',
        resourceId: response.id ?? cleanId,
        externalReference: response.external_reference ?? null,
        paymentTransactionId: firstPayment?.id ?? response.id ?? cleanId,
        status: (response.status ?? 'unknown').toLowerCase(),
        statusDetail: response.status_detail?.toLowerCase() ?? null,
        totalAmountCop: Number.isFinite(totalAmountCop) ? totalAmountCop : 0,
        paidAmountCop: Number.isFinite(paidAmountCop) ? paidAmountCop : 0,
        rawSnapshot: {
          id: response.id ?? cleanId,
          status: response.status ?? null,
          status_detail: response.status_detail ?? null,
          external_reference: response.external_reference ?? null,
          total_amount: response.total_amount ?? null,
          total_paid_amount: response.total_paid_amount ?? null,
          payment_id: firstPayment?.id ?? null,
          payment_status: firstPayment?.status ?? null,
        },
      };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      console.error(
        `[MERCADOPAGO GET ORDER ERROR] msg=${sanitizeForLog(error)}`,
      );
      throw new AppError(
        'No fue posible verificar el estado de la orden en Mercado Pago.',
        502,
        'PAYMENT_GATEWAY_ERROR',
      );
    }
  }

  /**
   * Consulta servidor-a-servidor `GET /v1/payments/{id}` como respaldo para notificaciones de tópico `payment`.
   */
  async getPaymentStatus(
    paymentId: string,
  ): Promise<VerifiedExternalPaymentState> {
    const cleanId = paymentId.trim();
    const token = this.accessToken?.trim();
    if (!token) {
      throw new AppError(
        'El pago en línea con Mercado Pago no está disponible temporalmente.',
        503,
        'PAYMENT_PROVIDER_UNAVAILABLE',
      );
    }

    const paymentClient = new Payment(
      new MercadoPagoConfig({
        accessToken: token,
        options: { timeout: 10_000 },
      }),
    );

    try {
      const response = await paymentClient.get({ id: cleanId });
      const totalAmountCop = Math.round(
        Number(response.transaction_amount ?? 0),
      );
      const paidAmountCop = Math.round(
        Number(
          response.transaction_details?.total_paid_amount ??
            (response.status === 'approved' ? response.transaction_amount : 0),
        ),
      );

      return {
        resourceType: 'payment',
        resourceId: String(response.id ?? cleanId),
        externalReference: response.external_reference ?? null,
        paymentTransactionId: String(response.id ?? cleanId),
        status: (response.status ?? 'unknown').toLowerCase(),
        statusDetail: response.status_detail?.toLowerCase() ?? null,
        totalAmountCop: Number.isFinite(totalAmountCop) ? totalAmountCop : 0,
        paidAmountCop: Number.isFinite(paidAmountCop) ? paidAmountCop : 0,
        rawSnapshot: {
          id: response.id ?? cleanId,
          status: response.status ?? null,
          status_detail: response.status_detail ?? null,
          external_reference: response.external_reference ?? null,
          transaction_amount: response.transaction_amount ?? null,
        },
      };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      console.error(
        `[MERCADOPAGO GET PAYMENT ERROR] msg=${sanitizeForLog(error)}`,
      );
      throw new AppError(
        'No fue posible verificar el estado del pago en Mercado Pago.',
        502,
        'PAYMENT_GATEWAY_ERROR',
      );
    }
  }
}
