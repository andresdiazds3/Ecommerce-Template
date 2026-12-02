import { AppError } from '../../shared/errors/AppError.js';
import { slugify } from '../../shared/utils/slug.js';
import type { CategoriesRepository } from '../categories/categories.repository.js';
import type {
  AdminProductsQueryDto,
  CreateProductDto,
  UpdateProductDto,
  VariantPayloadDto,
  VariantWriteData,
} from './products.dto.js';
import type { ProductsRepository } from './products.repository.js';

export class ProductsService {
  constructor(
    private readonly productsRepo: ProductsRepository,
    private readonly categoriesRepo: CategoriesRepository,
  ) {}

  async listForAdmin(query: AdminProductsQueryDto = {}) {
    return this.productsRepo.findAllForAdmin({
      search: query.search?.trim() || undefined,
      categoryId: query.categoryId || undefined,
      isActive:
        query.isActive === 'true'
          ? true
          : query.isActive === 'false'
            ? false
            : undefined,
    });
  }

  async getById(id: string) {
    const product = await this.productsRepo.findById(id);
    if (!product) {
      throw AppError.notFound('Producto no encontrado');
    }
    return product;
  }

  private generateValidSlug(name: string): string {
    const slug = slugify(name);
    if (!slug) {
      throw AppError.badRequest(
        'El nombre del producto debe incluir letras o números válidos',
      );
    }
    return slug;
  }

  private normalizeVariantData(dto: VariantPayloadDto): VariantWriteData {
    const sku = dto.sku.trim().toUpperCase();
    const color = dto.color?.trim() || null;
    const size = dto.size?.trim() || null;
    const label =
      dto.label?.trim() || [color, size].filter(Boolean).join(' / ');

    if (!label) {
      throw AppError.badRequest(
        'La variante debe incluir una etiqueta o al menos color/talla',
      );
    }

    if (!Number.isInteger(dto.stock) || dto.stock < 0) {
      throw AppError.badRequest(
        'El stock de la variante debe ser un número entero mayor o igual a 0',
      );
    }

    return {
      sku,
      color,
      size,
      label,
      stock: dto.stock,
    };
  }

  private async ensureCategoryExists(categoryId: string) {
    const category = await this.categoriesRepo.findById(categoryId);
    if (!category) {
      throw AppError.notFound('La categoría seleccionada no existe');
    }
    return category;
  }

  /** Verifica que la variante exista y pertenezca al producto solicitado (previene IDOR). */
  private async getOwnedVariantOrThrow(productId: string, variantId: string) {
    const existing = await this.productsRepo.findVariantById(variantId);
    if (!existing || existing.productId !== productId) {
      throw AppError.notFound('Variante no encontrada para este producto');
    }
    return existing;
  }

  async create(dto: CreateProductDto) {
    await this.ensureCategoryExists(dto.categoryId);

    const slug = this.generateValidSlug(dto.name);
    const existingSlug = await this.productsRepo.findBySlug(slug);
    if (existingSlug) {
      throw AppError.conflict('Ya existe un producto con ese nombre o slug');
    }

    const productData = {
      categoryId: dto.categoryId,
      name: dto.name,
      slug,
      description: dto.description ? dto.description : null,
      basePrice: dto.basePrice,
    };

    const normalizedVariants = (dto.variants ?? []).map((variant) =>
      this.normalizeVariantData(variant),
    );

    if (normalizedVariants.length === 0) {
      return this.productsRepo.create(productData);
    }

    const seenSkus = new Set<string>();
    for (const variant of normalizedVariants) {
      if (seenSkus.has(variant.sku)) {
        throw AppError.conflict(
          `El SKU "${variant.sku}" está duplicado en la lista de variantes`,
        );
      }
      seenSkus.add(variant.sku);
    }

    const conflictingSkus = await this.productsRepo.findVariantsBySkus([
      ...seenSkus,
    ]);
    if (conflictingSkus.length > 0) {
      const list = conflictingSkus.map((item) => item.sku).join(', ');
      throw AppError.conflict(`Ya existe una variante con el SKU: ${list}`);
    }

    return this.productsRepo.runInTransaction(async (tx) => {
      const created = await this.productsRepo.create(productData, tx);

      await this.productsRepo.createManyVariants(
        normalizedVariants.map((variant) => ({
          productId: created.id,
          ...variant,
        })),
        tx,
      );

      const fullProduct = await this.productsRepo.findById(created.id, tx);
      return fullProduct ?? created;
    });
  }

  async update(id: string, dto: UpdateProductDto) {
    await this.getById(id);
    await this.ensureCategoryExists(dto.categoryId);

    const slug = this.generateValidSlug(dto.name);
    const conflicting = await this.productsRepo.findBySlug(slug);
    if (conflicting && conflicting.id !== id) {
      throw AppError.conflict('Ya existe otro producto con ese nombre o slug');
    }

    return this.productsRepo.update(id, {
      categoryId: dto.categoryId,
      name: dto.name,
      slug,
      description: dto.description ? dto.description : null,
      basePrice: dto.basePrice,
    });
  }

  async updateStatus(id: string, isActive: boolean) {
    const existing = await this.getById(id);
    if (existing.isActive === isActive) {
      return existing;
    }
    return this.productsRepo.updateStatus(id, isActive);
  }

  /**
   * Impide borrado físico cuando el producto tiene pedidos históricos asociados,
   * recomendando desactivarlo para preservar la trazabilidad comercial.
   */
  async remove(id: string) {
    await this.getById(id);

    const orderItemsCount = await this.productsRepo.countOrderItemsByProduct(id);
    if (orderItemsCount > 0) {
      throw AppError.conflict(
        'No se puede eliminar el producto porque tiene pedidos asociados. Desactívalo en su lugar.',
      );
    }

    await this.productsRepo.deleteById(id);
    return { message: 'Producto eliminado correctamente.' };
  }

  async addVariant(productId: string, dto: VariantPayloadDto) {
    await this.getById(productId);

    const normalized = this.normalizeVariantData(dto);
    const existingSku = await this.productsRepo.findVariantBySku(normalized.sku);
    if (existingSku) {
      throw AppError.conflict(
        `Ya existe una variante registrada con el SKU "${normalized.sku}"`,
      );
    }

    return this.productsRepo.createVariant({
      productId,
      ...normalized,
    });
  }

  async updateVariant(
    productId: string,
    variantId: string,
    dto: VariantPayloadDto,
  ) {
    await this.getOwnedVariantOrThrow(productId, variantId);

    const normalized = this.normalizeVariantData(dto);
    const conflictingSku = await this.productsRepo.findVariantBySku(
      normalized.sku,
    );
    if (conflictingSku && conflictingSku.id !== variantId) {
      throw AppError.conflict(
        `Ya existe otra variante registrada con el SKU "${normalized.sku}"`,
      );
    }

    return this.productsRepo.updateVariant(variantId, normalized);
  }

  async updateVariantStock(productId: string, variantId: string, stock: number) {
    if (!Number.isInteger(stock) || stock < 0) {
      throw AppError.badRequest(
        'El stock debe ser un número entero mayor o igual a 0',
      );
    }

    await this.getOwnedVariantOrThrow(productId, variantId);
    return this.productsRepo.updateVariantStock(variantId, stock);
  }

  async updateVariantStatus(
    productId: string,
    variantId: string,
    isActive: boolean,
  ) {
    const existing = await this.getOwnedVariantOrThrow(productId, variantId);
    if (existing.isActive === isActive) {
      return existing;
    }
    return this.productsRepo.updateVariantStatus(variantId, isActive);
  }

  async removeVariant(productId: string, variantId: string) {
    const existing = await this.getOwnedVariantOrThrow(productId, variantId);

    if (existing._count.orderItems > 0) {
      throw AppError.conflict(
        'No se puede eliminar la variante porque tiene pedidos asociados. Desactívala en su lugar.',
      );
    }

    await this.productsRepo.deleteVariantById(variantId);
    return { message: 'Variante eliminada correctamente.' };
  }
}
