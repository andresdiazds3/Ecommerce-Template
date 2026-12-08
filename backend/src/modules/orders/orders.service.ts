import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import type {
  OrderStatus,
  PaymentMethod,
} from '../../generated/prisma/client.js';
import type { DbClient } from '../../shared/db/prisma.js';
import { AppError } from '../../shared/errors/AppError.js';
import type { IEmailProvider } from '../../shared/providers/email/email.interface.js';
import type { IPaymentProvider } from '../../shared/providers/payments/payment.interface.js';
import { sanitizeForLog } from '../../shared/utils/logSanitizer.js';
import { calculateVariantEffectivePrice } from '../../shared/utils/pricing.js';
import {
  calculateServerShipping,
  type ShippingRuleInput,
} from '../../shared/utils/shipping.js';
import { buildAdminWhatsAppUrl } from '../../shared/utils/whatsapp.js';
import type { AdminStoreSettings } from '../settings/settings.dto.js';
import type { SettingsRepository } from '../settings/settings.repository.js';
import {
  UNTRACKED_STOCK_CAP,
  type AdminOrdersQueryDto,
  type AdminOrdersSummaryCounts,
  type CachedCheckoutResponse,
  type CachedDirectCheckoutResponse,
  type CatalogDeactivationTarget,
  type CheckoutItemInputDto,
  type CheckoutQuoteDto,
  type CheckoutQuoteResult,
  type CreateDirectCheckoutResult,
  type CreateMercadoPagoCheckoutDto,
  type CreateMercadoPagoCheckoutResult,
  type EvaluatedCheckoutItem,
  type MyOrdersQueryDto,
  type PendingOrderWithReservation,
  type ShippingPricingConfig,
  type UpdateAdminOrderStatusDto,
} from './orders.dto.js';
import type { OrdersRepository } from './orders.repository.js';

/** Monto mínimo seguro en COP para evitar rechazos de PSE / redes bancarias en Colombia. */
const MIN_CHECKOUT_TOTAL_COP = 1_000;
/** Monto máximo seguro en COP (muy por debajo del límite `Int` de 32 bits en PostgreSQL). */
const MAX_CHECKOUT_TOTAL_COP = 200_000_000;

/** Ventana de caché para `Idempotency-Key` repetidas (evita órdenes duplicadas por reintentos de red). */
const IDEMPOTENCY_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_IDEMPOTENCY_CACHE_ENTRIES = 500;

/** Margen de seguridad (60 s) tras la expiración en Mercado Pago antes de liberar el stock reservado. */
const RESERVATION_RELEASE_BUFFER_MS = 60 * 1000;
/** Retención (72 h) antes de purgar físicamente intentos abandonados de Mercado Pago sin pago acreditado. */
const ABANDONED_MP_PURGE_RETENTION_MS = 72 * 60 * 60 * 1000;
/** Frecuencia mínima (1 h) entre purgas automáticas para no sobrecargar PostgreSQL. */
const ABANDONED_MP_PURGE_INTERVAL_MS = 60 * 60 * 1000;

/**
 * Convierte una duración ISO 8601 soportada (`PT10M`, `PT1H`, `P1D`) a milisegundos.
 * Mantiene sincronizada la ventana de reserva local con `MP_ORDER_EXPIRATION`.
 */
export function parseIsoDurationToMs(isoDuration: string): number {
  const minutesMatch = /^PT(\d+)M$/.exec(isoDuration);
  if (minutesMatch?.[1]) {
    return Number(minutesMatch[1]) * 60 * 1000;
  }
  const hoursMatch = /^PT(\d+)H$/.exec(isoDuration);
  if (hoursMatch?.[1]) {
    return Number(hoursMatch[1]) * 60 * 60 * 1000;
  }
  if (isoDuration === 'P1D') {
    return 24 * 60 * 60 * 1000;
  }
  return 10 * 60 * 1000;
}

/**
 * Servicio de dominio para Pedidos y Flujo de Checkout Server-Side (HU-14, HU-15).
 *
 * ============================================================================
 * DOCUMENTACIÓN DE RESERVA ATÓMICA TEMPORAL (10 MIN), CONCURRENCIA E IDEMPOTENCIA
 * ============================================================================
 * 1. **Fuente única de verdad en COP (`RF-10` / AGENTS.md Regla #1):**
 *    El navegador solo envía `{ variantId, quantity }[]`. El servidor recalcula desde PostgreSQL
 *    precios base, descuentos (`salePrice` / `discountPercent` / `priceOverride`), envío y total
 *    en enteros COP, validando cotas seguras (`1.000` a `200.000.000` COP).
 *
 * 2. **Reserva Atómica Temporal de Stock (`stock = 1` disputado por 2 personas):**
 *    Al confirmar el checkout (`POST /api/checkout/mercadopago`), dentro de `prisma.$transaction`
 *    se ejecuta `UPDATE product_variants SET stock = stock - quantity WHERE id = :id AND stock >= :qty`
 *    (ordenado por `variantId` para prevenir deadlocks) y la orden nace con `stockDeducted = true`.
 *    Si A y B compiten por la última unidad, SOLO A obtiene el link de Mercado Pago; B recibe
 *    inmediatamente `409 CONFLICT` sin que jamás se le cobre dinero ni se requieran reembolsos.
 *
 * 3. **Liberación instantánea para el propio comprador (`0 segundos` de espera):**
 *    Si el mismo comprador vuelve atrás para añadir otro producto o editar su dirección y vuelve
 *    a iniciar el checkout, dentro de la misma transacción se cancela su orden `PENDING` previa,
 *    se restauran al instante sus unidades reservadas y se anula su link viejo en Mercado Pago
 *    (`POST /v1/orders/{id}/cancel`).
 *
 * 4. **Expiración corta (`PT10M` = 10 min) + Liberación automática para terceros:**
 *    Si el comprador abandona el link sin pagar, Mercado Pago lo expira a los 10 minutos y
 *    `releaseExpiredMercadoPagoReservations()` cancela la orden y devuelve las unidades al stock
 *    de forma atómica e idempotente (sin riesgo de doble devolución ni de pisar órdenes `PAID`).
 *
 * 5. **Protección contra múltiples clics (`Idempotency-Key` + Coalescing en vuelo):**
 *    Ráfagas simultáneas con la misma huella comparten la misma promesa en curso y crean
 *    exactamente una orden; los reintentos de red con la misma `Idempotency-Key` devuelven la
 *    sesión ya creada sin duplicar cobros.
 */
export class OrdersService {
  private readonly inFlightCheckouts = new Map<
    string,
    Promise<CreateMercadoPagoCheckoutResult>
  >();
  private readonly idempotencyCache = new Map<string, CachedCheckoutResponse>();
  private readonly inFlightDirectCheckouts = new Map<
    string,
    Promise<CreateDirectCheckoutResult>
  >();
  private readonly directCheckoutIdempotencyCache = new Map<
    string,
    CachedDirectCheckoutResponse
  >();
  private readonly reservationTtlMs: number;
  private lastAbandonedPurgeAtMs = 0;

  constructor(
    private readonly ordersRepo: OrdersRepository,
    private readonly paymentProvider: IPaymentProvider,
    private readonly shippingConfig: ShippingPricingConfig = {
      flatRateCop: env.SHIPPING_FLAT_RATE_COP,
      freeThresholdCop: env.FREE_SHIPPING_THRESHOLD_COP,
      reservationTtlMs: parseIsoDurationToMs(env.MP_ORDER_EXPIRATION),
    },
    private readonly settingsRepo?: Pick<SettingsRepository, 'getOrCreate'>,
    private readonly emailProvider?: IEmailProvider,
  ) {
    this.reservationTtlMs =
      shippingConfig.reservationTtlMs ??
      parseIsoDurationToMs(env.MP_ORDER_EXPIRATION);
  }

  /** Resuelve la configuración comercial activa en PostgreSQL (o valores base en tests aislados). */
  private async resolveStoreSettings(
    tx?: DbClient,
  ): Promise<
    Pick<
      AdminStoreSettings,
      | 'storeName'
      | 'originCity'
      | 'shippingMode'
      | 'flatShippingCop'
      | 'localCityShippingCop'
      | 'nationalShippingCop'
      | 'freeShippingThresholdCop'
      | 'enableMercadoPago'
      | 'enableBankTransfer'
      | 'enableCashOnDelivery'
      | 'trackInventory'
      | 'whatsappMessageTemplate'
      | 'codEmailMessageTemplate'
      | 'orderNotificationEmail'
    >
  > {
    if (this.settingsRepo) {
      return this.settingsRepo.getOrCreate(tx);
    }

    return {
      storeName: env.STORE_NAME,
      originCity: 'Medellín',
      shippingMode: 'FLAT_NATIONAL',
      flatShippingCop: this.shippingConfig.flatRateCop,
      localCityShippingCop: this.shippingConfig.flatRateCop,
      nationalShippingCop: this.shippingConfig.flatRateCop,
      freeShippingThresholdCop: this.shippingConfig.freeThresholdCop,
      enableMercadoPago: true,
      enableBankTransfer: true,
      enableCashOnDelivery: true,
      trackInventory: true,
      whatsappMessageTemplate: null,
      codEmailMessageTemplate: null,
      orderNotificationEmail: null,
    };
  }

  /**
   * Genera un número de pedido legible y criptográficamente impredecible (`HZ-YYYYMMDD-XXXXXXXX`).
   * Con 4 bytes aleatorios (~4.294 millones de combinaciones/día) previene colisiones y enumeración.
   */
  private generateOrderNumber(now: Date = new Date()): string {
    const yyyy = String(now.getUTCFullYear());
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(now.getUTCDate()).padStart(2, '0');
    const randomHex = crypto.randomBytes(4).toString('hex').toUpperCase();
    return `HZ-${yyyy}${mm}${dd}-${randomHex}`;
  }

  /**
   * Calcula una huella SHA-256 determinística del payload de checkout para coalescing e idempotencia.
   * Garantiza que una misma `Idempotency-Key` nunca devuelva una sesión correspondiente a otro carrito.
   */
  private buildCheckoutFingerprint(
    dto: CreateMercadoPagoCheckoutDto,
    authenticatedUserId?: string,
  ): string {
    const sortedItems = [...dto.items]
      .sort((a, b) => a.variantId.localeCompare(b.variantId))
      .map((i) => `${i.variantId}:${i.quantity}`)
      .join(',');

    const canonical = JSON.stringify({
      u: authenticatedUserId ?? 'guest',
      e: dto.customerEmail,
      n: dto.customerName,
      p: dto.whatsappPhone,
      a: dto.shippingAddress,
      c: dto.shippingCity,
      notes: dto.shippingNotes,
      items: sortedItems,
    });

    return crypto.createHash('sha256').update(canonical).digest('hex');
  }

  private pruneTimedCache<T extends { expiresAt: number }>(
    cache: Map<string, T>,
    now = Date.now(),
  ): void {
    for (const [key, entry] of cache.entries()) {
      if (entry.expiresAt <= now) {
        cache.delete(key);
      }
    }

    while (cache.size >= MAX_IDEMPOTENCY_CACHE_ENTRIES) {
      const oldestKey = cache.keys().next().value;
      if (!oldestKey) break;
      cache.delete(oldestKey);
    }
  }

  /**
   * Reserva atómicamente todas las líneas ordenadas por `variantId` dentro de `tx`
   * para prevenir deadlocks y bloquear carreras por la última unidad (`stock = 1`).
   */
  private async reserveEvaluatedItemsAtomically(
    items: EvaluatedCheckoutItem[],
    tx: DbClient,
  ): Promise<void> {
    const itemsToReserve = [...items].sort((a, b) =>
      a.variantId.localeCompare(b.variantId),
    );

    for (const item of itemsToReserve) {
      const reserved = await this.ordersRepo.reserveVariantStock(
        item.variantId,
        item.quantity,
        tx,
      );
      if (!reserved) {
        throw AppError.conflict(
          `El artículo "${item.productName} (${item.variantLabel})" acaba de ser reservado por otro comprador.`,
          {
            variantId: item.variantId,
            requestedQuantity: item.quantity,
            reason: 'RACE_INSUFFICIENT_STOCK',
          },
        );
      }
    }
  }

  /**
   * Selecciona la imagen más representativa para la variante comprada:
   * prioriza una imagen asociada al mismo color y hace fallback a la imagen principal del producto.
   */
  private pickVariantImageUrl(
    images: Array<{ url: string; color: string | null; isPrimary: boolean }>,
    variantColor: string | null,
  ): string | null {
    if (images.length === 0) return null;
    if (variantColor) {
      const normalizedColor = variantColor.trim().toLowerCase();
      const matched = images.find(
        (img) => img.color?.trim().toLowerCase() === normalizedColor,
      );
      if (matched) return matched.url;
    }
    return images[0]?.url ?? null;
  }

  /**
   * Libera automáticamente las reservas temporales de Mercado Pago cuyo tiempo (`PT10M` + 60 s)
   * ya venció sin recibir confirmación de pago, cancelando también su link en Mercado Pago.
   */
  async releaseExpiredMercadoPagoReservations(
    now: Date = new Date(),
  ): Promise<number> {
    const cutoffDate = new Date(
      now.getTime() - (this.reservationTtlMs + RESERVATION_RELEASE_BUFFER_MS),
    );
    const expiredOrders =
      await this.ordersRepo.findExpiredPendingMercadoPagoOrders(cutoffDate);

    let releasedCount = 0;

    for (const expired of expiredOrders) {
      if (expired.mpPreferenceId) {
        await this.paymentProvider.cancelCheckoutSession(
          expired.mpPreferenceId,
        );
      }

      const wasCancelled = await this.ordersRepo.withTransaction((tx) =>
        this.ordersRepo.cancelPendingOrderAndRestoreStock(
          expired,
          'Cancelada automáticamente por expiración de la reserva temporal de pago.',
          tx,
        ),
      );

      if (wasCancelled) {
        releasedCount += 1;
      }
    }

    // Higiene automática: purga intentos MP abandonados (> 72 h sin pago) como máximo 1 vez por hora
    const nowMs = now.getTime();
    if (nowMs - this.lastAbandonedPurgeAtMs >= ABANDONED_MP_PURGE_INTERVAL_MS) {
      this.lastAbandonedPurgeAtMs = nowMs;
      const purgeCutoff = new Date(nowMs - ABANDONED_MP_PURGE_RETENTION_MS);
      await this.ordersRepo
        .purgeStaleAbandonedMercadoPagoOrders(purgeCutoff)
        .catch(() => undefined);
    }

    return releasedCount;
  }

  /**
   * Cancela atómicamente las sesiones de pago `PENDING` de Mercado Pago que contengan
   * un producto, variante o categoría recién desactivada por el administrador (FIX-04),
   * restaurando stock solo si fue descontado y anulando los links abiertos en Mercado Pago.
   */
  async cancelPendingCheckoutsForCatalogTarget(
    target: CatalogDeactivationTarget,
    reason: string,
  ): Promise<number> {
    const { cancelledCount, mpOrderIds } = await this.ordersRepo.withTransaction(
      async (tx) => {
        const pendingOrders =
          await this.ordersRepo.findOpenPendingMercadoPagoOrdersByCatalogTarget(
            target,
            tx,
          );

        let count = 0;
        const externalIds: string[] = [];

        for (const order of pendingOrders) {
          const cancelled =
            await this.ordersRepo.cancelPendingOrderAndRestoreStock(
              order,
              reason,
              tx,
            );
          if (cancelled) {
            count += 1;
            if (order.mpPreferenceId) {
              externalIds.push(order.mpPreferenceId);
            }
          }
        }

        return { cancelledCount: count, mpOrderIds: externalIds };
      },
    );

    if (mpOrderIds.length > 0) {
      await Promise.allSettled(
        mpOrderIds.map((mpOrderId) =>
          this.paymentProvider.cancelCheckoutSession(mpOrderId),
        ),
      );
    }

    return cancelledCount;
  }

  /**
   * Evalúa los ítems solicitados contra PostgreSQL y construye el resumen financiero en COP enteros.
   */
  private async evaluateCheckoutItems(
    requestedItems: CheckoutItemInputDto[],
    shippingRules: ShippingRuleInput,
    destinationCity?: string | null,
    trackInventory = true,
    tx?: DbClient,
  ): Promise<CheckoutQuoteResult> {
    const variantIds = requestedItems.map((item) => item.variantId);
    const dbVariants = await this.ordersRepo.findVariantsForCheckout(
      variantIds,
      tx,
    );
    const variantsById = new Map(dbVariants.map((v) => [v.id, v]));

    let itemCount = 0;
    let subtotal = 0;
    let subtotalFinal = 0;

    const evaluatedItems: EvaluatedCheckoutItem[] = requestedItems.map(
      (reqItem) => {
        const variant = variantsById.get(reqItem.variantId);

        if (!variant) {
          throw AppError.notFound(
            'Uno de los productos de tu carrito ya no existe en el catálogo.',
          );
        }

        if (
          !variant.isActive ||
          !variant.product.isActive ||
          !variant.product.category.isActive
        ) {
          throw AppError.badRequest(
            `El artículo "${variant.product.name} (${variant.label})" ya no se encuentra disponible.`,
            {
              variantId: variant.id,
              reason: 'ITEM_INACTIVE',
            },
          );
        }

        if (trackInventory && variant.stock < reqItem.quantity) {
          throw AppError.conflict(
            variant.stock === 0
              ? `El artículo "${variant.product.name} (${variant.label})" está agotado o reservado en otro pago en curso.`
              : `Stock insuficiente para "${variant.product.name} (${variant.label})". Unidades disponibles: ${variant.stock}.`,
            {
              variantId: variant.id,
              availableStock: variant.stock,
              requestedQuantity: reqItem.quantity,
              reason: 'INSUFFICIENT_STOCK',
            },
          );
        }

        const pricing = calculateVariantEffectivePrice(
          {
            basePrice: variant.product.basePrice,
            discountPercent: variant.product.discountPercent,
            salePrice: variant.product.salePrice,
            isOnSale: variant.product.isOnSale,
          },
          variant.priceOverride,
          variant.applyDiscount ?? true,
        );

        const lineBaseTotal = pricing.basePrice * reqItem.quantity;
        const lineTotal = pricing.effectivePrice * reqItem.quantity;

        itemCount += reqItem.quantity;
        subtotal += lineBaseTotal;
        subtotalFinal += lineTotal;

        return {
          variantId: variant.id,
          productId: variant.product.id,
          productSlug: variant.product.slug,
          productName: variant.product.name,
          variantLabel: variant.label,
          sku: variant.sku,
          imageUrl: this.pickVariantImageUrl(
            variant.product.images,
            variant.color,
          ),
          unitBasePrice: pricing.basePrice,
          unitFinalPrice: pricing.effectivePrice,
          discountPercent: pricing.discountPercent,
          hasActiveDiscount: pricing.hasActiveDiscount,
          availableStock: trackInventory ? variant.stock : UNTRACKED_STOCK_CAP,
          quantity: reqItem.quantity,
          lineBaseTotal,
          lineTotal,
        };
      },
    );

    const discountTotal = Math.max(0, subtotal - subtotalFinal);
    const shipping = calculateServerShipping(
      subtotalFinal,
      shippingRules,
      destinationCity,
    );
    const total = subtotalFinal + shipping.shippingCost;

    if (total < MIN_CHECKOUT_TOTAL_COP || total > MAX_CHECKOUT_TOTAL_COP) {
      throw AppError.badRequest(
        `El total del pedido debe estar entre $${MIN_CHECKOUT_TOTAL_COP.toLocaleString('es-CO')} y $${MAX_CHECKOUT_TOTAL_COP.toLocaleString('es-CO')} COP.`,
      );
    }

    return {
      items: evaluatedItems,
      summary: {
        itemCount,
        subtotal,
        discountTotal,
        subtotalFinal,
        shippingCost: shipping.shippingCost,
        freeShippingThreshold: shipping.freeShippingThreshold,
        freeShippingRemaining: shipping.freeShippingRemaining,
        appliedShippingZone: shipping.appliedZone,
        total,
      },
      trackInventory,
    };
  }

  /**
   * Cotiza el carrito en tiempo real contra PostgreSQL (`POST /api/checkout/quote`),
   * aplicando las reglas de envío vigentes en `store_settings` según la ciudad destino.
   */
  async quoteCheckout(dto: CheckoutQuoteDto): Promise<CheckoutQuoteResult> {
    await this.releaseExpiredMercadoPagoReservations();
    const settings = await this.resolveStoreSettings();
    return this.evaluateCheckoutItems(
      dto.items,
      settings,
      dto.shippingCity,
      settings.trackInventory,
    );
  }

  /**
   * Ejecuta el checkout server-side con reserva atómica temporal (`PT10M`), idempotencia,
   * coalescing concurrente y liberación inmediata de intentos previos del mismo comprador.
   */
  async createMercadoPagoCheckout(
    dto: CreateMercadoPagoCheckoutDto,
    authenticatedUserId?: string,
    idempotencyKey?: string,
  ): Promise<CreateMercadoPagoCheckoutResult> {
    const fingerprint = this.buildCheckoutFingerprint(dto, authenticatedUserId);
    const cacheKey = idempotencyKey ? `${idempotencyKey}:${fingerprint}` : null;

    if (cacheKey) {
      this.pruneTimedCache(this.idempotencyCache);
      const cached = this.idempotencyCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.result;
      }
    }

    const existingInFlight = this.inFlightCheckouts.get(fingerprint);
    if (existingInFlight) {
      return existingInFlight;
    }

    const executionPromise = this.executeMercadoPagoCheckout(
      dto,
      authenticatedUserId,
    )
      .then((result) => {
        if (cacheKey) {
          this.pruneTimedCache(this.idempotencyCache);
          this.idempotencyCache.set(cacheKey, {
            expiresAt: Date.now() + IDEMPOTENCY_CACHE_TTL_MS,
            result,
          });
        }
        return result;
      })
      .finally(() => {
        this.inFlightCheckouts.delete(fingerprint);
      });

    this.inFlightCheckouts.set(fingerprint, executionPromise);
    return executionPromise;
  }

  /**
   * Ejecuta el checkout por **Transferencia Bancaria + WhatsApp (`HU-19` / `RF-14`)**.
   */
  async createBankTransferCheckout(
    dto: CreateMercadoPagoCheckoutDto,
    authenticatedUserId?: string,
    idempotencyKey?: string,
  ): Promise<CreateDirectCheckoutResult> {
    return this.createDirectCheckout(
      'BANK_TRANSFER',
      dto,
      authenticatedUserId,
      idempotencyKey,
    );
  }

  /**
   * Ejecuta el checkout por **Pago Contraentrega** (habilitable desde `/admin/configuracion`).
   */
  async createCashOnDeliveryCheckout(
    dto: CreateMercadoPagoCheckoutDto,
    authenticatedUserId?: string,
    idempotencyKey?: string,
  ): Promise<CreateDirectCheckoutResult> {
    return this.createDirectCheckout(
      'CASH_ON_DELIVERY',
      dto,
      authenticatedUserId,
      idempotencyKey,
    );
  }

  private async createDirectCheckout(
    paymentMethod: 'BANK_TRANSFER' | 'CASH_ON_DELIVERY',
    dto: CreateMercadoPagoCheckoutDto,
    authenticatedUserId?: string,
    idempotencyKey?: string,
  ): Promise<CreateDirectCheckoutResult> {
    const fingerprint = `${paymentMethod}:${this.buildCheckoutFingerprint(dto, authenticatedUserId)}`;
    const cacheKey = idempotencyKey ? `${idempotencyKey}:${fingerprint}` : null;

    if (cacheKey) {
      this.pruneTimedCache(this.directCheckoutIdempotencyCache);
      const cached = this.directCheckoutIdempotencyCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.result;
      }
    }

    const existingInFlight = this.inFlightDirectCheckouts.get(fingerprint);
    if (existingInFlight) {
      return existingInFlight;
    }

    const executionPromise = this.executeDirectCheckout(
      paymentMethod,
      dto,
      authenticatedUserId,
    )
      .then((result) => {
        if (cacheKey) {
          this.pruneTimedCache(this.directCheckoutIdempotencyCache);
          this.directCheckoutIdempotencyCache.set(cacheKey, {
            expiresAt: Date.now() + IDEMPOTENCY_CACHE_TTL_MS,
            result,
          });
        }
        return result;
      })
      .finally(() => {
        this.inFlightDirectCheckouts.delete(fingerprint);
      });

    this.inFlightDirectCheckouts.set(fingerprint, executionPromise);
    return executionPromise;
  }

  private async executeDirectCheckout(
    paymentMethod: 'BANK_TRANSFER' | 'CASH_ON_DELIVERY',
    dto: CreateMercadoPagoCheckoutDto,
    authenticatedUserId?: string,
  ): Promise<CreateDirectCheckoutResult> {
    const normalizedEmail = dto.customerEmail.trim().toLowerCase();

    await this.releaseExpiredMercadoPagoReservations();

    const { createdOrder, quote, activeSettings } =
      await this.ordersRepo.withTransaction(async (tx) => {
        const settings = await this.resolveStoreSettings(tx);

        if (paymentMethod === 'BANK_TRANSFER' && !settings.enableBankTransfer) {
          throw AppError.badRequest(
            'El pago por transferencia bancaria no está habilitado en este momento.',
          );
        }
        if (
          paymentMethod === 'CASH_ON_DELIVERY' &&
          !settings.enableCashOnDelivery
        ) {
          throw AppError.badRequest(
            'El pago contraentrega no está habilitado en este momento.',
          );
        }

        const evaluated = await this.evaluateCheckoutItems(
          dto.items,
          settings,
          dto.shippingCity,
          settings.trackInventory,
          tx,
        );
        if (settings.trackInventory) {
          await this.reserveEvaluatedItemsAtomically(evaluated.items, tx);
        }

        const orderNumber = this.generateOrderNumber();
        const order = await this.ordersRepo.createPendingOrder(
          {
            orderNumber,
            userId: authenticatedUserId ?? null,
            customerName: dto.customerName,
            customerEmail: normalizedEmail,
            whatsappPhone: dto.whatsappPhone,
            shippingAddress: dto.shippingAddress,
            shippingCity: dto.shippingCity,
            shippingNotes: dto.shippingNotes,
            paymentMethod,
            status:
              paymentMethod === 'BANK_TRANSFER'
                ? 'PENDING_TRANSFER'
                : 'PENDING',
            subtotal: evaluated.summary.subtotal,
            discountTotal: evaluated.summary.discountTotal,
            shippingCost: evaluated.summary.shippingCost,
            total: evaluated.summary.total,
            stockDeducted: settings.trackInventory,
            items: evaluated.items.map((item) => ({
              variantId: item.variantId,
              productName: item.productName,
              variantLabel: item.variantLabel,
              sku: item.sku,
              unitBasePrice: item.unitBasePrice,
              unitFinalPrice: item.unitFinalPrice,
              quantity: item.quantity,
              lineTotal: item.lineTotal,
            })),
          },
          tx,
        );

        return { createdOrder: order, quote: evaluated, activeSettings: settings };
      },
    );

    // Notificaciones por correo (comprador + dueño si está configurado) en best-effort fuera de la transacción ACID
    if (this.emailProvider) {
      const emailItems = quote.items.map((item) => ({
        productName: item.productName,
        variantLabel: item.variantLabel,
        quantity: item.quantity,
        lineTotal: item.lineTotal,
      }));
      const customMessage =
        paymentMethod === 'BANK_TRANSFER'
          ? activeSettings.whatsappMessageTemplate
          : activeSettings.codEmailMessageTemplate;

      const emailTasks: Array<Promise<void>> = [
        this.emailProvider
          .sendOrderConfirmation(normalizedEmail, {
            orderNumber: createdOrder.orderNumber,
            customerName: dto.customerName,
            paymentMethod,
            total: quote.summary.total,
            items: emailItems,
            customMessage,
            storeName: activeSettings.storeName,
          })
          .catch((emailError: unknown) => {
            console.error(
              `[ORDER EMAIL WARN] order=${sanitizeForLog(createdOrder.orderNumber, 40)} msg=${sanitizeForLog(emailError)}`,
            );
          }),
      ];

      if (activeSettings.orderNotificationEmail) {
        emailTasks.push(
          this.emailProvider
            .sendAdminNewOrderNotification(
              activeSettings.orderNotificationEmail,
              {
                orderNumber: createdOrder.orderNumber,
                status: createdOrder.status,
                paymentMethod,
                customerName: dto.customerName,
                customerEmail: normalizedEmail,
                whatsappPhone: dto.whatsappPhone,
                shippingCity: dto.shippingCity,
                shippingAddress: dto.shippingAddress,
                total: quote.summary.total,
                items: emailItems,
                storeName: activeSettings.storeName,
              },
            )
            .catch((emailError: unknown) => {
              console.error(
                `[ADMIN ORDER EMAIL WARN] order=${sanitizeForLog(createdOrder.orderNumber, 40)} msg=${sanitizeForLog(emailError)}`,
              );
            }),
        );
      }

      await Promise.all(emailTasks);
    }

    return {
      orderId: createdOrder.id,
      orderNumber: createdOrder.orderNumber,
      status: createdOrder.status,
      paymentMethod,
      customerName: dto.customerName,
      whatsappPhone: dto.whatsappPhone,
      summary: quote.summary,
    };
  }

  private async executeMercadoPagoCheckout(
    dto: CreateMercadoPagoCheckoutDto,
    authenticatedUserId?: string,
  ): Promise<CreateMercadoPagoCheckoutResult> {
    const normalizedEmail = dto.customerEmail.trim().toLowerCase();

    // Paso 0: Liberar cualquier reserva temporal vencida de otros compradores antes de reservar
    await this.releaseExpiredMercadoPagoReservations();

    // Paso 1: Transacción ACID — liberar reserva previa del mismo comprador + reservar stock atómico + crear Order
    const { createdOrder, quote, staleMpOrderIds, reservedOrderRecord } =
      await this.ordersRepo.withTransaction(async (tx) => {
        const settings = await this.resolveStoreSettings(tx);
        if (!settings.enableMercadoPago) {
          throw AppError.badRequest(
            'El pago en línea con Mercado Pago no está habilitado en este momento.',
          );
        }

        // 1A) Si el mismo comprador vuelve atrás a agregar otro producto, liberamos su reserva previa al instante (0 s)
        const openPreviousOrders =
          await this.ordersRepo.findOpenPendingMercadoPagoOrders(
            normalizedEmail,
            authenticatedUserId ?? null,
            tx,
          );

        for (const prevOrder of openPreviousOrders) {
          await this.ordersRepo.cancelPendingOrderAndRestoreStock(
            prevOrder,
            'Reemplazada automáticamente por un nuevo intento de checkout del comprador.',
            tx,
          );
        }

        // 1B) Evaluar catálogo, descuentos y envío según configuración vigente de la tienda
        const evaluated = await this.evaluateCheckoutItems(
          dto.items,
          settings,
          dto.shippingCity,
          settings.trackInventory,
          tx,
        );

        // 1C) Reserva atómica ordenada por variantId (solo cuando el comercio controla inventario)
        if (settings.trackInventory) {
          await this.reserveEvaluatedItemsAtomically(evaluated.items, tx);
        }

        // 1D) Persistir la orden PENDING con `stockDeducted` acorde al modo de inventario
        const orderNumber = this.generateOrderNumber();
        const order = await this.ordersRepo.createPendingOrder(
          {
            orderNumber,
            userId: authenticatedUserId ?? null,
            customerName: dto.customerName,
            customerEmail: normalizedEmail,
            whatsappPhone: dto.whatsappPhone,
            shippingAddress: dto.shippingAddress,
            shippingCity: dto.shippingCity,
            shippingNotes: dto.shippingNotes,
            paymentMethod: 'MERCADO_PAGO',
            subtotal: evaluated.summary.subtotal,
            discountTotal: evaluated.summary.discountTotal,
            shippingCost: evaluated.summary.shippingCost,
            total: evaluated.summary.total,
            stockDeducted: settings.trackInventory,
            items: evaluated.items.map((item) => ({
              variantId: item.variantId,
              productName: item.productName,
              variantLabel: item.variantLabel,
              sku: item.sku,
              unitBasePrice: item.unitBasePrice,
              unitFinalPrice: item.unitFinalPrice,
              quantity: item.quantity,
              lineTotal: item.lineTotal,
            })),
          },
          tx,
        );

        const externalIdsToCancel = openPreviousOrders
          .map((o) => o.mpPreferenceId)
          .filter((id): id is string => Boolean(id));

        const reservationSnapshot: PendingOrderWithReservation = {
          id: order.id,
          mpPreferenceId: null,
          stockDeducted: settings.trackInventory,
          items: evaluated.items.map((item) => ({
            variantId: item.variantId,
            quantity: item.quantity,
          })),
        };

        return {
          createdOrder: order,
          quote: evaluated,
          staleMpOrderIds: externalIdsToCancel,
          reservedOrderRecord: reservationSnapshot,
        };
      });

    // Paso 2: Anular en Mercado Pago cualquier link previo abierto del mismo comprador (best-effort)
    if (staleMpOrderIds.length > 0) {
      await Promise.allSettled(
        staleMpOrderIds.map((mpOrderId) =>
          this.paymentProvider.cancelCheckoutSession(mpOrderId),
        ),
      );
    }

    // Paso 3: Crear la nueva orden Checkout Pro en Mercado Pago Orders API (/v1/orders con PT10M)
    let session;
    try {
      session = await this.paymentProvider.createCheckoutSession({
        orderId: createdOrder.id,
        orderNumber: createdOrder.orderNumber,
        totalCop: quote.summary.total,
        shippingCostCop: quote.summary.shippingCost,
        payer: {
          fullName: dto.customerName,
          email: normalizedEmail,
          phone: dto.whatsappPhone,
        },
        items: quote.items.map((item) => ({
          sku: item.sku,
          title: `${item.productName} (${item.variantLabel})`,
          pictureUrl: item.imageUrl,
          quantity: item.quantity,
          unitPriceCop: item.unitFinalPrice,
        })),
      });
    } catch (error) {
      // Compensación ACID: cancela la orden y devuelve inmediatamente las unidades reservadas al stock
      await this.ordersRepo.withTransaction((tx) =>
        this.ordersRepo.cancelPendingOrderAndRestoreStock(
          reservedOrderRecord,
          'Cancelada automáticamente por fallo al crear la orden en Mercado Pago Orders API.',
          tx,
        ),
      );
      throw error;
    }

    // Paso 4: Vincular el ID externo devuelto por Mercado Pago (ORD...) a la orden local
    await this.ordersRepo.attachExternalCheckoutSession(
      createdOrder.id,
      session.externalOrderId,
    );

    return {
      orderId: createdOrder.id,
      orderNumber: createdOrder.orderNumber,
      status: createdOrder.status,
      mpOrderId: session.externalOrderId,
      checkoutUrl: session.checkoutUrl,
      summary: quote.summary,
    };
  }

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

  /**
   * Lista paginada y filtrable de pedidos para el panel administrativo (`HU-20` + `HU-21`).
   * Adjunta a cada pedido el enlace `whatsappUrl` pre-construido con la plantilla activa de la tienda.
   */
  async listAdminOrders(query: AdminOrdersQueryDto) {
    const [settings, { items, total }, groupedCounts] = await Promise.all([
      this.resolveStoreSettings(),
      this.ordersRepo.findAllForAdmin(query),
      this.ordersRepo.getAdminStatusCounts(),
    ]);

    const counts: AdminOrdersSummaryCounts = {
      all: 0,
      pendingTransfer: 0,
      paid: 0,
      paidOutOfStock: 0,
      preparing: 0,
      shipped: 0,
    };

    for (const row of groupedCounts) {
      const count = row._count._all;
      counts.all += count;
      if (row.status === 'PENDING_TRANSFER') counts.pendingTransfer = count;
      if (row.status === 'PAID') counts.paid = count;
      if (row.status === 'PAID_OUT_OF_STOCK') counts.paidOutOfStock = count;
      if (row.status === 'PREPARING') counts.preparing = count;
      if (row.status === 'SHIPPED') counts.shipped = count;
    }

    const orders = items.map((order) => ({
      ...order,
      whatsappUrl: buildAdminWhatsAppUrl({
        whatsappPhone: order.whatsappPhone,
        customerName: order.customerName,
        orderNumber: order.orderNumber,
        totalCop: order.total,
        storeName: settings.storeName,
        status: order.status,
        paymentMethod: order.paymentMethod,
        customTemplate: settings.whatsappMessageTemplate,
      }),
    }));

    return {
      orders,
      counts,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  /** Obtiene el detalle administrativo de un pedido con enlace directo de WhatsApp (`HU-20` + `HU-21`). */
  async getAdminOrderById(orderId: string) {
    const [settings, order] = await Promise.all([
      this.resolveStoreSettings(),
      this.ordersRepo.findByIdForAdmin(orderId),
    ]);

    if (!order) {
      throw AppError.notFound('Pedido no encontrado');
    }

    return {
      ...order,
      whatsappUrl: buildAdminWhatsAppUrl({
        whatsappPhone: order.whatsappPhone,
        customerName: order.customerName,
        orderNumber: order.orderNumber,
        totalCop: order.total,
        storeName: settings.storeName,
        status: order.status,
        paymentMethod: order.paymentMethod,
        customTemplate: settings.whatsappMessageTemplate,
      }),
    };
  }

  /**
   * Máquina de estados administrativa para pedidos (HU-22).
   * - `DELIVERED` y `CANCELLED` son estados terminales.
   * - En `PENDING` de `MERCADO_PAGO`, solo se permite `CANCELLED` (nunca marcar `PAID` sin webhook).
   * - En `PENDING_TRANSFER` y `CASH_ON_DELIVERY`, el admin puede aprobar/avanzar o cancelar con restauración atómica.
   */
  private getAllowedAdminNextStatuses(
    currentStatus: OrderStatus,
    paymentMethod: PaymentMethod,
  ): OrderStatus[] {
    switch (currentStatus) {
      case 'PENDING_TRANSFER':
        return ['PAID', 'CANCELLED'];
      case 'PENDING':
        return paymentMethod === 'CASH_ON_DELIVERY'
          ? ['PREPARING', 'PAID', 'CANCELLED']
          : ['CANCELLED'];
      case 'PAID':
        return ['PREPARING', 'SHIPPED', 'DELIVERED', 'CANCELLED'];
      case 'PAID_OUT_OF_STOCK':
        return ['PREPARING', 'CANCELLED'];
      case 'PREPARING':
        return ['SHIPPED', 'DELIVERED', 'CANCELLED'];
      case 'SHIPPED':
        return ['DELIVERED', 'CANCELLED'];
      case 'DELIVERED':
      case 'CANCELLED':
        return [];
    }
  }

  /**
   * Actualiza el estado de un pedido desde el panel admin (`PATCH /api/admin/orders/:id/status` — HU-22):
   * - Valida la transición contra la máquina de estados.
   * - Si pasa a `CANCELLED`, restaura el stock atómicamente en PostgreSQL (solo si `stockDeducted = true`)
   *   y anula el link abierto en Mercado Pago si correspondía a una orden `PENDING`.
   * - No reenvía correos de confirmación al marcar pagos/entregas posteriores de transferencia o contraentrega.
   */
  async updateAdminOrderStatus(
    orderId: string,
    dto: UpdateAdminOrderStatusDto,
  ) {
    const { mpOrderIdToCancel } = await this.ordersRepo.withTransaction(
      async (tx) => {
        const existing = await this.ordersRepo.findOrderForAdminTransition(
          orderId,
          tx,
        );
        if (!existing) {
          throw AppError.notFound('Pedido no encontrado');
        }

        const allowed = this.getAllowedAdminNextStatuses(
          existing.status,
          existing.paymentMethod,
        );
        if (!allowed.includes(dto.status)) {
          throw AppError.conflict(
            `No es posible cambiar el pedido ${existing.orderNumber} de "${existing.status}" a "${dto.status}".`,
          );
        }

        const applied = await this.ordersRepo.transitionAdminOrderStatus(
          {
            orderId: existing.id,
            expectedStatus: existing.status,
            nextStatus: dto.status,
            expectedStockDeducted: existing.stockDeducted,
            shouldSetPaidAt: dto.status === 'PAID' && !existing.paidAt,
            adminNote: dto.adminNote,
            items: existing.items,
          },
          tx,
        );

        if (!applied) {
          throw AppError.conflict(
            'El estado del pedido cambió simultáneamente. Recarga el detalle e intenta de nuevo.',
          );
        }

        const shouldCancelMpSession =
          dto.status === 'CANCELLED' &&
          existing.paymentMethod === 'MERCADO_PAGO' &&
          existing.status === 'PENDING' &&
          Boolean(existing.mpPreferenceId);

        return {
          mpOrderIdToCancel: shouldCancelMpSession
            ? existing.mpPreferenceId
            : null,
        };
      },
    );

    if (mpOrderIdToCancel) {
      await this.paymentProvider
        .cancelCheckoutSession(mpOrderIdToCancel)
        .catch(() => undefined);
    }

    return this.getAdminOrderById(orderId);
  }
}
