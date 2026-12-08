import type { Request, Response } from 'express';
import { AppError } from '../../shared/errors/AppError.js';
import {
  adminProductsQuerySchema,
  publicProductsQuerySchema,
  updateProductImageSchema,
  type UpdateProductImageDto,
  type UpdateStatusDto,
  type UpdateVariantStockDto,
} from './products.dto.js';
import type { ProductsService } from './products.service.js';

export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  listPublic = async (req: Request, res: Response): Promise<void> => {
    const query = publicProductsQuerySchema.parse(req.query);
    const result = await this.productsService.listPublic(query);
    res.setHeader(
      'Cache-Control',
      'public, max-age=30, stale-while-revalidate=60',
    );
    res.status(200).json({ success: true, data: result });
  };

  getPublicBySlug = async (req: Request, res: Response): Promise<void> => {
    const slug = String(req.params['slug']);
    const product = await this.productsService.getPublicBySlug(slug);
    res.setHeader(
      'Cache-Control',
      'public, max-age=30, stale-while-revalidate=60',
    );
    res.status(200).json({ success: true, data: { product } });
  };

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
    const { isActive } = req.body as UpdateStatusDto;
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
    const { stock } = req.body as UpdateVariantStockDto;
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
    const { isActive } = req.body as UpdateStatusDto;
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

  uploadImage = async (req: Request, res: Response): Promise<void> => {
    const productId = String(req.params['id']);
    if (!req.file) {
      throw AppError.badRequest('Debes adjuntar un archivo en el campo "image"');
    }
    const rawColor =
      typeof req.body?.color === 'string' ? req.body.color : null;
    const { color } = updateProductImageSchema.parse({ color: rawColor });

    const result = await this.productsService.uploadImage(
      productId,
      req.file.buffer,
      color,
    );
    res.status(201).json({ success: true, data: result });
  };

  updateImageColor = async (req: Request, res: Response): Promise<void> => {
    const productId = String(req.params['id']);
    const imageId = String(req.params['imageId']);
    const { color } = req.body as UpdateProductImageDto;
    const images = await this.productsService.updateImageColor(
      productId,
      imageId,
      color ?? null,
    );
    res.status(200).json({ success: true, data: { images } });
  };

  setPrimaryImage = async (req: Request, res: Response): Promise<void> => {
    const productId = String(req.params['id']);
    const imageId = String(req.params['imageId']);
    const images = await this.productsService.setPrimaryImage(
      productId,
      imageId,
    );
    res.status(200).json({ success: true, data: { images } });
  };

  removeImage = async (req: Request, res: Response): Promise<void> => {
    const productId = String(req.params['id']);
    const imageId = String(req.params['imageId']);
    const result = await this.productsService.removeImage(productId, imageId);
    res.status(200).json({ success: true, data: result });
  };
}
