import type {
  CheckoutItemInput,
  CheckoutQuoteResponse,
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
   * Cotiza en tiempo real contra PostgreSQL precios vigentes, descuentos, envío y stock.
   */
  async quote(items: CheckoutItemInput[]): Promise<CheckoutQuoteResponse> {
    const { data } = await httpClient.post<
      ApiSuccessEnvelope<CheckoutQuoteResponse>
    >('/api/checkout/quote', { items });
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
};
