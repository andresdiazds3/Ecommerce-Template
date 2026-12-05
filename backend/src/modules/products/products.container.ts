import { R2StorageProvider } from '../../shared/providers/storage/r2.storage.js';
import { CategoriesRepository } from '../categories/categories.repository.js';
import { ordersService } from '../orders/orders.container.js';
import { settingsRepository } from '../settings/settings.container.js';
import { ProductsController } from './products.controller.js';
import { ProductsRepository } from './products.repository.js';
import { ProductsService } from './products.service.js';

const productsRepository = new ProductsRepository();
const categoriesRepository = new CategoriesRepository();
const storageProvider = new R2StorageProvider();
const productsService = new ProductsService(
  productsRepository,
  categoriesRepository,
  storageProvider,
  undefined,
  settingsRepository,
  ordersService,
);

export const productsController = new ProductsController(productsService);
