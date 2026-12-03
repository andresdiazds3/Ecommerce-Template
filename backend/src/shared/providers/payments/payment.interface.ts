/**
 * Contrato desacoplado de pasarela de pagos en línea (HU-15, HU-16 / RF-11, RF-12).
 *
 * Aísla la lógica de dominio de Horizon Commerce Core respecto al SDK externo.
 * En Mercado Pago se implementa sobre la **Orders API (`POST /v1/orders`, `GET /v1/orders/{id}`,
 * `POST /v1/orders/{id}/cancel`)** y soporta consulta de pagos (`GET /v1/payments/{id}`) como
 * respaldo si la cuenta emite notificaciones del tópico `payment`.
 */

export interface PaymentLineItem {
  /** SKU de la variante para trazabilidad antifraude y conciliación (`external_code`). */
  sku: string;
  /** Título legible mostrado al comprador en el resumen de la pasarela. */
  title: string;
  /** Descripción opcional del artículo o variante. */
  description?: string;
  /** URL pública HTTPS de la imagen del producto (opcional). */
  pictureUrl?: string | null;
  /** Cantidad entera de unidades (>= 1). */
  quantity: number;
  /** Precio unitario final en COP entero (ya con descuento server-side aplicado). */
  unitPriceCop: number;
}

export interface PaymentPayerInput {
  fullName: string;
  email: string;
  phone?: string;
}

export interface CreateCheckoutSessionInput {
  /** UUID interno de `Order.id` en PostgreSQL; se envía como `external_reference` e idempotency key. */
  orderId: string;
  /** Número legible del pedido (ej. `HZ-20261203-A1B2C3D4`). */
  orderNumber: string;
  /** Monto total definitivo en COP entero (`subtotalFinal + shippingCostCop`). */
  totalCop: number;
  /** Costo de envío calculado en el servidor en COP entero (`0` si aplica envío gratis). */
  shippingCostCop: number;
  /** Datos básicos del comprador para pre-poblar Checkout Pro. */
  payer: PaymentPayerInput;
  /** Líneas de productos valorizadas exclusivamente desde PostgreSQL. */
  items: PaymentLineItem[];
}

export interface CheckoutSessionResult {
  /** ID de la orden generada en Mercado Pago (`ORD...` / `ORDTST...`). */
  externalOrderId: string;
  /** URL hospedada (`checkout_url`) de Mercado Pago Checkout Pro donde se redirige al comprador. */
  checkoutUrl: string;
  /** Estado inicial devuelto por la pasarela (ej. `created` o `action_required`). */
  status: string;
}

/**
 * Estado verificado servidor-a-servidor de una orden o pago en Mercado Pago (HU-16).
 * Nunca se confía en el payload del webhook sin consultar primero la API oficial.
 */
export interface VerifiedExternalPaymentState {
  /** Tipo de recurso consultado (`order` para Orders API o `payment` para Payments API). */
  resourceType: 'order' | 'payment';
  /** Identificador del recurso en Mercado Pago (`ORD...` o ID numérico de pago). */
  resourceId: string;
  /** UUID de `Order.id` en nuestra base de datos (`external_reference`). */
  externalReference: string | null;
  /** ID de la transacción de pago asociada (para guardar en `Order.mpPaymentId`). */
  paymentTransactionId: string | null;
  /** Estado crudo devuelto por Mercado Pago (`processed`, `approved`, `canceled`, `expired`, etc.). */
  status: string;
  /** Detalle del estado (`accredited`, `expired`, `rejected_by_issuer`, etc.). */
  statusDetail: string | null;
  /** Monto total declarado de la orden en COP enteros. */
  totalAmountCop: number;
  /** Monto efectivamente acreditado/pagado en COP enteros. */
  paidAmountCop: number;
  /** Snapshot JSON auditable para persistir en `WebhookEvent.payload`. */
  rawSnapshot: Record<string, unknown>;
}

export interface IPaymentProvider {
  /**
   * Crea una orden de pago en modo Checkout Pro (`online` + `manual`) y devuelve
   * la `checkout_url` oficial para redirigir al comprador de forma segura.
   */
  createCheckoutSession(
    input: CreateCheckoutSessionInput,
  ): Promise<CheckoutSessionResult>;

  /**
   * Cancela una orden de pago abierta aún no capturada (`POST /v1/orders/{id}/cancel`).
   */
  cancelCheckoutSession(externalOrderId: string): Promise<void>;

  /**
   * Consulta servidor-a-servidor el estado real de una orden (`GET /v1/orders/{id}`).
   */
  getOrderStatus(
    externalOrderId: string,
  ): Promise<VerifiedExternalPaymentState>;

  /**
   * Consulta servidor-a-servidor el estado real de un pago (`GET /v1/payments/{id}`).
   */
  getPaymentStatus(paymentId: string): Promise<VerifiedExternalPaymentState>;
}
