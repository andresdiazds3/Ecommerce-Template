import type { Request, Response } from 'express';
import { AppError } from '../../shared/errors/AppError.js';
import { myOrdersQuerySchema } from './orders.dto.js';
import type { OrdersService } from './orders.service.js';

export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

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
}
