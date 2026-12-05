import { ordersService } from '../orders/orders.container.js';
import { CategoriesController } from './categories.controller.js';
import { CategoriesRepository } from './categories.repository.js';
import { CategoriesService } from './categories.service.js';

const categoriesRepository = new CategoriesRepository();
const categoriesService = new CategoriesService(
  categoriesRepository,
  ordersService,
);

export const categoriesController = new CategoriesController(categoriesService);
