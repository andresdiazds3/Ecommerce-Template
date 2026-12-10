import {
  InvalidWebhookSignatureError,
  SignatureFailureReason,
  WebhookSignatureValidator,
} from 'mercadopago';
import { env } from '../../config/env.js';
import type { OrderStatus, Prisma } from '../../generated/prisma/client.js';
import type { DbClient } from '../../shared/db/prisma.js';
import { AppError } from '../../shared/errors/AppError.js';
import type { IEmailProvider } from '../../shared/providers/email/email.interface.js';
import type {
  IPaymentProvider,
  VerifiedExternalPaymentState,
} from '../../shared/providers/payments/payment.interface.js';
import { sanitizeForLog } from '../../shared/utils/logSanitizer.js';
import type { SettingsRepository } from '../settings/settings.repository.js';
import type {
  IncomingMercadoPagoWebhook,
  WebhookOrderRecord,
  WebhookProcessResult,
} from './webhooks.dto.js';
import type { WebhooksRepository } from './webhooks.repository.js';

/** Ventana máxima permitida de desfase del timestamp `ts` en `x-signature` (anti-replay: 15 min). */
const MAX_SIGNATURE_DRIFT_MS = 15 * 60 * 1000;

const APPROVED_STATUSES = new Set(['processed', 'approved']);
const TERMINAL_FAILURE_STATUSES = new Set([
  'canceled',
  'cancelled',
  'expired',
  'failed',
  'rejected',
]);
const FINAL_PAID_ORDER_STATUSES = new Set<OrderStatus>([
  'PAID',
  'PAID_OUT_OF_STOCK',
  'PREPARING',
  'SHIPPED',
  'DELIVERED',
]);

/**
 * Extrae el timestamp `ts` de la cabecera `x-signature` y lo normaliza a milisegundos,
 * soportando tanto formato Unix en segundos (10 dígitos) como en milisegundos (13 dígitos)
 * emitido por la Orders API de Mercado Pago.
 */
function parseSignatureTimestampMs(xSignature: string): number | null {
  for (const part of xSignature.split(',')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim().toLowerCase();
    const val = part.slice(eq + 1).trim();
    if (key === 'ts' && /^\d+$/.test(val)) {
      const numeric = Number(val);
      // 13+ dígitos => milisegundos; 10 dígitos => segundos
      return val.length >= 13 ? numeric : numeric * 1000;
    }
  }
  return null;
}

/**
 * Servicio de procesamiento seguro de Webhooks de Mercado Pago (HU-16 / RF-12 / AGENTS.md #3).
 *
 * ============================================================================
 * FLUJO DE SEGURIDAD E IDEMPOTENCIA DE WEBHOOKS MERCADO PAGO
 * ============================================================================
 * 1. **Validación HMAC-SHA256 en tiempo constante (`timingSafeEqual`):**
 *    Verifica `x-signature` con `WebhookSignatureValidator` del SDK oficial usando
 *    `MP_WEBHOOK_SECRET` y verifica ventana anti-replay del timestamp `ts` (15 min)
 *    soportando segundos y milisegundos antes de ejecutar cualquier consulta externa o DB.
 * 2. **Verificación servidor-a-servidor (Zero Trust sobre el body):**
 *    Nunca confía en el estado enviado en el payload; consulta `GET /v1/orders/{id}`
 *    (Orders API) o `GET /v1/payments/{id}` (Payments API) con `MP_ACCESS_TOKEN`.
 * 3. **Idempotencia por transición (`resourceType:resourceId:status`):**
 *    Persiste la llave única en `webhook_events.mp_payment_id` (`@unique`). Esto permite
 *    procesar `order.created` y luego `order.processed` sobre la misma orden `ORD...`, pero
 *    bloquea cualquier reintento duplicado de la misma transición devolviendo `200 OK`.
 * 4. **Integridad financiera y de inventario:**
 *    Verifica `paidAmountCop >= order.total`, confirma `PAID` si el stock ya estaba reservado
 *    (`stockDeducted = true`), descuenta atómicamente o marca `PAID_OUT_OF_STOCK` si el pago
 *    llegó fuera de ventana, y libera stock al instante si Mercado Pago reporta `expired`/`canceled`.
 */
export class WebhooksService {
  private readonly webhookSecret?: string;
  private readonly nowFn: () => number;

  constructor(
    private readonly webhooksRepo: WebhooksRepository,
    private readonly paymentProvider: IPaymentProvider,
    private readonly emailProvider: IEmailProvider,
    options: {
      webhookSecret?: string;
      now?: () => number;
      settingsRepo?: Pick<SettingsRepository, 'getOrCreate'>;
    } = {},
  ) {
    this.webhookSecret = options.webhookSecret ?? env.MP_WEBHOOK_SECRET;
    this.nowFn = options.now ?? (() => Date.now());
    this.settingsRepo = options.settingsRepo;
  }

  private readonly settingsRepo?: Pick<SettingsRepository, 'getOrCreate'>;

  /**
   * Valida la firma HMAC-SHA256 de Mercado Pago en tiempo constante y la vigencia del timestamp.
   */
  private verifySignature(
    xSignature: string | undefined,
    xRequestId: string | undefined,
    dataId: string | undefined,
  ): void {
    const secret = this.webhookSecret?.trim();
    if (!secret) {
      throw new AppError(
        'Webhook secret de Mercado Pago no configurado en el servidor.',
        503,
        'WEBHOOK_SECRET_NOT_CONFIGURED',
      );
    }

    const validateWithDataId = (candidateId: string | undefined): void => {
      WebhookSignatureValidator.validate({
        xSignature,
        xRequestId,
        dataId: candidateId,
        secret,
      });
    };

    try {
      validateWithDataId(dataId);
    } catch (error) {
      // Mercado Pago firma `data.id` en minúsculas cuando es alfanumérico (ej. `ORDTST...` -> `ordtst...`)
      const canRetryLowercase =
        error instanceof InvalidWebhookSignatureError &&
        error.reason === SignatureFailureReason.SignatureMismatch &&
        typeof dataId === 'string' &&
        dataId !== dataId.toLowerCase();

      if (canRetryLowercase) {
        try {
          validateWithDataId(dataId.toLowerCase());
        } catch (retryError) {
          this.logAndThrowInvalidSignature(retryError, xRequestId);
        }
      } else {
        this.logAndThrowInvalidSignature(error, xRequestId);
      }
    }

    // Ventana anti-replay soportando `ts` en segundos (10 dígitos) o milisegundos (13 dígitos)
    if (xSignature) {
      const tsMs = parseSignatureTimestampMs(xSignature);
      if (tsMs !== null) {
        const driftMs = Math.abs(this.nowFn() - tsMs);
        if (driftMs > MAX_SIGNATURE_DRIFT_MS) {
          console.warn(
            '[WEBHOOK SIGNATURE REJECTED] reason=TimestampOutOfTolerance',
          );
          throw AppError.unauthorized('Firma de webhook expirada o inválida');
        }
      }
    }
  }

  private logAndThrowInvalidSignature(
    error: unknown,
    _xRequestId: string | undefined,
  ): never {
    const reason =
      error instanceof InvalidWebhookSignatureError
        ? error.reason
        : 'UnknownSignatureError';
    console.warn(
      `[WEBHOOK SIGNATURE REJECTED] reason=${sanitizeForLog(reason, 64)}`,
    );
    throw AppError.unauthorized('Firma de webhook inválida');
  }

  /**
   * Resuelve el tipo de recurso (`order` o `payment`) y el ID notificado por Mercado Pago.
   */
  private extractNotificationTarget(input: IncomingMercadoPagoWebhook): {
    resourceType: 'order' | 'payment' | null;
    resourceId: string | undefined;
    topicLabel: string;
  } {
    const rawTopic = (
      input.body.type ??
      input.body.topic ??
      input.queryTopic ??
      ''
    )
      .trim()
      .toLowerCase();

    const rawDataId =
      input.queryDataId ??
      (input.body.data?.id !== undefined
        ? String(input.body.data.id)
        : undefined) ??
      (input.body.id !== undefined ? String(input.body.id) : undefined);

    const resourceId = rawDataId?.trim() || undefined;

    if (rawTopic === 'order' || rawTopic.startsWith('order.')) {
      return { resourceType: 'order', resourceId, topicLabel: rawTopic };
    }
    if (rawTopic === 'payment' || rawTopic.startsWith('payment.')) {
      return { resourceType: 'payment', resourceId, topicLabel: rawTopic };
    }

    return {
      resourceType: null,
      resourceId,
      topicLabel: rawTopic || 'unknown',
    };
  }

  /**
   * Procesa una notificación entrante de Mercado Pago (`POST /api/webhooks/mercadopago`).
   */
  async handleMercadoPagoWebhook(
    input: IncomingMercadoPagoWebhook,
  ): Promise<WebhookProcessResult> {
    const target = this.extractNotificationTarget(input);

    // Paso 1: Validar firma HMAC-SHA256 antes de tocar red externa o base de datos
    this.verifySignature(
      input.xSignature,
      input.xRequestId,
      input.queryDataId ?? target.resourceId,
    );

    if (!target.resourceType || !target.resourceId) {
      return {
        status: 'ignored',
        reason: `UNSUPPORTED_TOPIC:${target.topicLabel}`,
      };
    }

    // Paso 2: Consultar el estado real servidor-a-servidor en Mercado Pago
    const verified: VerifiedExternalPaymentState =
      target.resourceType === 'order'
        ? await this.paymentProvider.getOrderStatus(target.resourceId)
        : await this.paymentProvider.getPaymentStatus(target.resourceId);

    const eventKey = `${verified.resourceType}:${verified.resourceId}:${verified.status}`;

    // Paso 3: Verificación rápida de idempotencia previa a abrir transacción
    const existingEvent = await this.webhooksRepo.findEventByKey(eventKey);
    if (existingEvent) {
      return {
        status: 'duplicate',
        eventKey,
        orderId: existingEvent.orderId ?? undefined,
      };
    }

    // Paso 4: Transacción ACID — registrar evento único + aplicar transición de orden
    let orderForConfirmationEmail: WebhookOrderRecord | null = null;
    let orderForAdminAlert: { order: WebhookOrderRecord; status: OrderStatus } | null =
      null;

    const txResult = await this.webhooksRepo.withTransaction(async (tx) => {
      const order = await this.webhooksRepo.findOrderForWebhook(
        verified.externalReference,
        verified.resourceId,
        tx,
      );

      const createdEvent = await this.webhooksRepo.createWebhookEvent(
        {
          idempotencyKey: eventKey,
          orderId: order?.id ?? null,
          topic: target.topicLabel,
          mpStatus: verified.status,
          payload: verified.rawSnapshot as Prisma.InputJsonValue,
        },
        tx,
      );

      if (!createdEvent) {
        return {
          status: 'duplicate' as const,
          eventKey,
          orderId: order?.id,
        };
      }

      if (!order) {
        return {
          status: 'ignored' as const,
          eventKey,
          reason: 'ORDER_NOT_FOUND',
        };
      }

      const finalStatus = await this.applyOrderTransition(
        order,
        verified,
        tx,
      );

      if (finalStatus === 'PAID' && order.status !== 'PAID') {
        orderForConfirmationEmail = order;
        orderForAdminAlert = { order, status: 'PAID' };
      } else if (
        finalStatus === 'PAID_OUT_OF_STOCK' &&
        order.status !== 'PAID_OUT_OF_STOCK'
      ) {
        orderForAdminAlert = { order, status: 'PAID_OUT_OF_STOCK' };
      }

      return {
        status: 'processed' as const,
        eventKey,
        orderId: order.id,
        orderNumber: order.orderNumber,
        orderStatus: finalStatus,
      };
    });

    // Paso 5: Correos transaccionales (comprador + dueño si está configurado) en best-effort fuera de la transacción DB
    if (orderForConfirmationEmail || orderForAdminAlert) {
      const settings = this.settingsRepo
        ? await this.settingsRepo.getOrCreate().catch(() => null)
        : null;
      const emailTasks: Array<Promise<void>> = [];

      if (orderForConfirmationEmail) {
        const paidOrder: WebhookOrderRecord = orderForConfirmationEmail;
        emailTasks.push(
          this.emailProvider
            .sendOrderConfirmation(paidOrder.customerEmail, {
              orderNumber: paidOrder.orderNumber,
              customerName: paidOrder.customerName,
              paymentMethod: 'MERCADO_PAGO',
              total: paidOrder.total,
              storeName: settings?.storeName,
              items: paidOrder.items.map((item) => ({
                productName: item.productName,
                variantLabel: item.variantLabel,
                quantity: item.quantity,
                lineTotal: item.lineTotal,
              })),
            })
            .catch((emailError: unknown) => {
              console.error(
                `[WEBHOOK EMAIL WARN] order=${sanitizeForLog(paidOrder.orderNumber, 40)} msg=${sanitizeForLog(emailError)}`,
              );
            }),
        );
      }

      const notificationEmail = settings?.orderNotificationEmail?.trim();
      if (orderForAdminAlert && notificationEmail) {
        const alertPayload: { order: WebhookOrderRecord; status: OrderStatus } =
          orderForAdminAlert;
        emailTasks.push(
          this.emailProvider
            .sendAdminNewOrderNotification(notificationEmail, {
              orderNumber: alertPayload.order.orderNumber,
              status: alertPayload.status,
              paymentMethod: 'MERCADO_PAGO',
              customerName: alertPayload.order.customerName,
              customerEmail: alertPayload.order.customerEmail,
              whatsappPhone: alertPayload.order.whatsappPhone ?? '',
              shippingCity: alertPayload.order.shippingCity ?? '',
              shippingAddress: alertPayload.order.shippingAddress ?? '',
              total: alertPayload.order.total,
              storeName: settings?.storeName,
              items: alertPayload.order.items.map((item) => ({
                productName: item.productName,
                variantLabel: item.variantLabel,
                quantity: item.quantity,
                lineTotal: item.lineTotal,
              })),
            })
            .catch((emailError: unknown) => {
              console.error(
                `[WEBHOOK ADMIN EMAIL WARN] order=${sanitizeForLog(alertPayload.order.orderNumber, 40)} msg=${sanitizeForLog(emailError)}`,
              );
            }),
        );
      }

      if (emailTasks.length > 0) {
        await Promise.all(emailTasks);
      }
    }

    return txResult;
  }

  /**
   * Aplica la transición de estado sobre la orden local según el estado verificado en Mercado Pago.
   */
  private async applyOrderTransition(
    order: WebhookOrderRecord,
    verified: VerifiedExternalPaymentState,
    tx: DbClient,
  ): Promise<OrderStatus> {
    if (APPROVED_STATUSES.has(verified.status)) {
      if (FINAL_PAID_ORDER_STATUSES.has(order.status)) {
        return order.status;
      }

      // Integridad financiera: el monto acreditado debe cubrir el total calculado en PostgreSQL
      if (verified.paidAmountCop < order.total) {
        const alertNote = `ALERTA WEBHOOK: Monto acreditado ($${verified.paidAmountCop} COP) inferior al total del pedido ($${order.total} COP). Revisión manual requerida.`;
        await this.webhooksRepo.recordPaymentMismatchAlert(
          order.id,
          alertNote,
          tx,
        );
        return order.status;
      }

      const paymentRef = verified.paymentTransactionId ?? verified.resourceId;

      // Caso principal (HU-15): el stock ya estaba reservado atómicamente para esta orden
      if (order.stockDeducted) {
        await this.webhooksRepo.markOrderPaid(order.id, paymentRef, true, tx);
        return 'PAID';
      }

      // Modo sin control de inventario (FIX-04): confirmar PAID sin descontar stock ni marcar PAID_OUT_OF_STOCK
      const storeSettings = this.settingsRepo
        ? await this.settingsRepo.getOrCreate(tx)
        : null;
      const trackInventory = storeSettings?.trackInventory ?? true;
      const enableCategories = storeSettings?.enableCategories ?? true;

      if (!trackInventory) {
        const variantIds = order.items
          .map((item) => item.variantId)
          .filter((id): id is string => Boolean(id));
        const hasInactiveItems =
          typeof this.webhooksRepo.hasInactiveCatalogItems === 'function'
            ? await this.webhooksRepo.hasInactiveCatalogItems(
                variantIds,
                tx,
                enableCategories,
              )
            : false;

        await this.webhooksRepo.markOrderPaid(
          order.id,
          paymentRef,
          false,
          tx,
          hasInactiveItems
            ? 'ALERTA: Uno o más productos de este pedido fueron desactivados mientras el pago estaba en curso. Confirma disponibilidad con el comprador.'
            : undefined,
        );
        return 'PAID';
      }

      // Caso extremo (pago tardío tras liberación de reserva): intentar descuento atómico o caer en PAID_OUT_OF_STOCK
      const deducted = await this.tryAtomicStockDeduction(order, tx);
      if (deducted) {
        await this.webhooksRepo.markOrderPaid(order.id, paymentRef, true, tx);
        return 'PAID';
      }

      await this.webhooksRepo.markOrderPaidOutOfStock(
        order.id,
        paymentRef,
        'Pago acreditado en Mercado Pago después de agotarse el inventario disponible. Requiere reembolso o reposición.',
        tx,
      );
      return 'PAID_OUT_OF_STOCK';
    }

    if (TERMINAL_FAILURE_STATUSES.has(verified.status)) {
      if (order.status === 'PENDING') {
        await this.webhooksRepo.cancelPendingOrderAndRestoreStock(
          order,
          `Cancelada automáticamente por notificación Mercado Pago (${verified.status}).`,
          tx,
        );
        return 'CANCELLED';
      }
      return order.status;
    }

    return order.status;
  }

  /**
   * Intenta descontar atómicamente todas las líneas de la orden dentro de `tx`.
   * Si alguna variante no alcanza stock suficiente, revierte las líneas ya descontadas
   * dentro de la misma transacción para evitar descuentos parciales antes de marcar `PAID_OUT_OF_STOCK`.
   */
  private async tryAtomicStockDeduction(
    order: WebhookOrderRecord,
    tx: DbClient,
  ): Promise<boolean> {
    const itemsToDeduct = [...order.items]
      .filter((item): item is WebhookOrderRecord['items'][number] & { variantId: string } =>
        Boolean(item.variantId),
      )
      .sort((a, b) => a.variantId.localeCompare(b.variantId));

    const alreadyDeducted: Array<{ variantId: string; quantity: number }> = [];

    for (const item of itemsToDeduct) {
      const ok = await this.webhooksRepo.reserveVariantStock(
        item.variantId,
        item.quantity,
        tx,
      );
      if (!ok) {
        for (const prev of alreadyDeducted) {
          await this.webhooksRepo.restoreVariantStock(
            prev.variantId,
            prev.quantity,
            tx,
          );
        }
        return false;
      }
      alreadyDeducted.push({
        variantId: item.variantId,
        quantity: item.quantity,
      });
    }

    return true;
  }
}
