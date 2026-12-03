import type { Request, Response } from 'express';
import { mercadoPagoWebhookBodySchema } from './webhooks.dto.js';
import type { WebhooksService } from './webhooks.service.js';

function getSingleQueryParam(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (Array.isArray(value) && typeof value[0] === 'string') {
    const trimmed = value[0].trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  return undefined;
}

export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  /**
   * `POST /api/webhooks/mercadopago`
   * Recibe notificaciones firmadas de Mercado Pago (Orders API / Payments API) y responde `200 OK`
   * cuando el evento es válido (procesado, duplicado o ignorado) o `401` si falla la firma HMAC.
   */
  handleMercadoPago = async (req: Request, res: Response): Promise<void> => {
    const body = mercadoPagoWebhookBodySchema.parse(req.body ?? {});

    // Express 5 puede parsear `?data.id=ORD...` como `req.query['data.id']` o como `{ data: { id } }`
    const nestedData = req.query['data'];
    const nestedDataId =
      typeof nestedData === 'object' &&
      nestedData !== null &&
      !Array.isArray(nestedData)
        ? getSingleQueryParam((nestedData as Record<string, unknown>)['id'])
        : undefined;

    const queryDataId =
      getSingleQueryParam(req.query['data.id']) ??
      nestedDataId ??
      getSingleQueryParam(req.query['id']);

    const queryTopic =
      getSingleQueryParam(req.query['type']) ??
      getSingleQueryParam(req.query['topic']);

    const result = await this.webhooksService.handleMercadoPagoWebhook({
      xSignature: req.header('x-signature') ?? undefined,
      xRequestId: req.header('x-request-id') ?? undefined,
      queryDataId,
      queryTopic,
      body,
    });

    res.status(200).json({ success: true, data: result });
  };
}
