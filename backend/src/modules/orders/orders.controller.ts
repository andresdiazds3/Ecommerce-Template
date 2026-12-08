import type { Request, Response } from 'express';
import { AppError } from '../../shared/errors/AppError.js';
import {
  adminOrdersQuerySchema,
  type CheckoutQuoteDto,
  type CreateMercadoPagoCheckoutDto,
  idempotencyKeyHeaderSchema,
  myOrdersQuerySchema,
  type UpdateAdminOrderStatusDto,
} from './orders.dto.js';
import type { OrdersService } from './orders.service.js';

export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  /**
   * `POST /api/checkout/quote`
   * Devuelve el resumen financiero y disponibilidad real calculados 100% en PostgreSQL.
   */
  quoteCheckout = async (req: Request, res: Response): Promise<void> => {
    const dto = req.body as CheckoutQuoteDto;
    const quote = await this.ordersService.quoteCheckout(dto);
    res.status(200).json({ success: true, data: quote });
  };

  /**
   * `POST /api/checkout/mercadopago`
   * Crea la orden `PENDING` en PostgreSQL y genera la sesión Checkout Pro vía Mercado Pago Orders API.
   * Soporta cabecera `Idempotency-Key` para deduplicar clics repetidos o reintentos de red.
   */
  createMercadoPagoCheckout = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const dto = req.body as CreateMercadoPagoCheckoutDto;
    const rawHeader = req.header('Idempotency-Key');
    const idempotencyKey = idempotencyKeyHeaderSchema.parse(
      rawHeader && rawHeader.trim().length > 0 ? rawHeader : undefined,
    );

    const result = await this.ordersService.createMercadoPagoCheckout(
      dto,
      req.user?.id,
      idempotencyKey,
    );
    res.status(201).json({ success: true, data: result });
  };

  /**
   * `POST /api/checkout/bank-transfer`
   * Crea la orden `PENDING_TRANSFER` con reserva atómica de stock y devuelve datos bancarios + WhatsApp.
   */
  createBankTransferCheckout = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const dto = req.body as CreateMercadoPagoCheckoutDto;
    const rawHeader = req.header('Idempotency-Key');
    const idempotencyKey = idempotencyKeyHeaderSchema.parse(
      rawHeader && rawHeader.trim().length > 0 ? rawHeader : undefined,
    );

    const result = await this.ordersService.createBankTransferCheckout(
      dto,
      req.user?.id,
      idempotencyKey,
    );
    res.status(201).json({ success: true, data: result });
  };

  /**
   * `POST /api/checkout/cash-on-delivery`
   * Crea la orden en estado `PENDING` (`CASH_ON_DELIVERY`) con reserva atómica de stock.
   */
  createCashOnDeliveryCheckout = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const dto = req.body as CreateMercadoPagoCheckoutDto;
    const rawHeader = req.header('Idempotency-Key');
    const idempotencyKey = idempotencyKeyHeaderSchema.parse(
      rawHeader && rawHeader.trim().length > 0 ? rawHeader : undefined,
    );

    const result = await this.ordersService.createCashOnDeliveryCheckout(
      dto,
      req.user?.id,
      idempotencyKey,
    );
    res.status(201).json({ success: true, data: result });
  };

  listMyOrders = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw AppError.unauthorized('Autenticación requerida');
    }
    const query = myOrdersQuerySchema.parse(req.query);
    const result = await this.ordersService.listMyOrders(
      req.user.id,
      req.user.email,
      query,
    );
    res.status(200).json({ success: true, data: result });
  };

  getMyOrderById = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw AppError.unauthorized('Autenticación requerida');
    }
    const orderId = String(req.params['id']);
    const order = await this.ordersService.getMyOrderById(
      orderId,
      req.user.id,
      req.user.email,
    );
    res.status(200).json({ success: true, data: { order } });
  };

  /** `GET /api/admin/orders` — Listado filtrado y paginado para administradores (HU-20). */
  listAdminOrders = async (req: Request, res: Response): Promise<void> => {
    const query = adminOrdersQuerySchema.parse(req.query);
    const result = await this.ordersService.listAdminOrders(query);
    res.status(200).json({ success: true, data: result });
  };

  /** `GET /api/admin/orders/:id` — Detalle completo del pedido para administradores (HU-20). */
  getAdminOrderById = async (req: Request, res: Response): Promise<void> => {
    const orderId = String(req.params['id']);
    const order = await this.ordersService.getAdminOrderById(orderId);
    res.status(200).json({ success: true, data: { order } });
  };

  /** `PATCH /api/admin/orders/:id/status` — Aprobación, ciclo logístico y cancelación ACID (HU-22). */
  updateAdminOrderStatus = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const orderId = String(req.params['id']);
    const dto = req.body as UpdateAdminOrderStatusDto;
    const order = await this.ordersService.updateAdminOrderStatus(orderId, dto);
    res.status(200).json({ success: true, data: { order } });
  };
}
