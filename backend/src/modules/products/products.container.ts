import { CategoriesRepository } from '../categories/categories.repository.js';
import { ProductsController } from './products.controller.js';
import { ProductsRepository } from './products.repository.js';
import { ProductsService } from './products.service.js';

const productsRepository = new ProductsRepository();
const categoriesRepository = new CategoriesRepository();
const productsService = new ProductsService(
  productsRepository,
  categoriesRepository,
);

export const productsController = new ProductsController(productsService);
