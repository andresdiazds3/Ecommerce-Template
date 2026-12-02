import { R2StorageProvider } from '../../shared/providers/storage/r2.storage.js';
import { CategoriesRepository } from '../categories/categories.repository.js';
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
);

export const productsController = new ProductsController(productsService);
