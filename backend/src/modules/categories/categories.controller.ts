import type { Request, Response } from 'express';
import type { CategoriesService } from './categories.service.js';

export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  listPublic = async (_req: Request, res: Response): Promise<void> => {
    const categories = await this.categoriesService.listPublic();
    res.setHeader(
      'Cache-Control',
      'public, max-age=60, stale-while-revalidate=300',
    );
    res.status(200).json({ success: true, data: { categories } });
  };

  listAdmin = async (_req: Request, res: Response): Promise<void> => {
    const categories = await this.categoriesService.listForAdmin();
    res.status(200).json({ success: true, data: { categories } });
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const category = await this.categoriesService.create(req.body);
    res.status(201).json({ success: true, data: { category } });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params['id']);
    const category = await this.categoriesService.update(id, req.body);
    res.status(200).json({ success: true, data: { category } });
  };

  updateStatus = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params['id']);
    const { isActive } = req.body as { isActive: boolean };
    const category = await this.categoriesService.updateStatus(id, isActive);
    res.status(200).json({ success: true, data: { category } });
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params['id']);
    const result = await this.categoriesService.remove(id);
    res.status(200).json({ success: true, data: result });
  };
}
