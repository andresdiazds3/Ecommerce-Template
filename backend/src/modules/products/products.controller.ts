import type { Request, Response } from 'express';
import { adminProductsQuerySchema } from './products.dto.js';
import type { ProductsService } from './products.service.js';

export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  listAdmin = async (req: Request, res: Response): Promise<void> => {
    // Parseo seguro con Zod: evita casts inseguros (`as unknown as`) y aplica trim
    const query = adminProductsQuerySchema.parse(req.query);
    const products = await this.productsService.listForAdmin(query);
    res.status(200).json({ success: true, data: { products } });
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params['id']);
    const product = await this.productsService.getById(id);
    res.status(200).json({ success: true, data: { product } });
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const product = await this.productsService.create(req.body);
    res.status(201).json({ success: true, data: { product } });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params['id']);
    const product = await this.productsService.update(id, req.body);
    res.status(200).json({ success: true, data: { product } });
  };

  updateStatus = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params['id']);
    const { isActive } = req.body as { isActive: boolean };
    const product = await this.productsService.updateStatus(id, isActive);
    res.status(200).json({ success: true, data: { product } });
  };

  updateDiscount = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params['id']);
    const product = await this.productsService.updateDiscount(id, req.body);
    res.status(200).json({ success: true, data: { product } });
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params['id']);
    const result = await this.productsService.remove(id);
    res.status(200).json({ success: true, data: result });
  };

  addVariant = async (req: Request, res: Response): Promise<void> => {
    const productId = String(req.params['id']);
    const variant = await this.productsService.addVariant(productId, req.body);
    res.status(201).json({ success: true, data: { variant } });
  };

  updateVariant = async (req: Request, res: Response): Promise<void> => {
    const productId = String(req.params['id']);
    const variantId = String(req.params['variantId']);
    const variant = await this.productsService.updateVariant(
      productId,
      variantId,
      req.body,
    );
    res.status(200).json({ success: true, data: { variant } });
  };

  updateVariantStock = async (req: Request, res: Response): Promise<void> => {
    const productId = String(req.params['id']);
    const variantId = String(req.params['variantId']);
    const { stock } = req.body as { stock: number };
    const variant = await this.productsService.updateVariantStock(
      productId,
      variantId,
      stock,
    );
    res.status(200).json({ success: true, data: { variant } });
  };

  updateVariantStatus = async (req: Request, res: Response): Promise<void> => {
    const productId = String(req.params['id']);
    const variantId = String(req.params['variantId']);
    const { isActive } = req.body as { isActive: boolean };
    const variant = await this.productsService.updateVariantStatus(
      productId,
      variantId,
      isActive,
    );
    res.status(200).json({ success: true, data: { variant } });
  };

  removeVariant = async (req: Request, res: Response): Promise<void> => {
    const productId = String(req.params['id']);
    const variantId = String(req.params['variantId']);
    const result = await this.productsService.removeVariant(
      productId,
      variantId,
    );
    res.status(200).json({ success: true, data: result });
  };
}
