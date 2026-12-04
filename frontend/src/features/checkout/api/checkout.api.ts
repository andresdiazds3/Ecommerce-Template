import type {
  CheckoutItemInput,
  CheckoutQuoteResponse,
  CreateBankTransferCheckoutResponse,
  CreateMercadoPagoCheckoutPayload,
  CreateMercadoPagoCheckoutResponse,
} from '@/features/checkout/dto/checkout.dto';
import { httpClient } from '@/shared/api/httpClient';

interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
}

/**
 * Cliente HTTP del flujo de Checkout (HU-15).
 * Usa exclusivamente `httpClient` centralizado (adjunta JWT opcional si hay sesión activa).
 */
export const checkoutApi = {
  /**
   * Cotiza en tiempo real contra PostgreSQL precios vigentes, descuentos, envío por ciudad y stock.
   */
  async quote(
    items: CheckoutItemInput[],
    shippingCity?: string,
  ): Promise<CheckoutQuoteResponse> {
    const cleanCity = shippingCity?.trim();
    const { data } = await httpClient.post<
      ApiSuccessEnvelope<CheckoutQuoteResponse>
    >('/api/checkout/quote', {
      items,
      ...(cleanCity ? { shippingCity: cleanCity } : {}),
    });
    return data.data;
  },

  /**
   * Crea la orden local `PENDING` y obtiene el `checkoutUrl` de Mercado Pago Orders API (`/v1/orders`).
   * Adjunta `Idempotency-Key` para impedir órdenes duplicadas ante doble clic o reintentos de red.
   */
  async createMercadoPagoCheckout(
    payload: CreateMercadoPagoCheckoutPayload,
    idempotencyKey: string,
  ): Promise<CreateMercadoPagoCheckoutResponse> {
    const { data } = await httpClient.post<
      ApiSuccessEnvelope<CreateMercadoPagoCheckoutResponse>
    >('/api/checkout/mercadopago', payload, {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    });
    return data.data;
  },

  /**
   * Crea la orden `PENDING_TRANSFER` reservando stock atómicamente y devuelve
   * los datos bancarios + enlace `https://wa.me/` para enviar el comprobante (HU-19).
   */
  async createBankTransferCheckout(
    payload: CreateMercadoPagoCheckoutPayload,
    idempotencyKey: string,
  ): Promise<CreateBankTransferCheckoutResponse> {
    const { data } = await httpClient.post<
      ApiSuccessEnvelope<CreateBankTransferCheckoutResponse>
    >('/api/checkout/bank-transfer', payload, {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    });
    return data.data;
  },

  /**
   * Crea la orden en Pago Contraentrega reservando stock atómicamente.
   */
  async createCashOnDeliveryCheckout(
    payload: CreateMercadoPagoCheckoutPayload,
    idempotencyKey: string,
  ): Promise<CreateBankTransferCheckoutResponse> {
    const { data } = await httpClient.post<
      ApiSuccessEnvelope<CreateBankTransferCheckoutResponse>
    >('/api/checkout/cash-on-delivery', payload, {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    });
    return data.data;
  },
};
