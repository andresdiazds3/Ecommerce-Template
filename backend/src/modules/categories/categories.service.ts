import { AppError } from '../../shared/errors/AppError.js';
import { slugify } from '../../shared/utils/slug.js';
import type { PendingCheckoutCanceller } from '../orders/orders.dto.js';
import type {
  CreateCategoryDto,
  UpdateCategoryDto,
} from './categories.dto.js';
import type { CategoriesRepository } from './categories.repository.js';

export class CategoriesService {
  constructor(
    private readonly categoriesRepo: CategoriesRepository,
    private readonly pendingCheckoutCanceller?: PendingCheckoutCanceller,
  ) {}

  async listPublic() {
    return this.categoriesRepo.findPublicActive();
  }

  async listForAdmin() {
    return this.categoriesRepo.findAllForAdmin();
  }

  private generateValidSlug(name: string): string {
    const slug = slugify(name);
    if (!slug) {
      throw AppError.badRequest(
        'El nombre de la categoría debe incluir letras o números válidos',
      );
    }
    return slug;
  }

  async create(dto: CreateCategoryDto) {
    const slug = this.generateValidSlug(dto.name);
    const existing = await this.categoriesRepo.findBySlug(slug);
    if (existing) {
      throw AppError.conflict('Ya existe una categoría con ese nombre o slug');
    }

    return this.categoriesRepo.create({
      name: dto.name,
      slug,
      description: dto.description ? dto.description : null,
    });
  }

  async update(id: string, dto: UpdateCategoryDto) {
    const existing = await this.categoriesRepo.findById(id);
    if (!existing) {
      throw AppError.notFound('Categoría no encontrada');
    }

    const slug = this.generateValidSlug(dto.name);
    const conflicting = await this.categoriesRepo.findBySlug(slug);
    if (conflicting && conflicting.id !== id) {
      throw AppError.conflict('Ya existe otra categoría con ese nombre o slug');
    }

    return this.categoriesRepo.update(id, {
      name: dto.name,
      slug,
      description: dto.description ? dto.description : null,
    });
  }

  async updateStatus(id: string, isActive: boolean) {
    const existing = await this.categoriesRepo.findById(id);
    if (!existing) {
      throw AppError.notFound('Categoría no encontrada');
    }

    if (existing.isActive === isActive) {
      return { ...existing, cancelledPendingCheckouts: 0 };
    }

    const updated = await this.categoriesRepo.updateStatus(id, isActive);
    const cancelledPendingCheckouts =
      !isActive && this.pendingCheckoutCanceller
        ? await this.pendingCheckoutCanceller.cancelPendingCheckoutsForCatalogTarget(
            { categoryId: id },
            `Cancelada automáticamente porque la categoría "${existing.name}" fue desactivada por el administrador.`,
          )
        : 0;

    return {
      ...updated,
      cancelledPendingCheckouts,
    };
  }

  /**
   * Impide borrado físico cuando existen productos asociados (HU-06 / RF-17),
   * orientando al administrador a desactivar la categoría limpiamente.
   */
  async remove(id: string) {
    const existing = await this.categoriesRepo.findById(id);
    if (!existing) {
      throw AppError.notFound('Categoría no encontrada');
    }

    if (existing._count.products > 0) {
      throw AppError.conflict(
        `No se puede eliminar la categoría porque tiene ${existing._count.products} producto(s) asociado(s). Desactívala en su lugar.`,
      );
    }

    await this.categoriesRepo.deleteById(id);
    return { message: 'Categoría eliminada correctamente.' };
  }
}
