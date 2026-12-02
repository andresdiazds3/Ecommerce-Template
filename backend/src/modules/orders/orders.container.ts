import { OrdersController } from './orders.controller.js';
import { OrdersRepository } from './orders.repository.js';
import { OrdersService } from './orders.service.js';

const ordersRepository = new OrdersRepository();
const ordersService = new OrdersService(ordersRepository);

export const ordersController = new OrdersController(ordersService);
