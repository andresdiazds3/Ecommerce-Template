/**
 * Contrato desacoplado de pasarela de pagos en línea (HU-15 / RF-11).
 *
 * Aísla la lógica de dominio de Horizon Commerce Core respecto al SDK externo.
 * En Mercado Pago se implementa sobre la **Orders API (`POST /v1/orders`)** con
 * `type: "online"` y `processing_mode: "manual"` (Checkout Pro moderno), reemplazando
 * la API legada de Preferences (`/checkout/preferences`) próxima a descontinuarse.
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
   * Se usa en modo best-effort cuando el comprador inicia un nuevo checkout reemplazando
   * un link previo sin pagar, evitando links duplicados vivos en distintas pestañas.
   */
  cancelCheckoutSession(externalOrderId: string): Promise<void>;
}
