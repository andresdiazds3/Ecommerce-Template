import { prisma, type DbClient } from '../../shared/db/prisma.js';
import type {
  AdminProductFilters,
  CreateProductImageData,
  CreateVariantData,
  ProductDiscountWriteData,
  ProductWriteData,
  PublicProductFilters,
  VariantWriteData,
} from './products.dto.js';

const variantInclude = {
  _count: {
    select: { orderItems: true },
  },
} as const;

const productImageSelect = {
  id: true,
  url: true,
  color: true,
  isPrimary: true,
  sortOrder: true,
} as const;

const publicProductSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  basePrice: true,
  discountPercent: true,
  salePrice: true,
  isOnSale: true,
  variantAxes: true,
  createdAt: true,
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
  images: {
    orderBy: [{ isPrimary: 'desc' as const }, { sortOrder: 'asc' as const }],
    select: productImageSelect,
  },
  variants: {
    where: { isActive: true },
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      sku: true,
      color: true,
      size: true,
      attributes: true,
      label: true,
      priceOverride: true,
      applyDiscount: true,
      stock: true,
    },
  },
};

const adminProductInclude = {
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
      isActive: true,
    },
  },
  variants: {
    orderBy: [{ isActive: 'desc' as const }, { createdAt: 'asc' as const }],
    include: variantInclude,
  },
  images: {
    orderBy: [{ isPrimary: 'desc' as const }, { sortOrder: 'asc' as const }],
    select: productImageSelect,
  },
  _count: {
    select: {
      variants: true,
      images: true,
    },
  },
};

export class ProductsRepository {
  /** Ejecuta una operación compuesta en transacción ACID de PostgreSQL. */
  async runInTransaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
    return prisma.$transaction((tx) => fn(tx));
  }

  /** Lista productos activos del escaparate público con filtros, búsqueda y paginación (HU-10). */
  async findPublicCatalog(
    filters: PublicProductFilters,
    db: DbClient = prisma,
  ) {
    const search = filters.search?.trim();
    const enableCategories = filters.enableCategories ?? true;
    const categoryWhere = !enableCategories
      ? {}
      : filters.categorySlug
        ? {
            category: {
              isActive: true,
              slug: filters.categorySlug,
            },
          }
        : {
            OR: [{ categoryId: null }, { category: { isActive: true } }],
          };

    const andConditions = [
      categoryWhere,
      ...(filters.onSale
        ? [
            {
              isOnSale: true,
              variants: {
                some: {
                  isActive: true,
                  applyDiscount: true,
                },
              },
            },
          ]
        : []),
      ...(search
        ? [
            {
              OR: [
                { name: { contains: search, mode: 'insensitive' as const } },
                {
                  description: {
                    contains: search,
                    mode: 'insensitive' as const,
                  },
                },
                { slug: { contains: search, mode: 'insensitive' as const } },
                {
                  variants: {
                    some: {
                      isActive: true,
                      OR: [
                        {
                          color: {
                            contains: search,
                            mode: 'insensitive' as const,
                          },
                        },
                        {
                          label: {
                            contains: search,
                            mode: 'insensitive' as const,
                          },
                        },
                        {
                          sku: {
                            contains: search,
                            mode: 'insensitive' as const,
                          },
                        },
                      ],
                    },
                  },
                },
              ],
            },
          ]
        : []),
    ];

    const where = {
      isActive: true,
      AND: andConditions,
    };

    const orderBy =
      filters.sort === 'price_asc'
        ? [{ basePrice: 'asc' as const }, { createdAt: 'desc' as const }]
        : filters.sort === 'price_desc'
          ? [{ basePrice: 'desc' as const }, { createdAt: 'desc' as const }]
          : [{ createdAt: 'desc' as const }];

    const [items, total] = await Promise.all([
      db.product.findMany({
        where,
        select: publicProductSelect,
        orderBy,
        skip: (filters.page - 1) * filters.limit,
        take: filters.limit,
      }),
      db.product.count({ where }),
    ]);

    return { items, total };
  }

  /** Obtiene un producto activo por su slug para la página de detalle público (HU-10 / HU-11). */
  async findPublicBySlug(
    slug: string,
    enableCategories = true,
    db: DbClient = prisma,
  ) {
    return db.product.findFirst({
      where: {
        slug,
        isActive: true,
        ...(enableCategories
          ? {
              OR: [{ categoryId: null }, { category: { isActive: true } }],
            }
          : {}),
      },
      select: publicProductSelect,
    });
  }

  /** Lista productos con categoría, variantes e inventario para el panel admin (HU-07). */
  async findAllForAdmin(
    filters: AdminProductFilters = {},
    db: DbClient = prisma,
  ) {
    const search = filters.search?.trim();

    return db.product.findMany({
      where: {
        ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
        ...(typeof filters.isActive === 'boolean'
          ? { isActive: filters.isActive }
          : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { slug: { contains: search, mode: 'insensitive' } },
                {
                  variants: {
                    some: {
                      OR: [
                        { sku: { contains: search, mode: 'insensitive' } },
                        { label: { contains: search, mode: 'insensitive' } },
                      ],
                    },
                  },
                },
              ],
            }
          : {}),
      },
      include: adminProductInclude,
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async findById(id: string, db: DbClient = prisma) {
    return db.product.findUnique({
      where: { id },
      include: adminProductInclude,
    });
  }

  async findBySlug(slug: string, db: DbClient = prisma) {
    return db.product.findUnique({
      where: { slug },
      select: { id: true, slug: true },
    });
  }

  async create(data: ProductWriteData, db: DbClient = prisma) {
    return db.product.create({
      data: {
        ...data,
        isActive: true,
      },
      include: adminProductInclude,
    });
  }

  async update(id: string, data: ProductWriteData, db: DbClient = prisma) {
    return db.product.update({
      where: { id },
      data,
      include: adminProductInclude,
    });
  }

  async updateStatus(id: string, isActive: boolean, db: DbClient = prisma) {
    return db.product.update({
      where: { id },
      data: { isActive },
      include: adminProductInclude,
    });
  }

  async updateDiscount(
    id: string,
    data: ProductDiscountWriteData,
    db: DbClient = prisma,
  ) {
    return db.product.update({
      where: { id },
      data,
      include: adminProductInclude,
    });
  }

  /**
   * Actualiza qué variantes de un producto participan en la oferta (FIX-02):
   * - `variantIds === null`: marca `applyDiscount = true` en todas las variantes.
   * - `variantIds: string[]`: marca `true` en las seleccionadas y `false` en las demás.
   */
  async setDiscountVariants(
    productId: string,
    variantIds: string[] | null,
    db: DbClient = prisma,
  ): Promise<void> {
    if (variantIds === null) {
      await db.productVariant.updateMany({
        where: { productId },
        data: { applyDiscount: true },
      });
      return;
    }

    await db.productVariant.updateMany({
      where: { productId, id: { in: variantIds } },
      data: { applyDiscount: true },
    });
    await db.productVariant.updateMany({
      where: { productId, id: { notIn: variantIds } },
      data: { applyDiscount: false },
    });
  }

  async deleteById(id: string, db: DbClient = prisma) {
    return db.product.delete({
      where: { id },
    });
  }

  async countOrderItemsByProduct(productId: string, db: DbClient = prisma) {
    return db.orderItem.count({
      where: {
        variant: {
          productId,
        },
      },
    });
  }

  async findVariantById(variantId: string, db: DbClient = prisma) {
    return db.productVariant.findUnique({
      where: { id: variantId },
      include: variantInclude,
    });
  }

  async findVariantBySku(sku: string, db: DbClient = prisma) {
    return db.productVariant.findUnique({
      where: { sku },
      select: { id: true, sku: true, productId: true },
    });
  }

  async findVariantsBySkus(skus: string[], db: DbClient = prisma) {
    if (skus.length === 0) return [];
    return db.productVariant.findMany({
      where: { sku: { in: skus } },
      select: { id: true, sku: true },
    });
  }

  async createVariant(data: CreateVariantData, db: DbClient = prisma) {
    return db.productVariant.create({
      data: {
        ...data,
        isActive: true,
      },
      include: variantInclude,
    });
  }

  async createManyVariants(
    variants: CreateVariantData[],
    db: DbClient = prisma,
  ) {
    if (variants.length === 0) return;
    await db.productVariant.createMany({
      data: variants.map((variant) => ({
        ...variant,
        isActive: true,
      })),
    });
  }

  async updateVariant(
    variantId: string,
    data: VariantWriteData,
    db: DbClient = prisma,
  ) {
    return db.productVariant.update({
      where: { id: variantId },
      data,
      include: variantInclude,
    });
  }

  async updateVariantStock(
    variantId: string,
    stock: number,
    db: DbClient = prisma,
  ) {
    return db.productVariant.update({
      where: { id: variantId },
      data: { stock },
      include: variantInclude,
    });
  }

  async updateVariantStatus(
    variantId: string,
    isActive: boolean,
    db: DbClient = prisma,
  ) {
    return db.productVariant.update({
      where: { id: variantId },
      data: { isActive },
      include: variantInclude,
    });
  }

  async deleteVariantById(variantId: string, db: DbClient = prisma) {
    return db.productVariant.delete({
      where: { id: variantId },
    });
  }

  async findImagesByProductId(productId: string, db: DbClient = prisma) {
    return db.productImage.findMany({
      where: { productId },
      select: productImageSelect,
      orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async findImageKeysByProductId(productId: string, db: DbClient = prisma) {
    return db.productImage.findMany({
      where: { productId },
      select: { r2Key: true },
    });
  }

  async findImageById(imageId: string, db: DbClient = prisma) {
    return db.productImage.findUnique({
      where: { id: imageId },
      select: {
        id: true,
        productId: true,
        url: true,
        r2Key: true,
        color: true,
        isPrimary: true,
        sortOrder: true,
      },
    });
  }

  async createImage(data: CreateProductImageData, db: DbClient = prisma) {
    return db.productImage.create({
      data,
      select: productImageSelect,
    });
  }

  async updateImageColor(
    imageId: string,
    color: string | null,
    db: DbClient = prisma,
  ) {
    return db.productImage.update({
      where: { id: imageId },
      data: { color },
      select: productImageSelect,
    });
  }

  async unsetPrimaryImages(productId: string, db: DbClient = prisma) {
    await db.productImage.updateMany({
      where: { productId, isPrimary: true },
      data: { isPrimary: false },
    });
  }

  async markImageAsPrimary(imageId: string, db: DbClient = prisma) {
    return db.productImage.update({
      where: { id: imageId },
      data: { isPrimary: true },
      select: productImageSelect,
    });
  }

  async deleteImageById(imageId: string, db: DbClient = prisma) {
    return db.productImage.delete({
      where: { id: imageId },
    });
  }
}
