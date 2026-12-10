import { randomUUID } from 'node:crypto';
import { AppError } from '../../shared/errors/AppError.js';
import type { IStorageProvider } from '../../shared/providers/storage/storage.interface.js';
import {
  optimizeProductImage,
  type ImageOptimizerFn,
} from '../../shared/utils/imageOptimizer.js';
import {
  detectImageFormat,
  MAX_IMAGE_SIZE_BYTES,
} from '../../shared/utils/imageValidation.js';
import { sanitizeForLog } from '../../shared/utils/logSanitizer.js';
import {
  calculateEffectivePrice,
  calculateVariantEffectivePrice,
  type PricingInput,
} from '../../shared/utils/pricing.js';
import { slugify } from '../../shared/utils/slug.js';
import type { CategoriesRepository } from '../categories/categories.repository.js';
import type { PendingCheckoutCanceller } from '../orders/orders.dto.js';
import type { SettingsRepository } from '../settings/settings.repository.js';
import type {
  AdminProductsQueryDto,
  CreateProductDto,
  PublicProductsQueryDto,
  UpdateProductDiscountDto,
  UpdateProductDto,
  VariantPayloadDto,
  VariantWriteData,
} from './products.dto.js';
import type { ProductsRepository } from './products.repository.js';

const MAX_PRODUCT_IMAGES = 10;
const FORBIDDEN_ATTRIBUTE_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

export class ProductsService {
  constructor(
    private readonly productsRepo: ProductsRepository,
    private readonly categoriesRepo: CategoriesRepository,
    private readonly storageProvider: IStorageProvider,
    private readonly imageOptimizer: ImageOptimizerFn = optimizeProductImage,
    private readonly settingsRepo?: Pick<SettingsRepository, 'getOrCreate'>,
    private readonly pendingCheckoutCanceller?: PendingCheckoutCanceller,
  ) {}

  private async resolveCatalogFlags(): Promise<{
    trackInventory: boolean;
    enableCategories: boolean;
  }> {
    if (!this.settingsRepo) {
      return { trackInventory: true, enableCategories: true };
    }
    const settings = await this.settingsRepo.getOrCreate();
    return {
      trackInventory: settings.trackInventory,
      enableCategories: settings.enableCategories ?? true,
    };
  }

  private attachPricing<T extends PricingInput>(product: T) {
    return {
      ...product,
      pricing: calculateEffectivePrice(product),
    };
  }

  private enrichPublicProduct<
    T extends PricingInput & {
      variants: Array<{
        priceOverride: number | null;
        applyDiscount?: boolean;
        stock: number;
      }>;
    },
  >(
    product: T,
    flags: { trackInventory: boolean; enableCategories: boolean },
  ) {
    const { trackInventory, enableCategories } = flags;
    const basePricing = calculateEffectivePrice(product);
    const enrichedVariants = product.variants.map((variant) => ({
      ...variant,
      applyDiscount: variant.applyDiscount ?? true,
      pricing: calculateVariantEffectivePrice(
        product,
        variant.priceOverride,
        variant.applyDiscount ?? true,
      ),
    }));
    const discountedVariantsCount = enrichedVariants.filter(
      (v) => v.pricing.hasActiveDiscount,
    ).length;
    const hasAnyVariantDiscount = discountedVariantsCount > 0;
    const hasPartialDiscount =
      hasAnyVariantDiscount && discountedVariantsCount < enrichedVariants.length;

    const distinctEffectivePrices = new Set(
      enrichedVariants.map((v) => v.pricing.effectivePrice),
    );
    const hasVariantPricing =
      enrichedVariants.some((v) => v.priceOverride != null) ||
      distinctEffectivePrices.size > 1;
    const minEffectivePrice =
      enrichedVariants.length > 0
        ? Math.min(...enrichedVariants.map((v) => v.pricing.effectivePrice))
        : basePricing.effectivePrice;
    const hasStock = trackInventory
      ? enrichedVariants.some((v) => v.stock > 0)
      : enrichedVariants.length > 0;

    // Si hay variantes activas pero ninguna tiene descuento activo, la tarjeta pública no muestra badge de oferta
    const pricing =
      enrichedVariants.length > 0 && !hasAnyVariantDiscount
        ? {
            ...basePricing,
            effectivePrice: basePricing.basePrice,
            discountAmount: 0,
            discountPercent: 0,
            hasActiveDiscount: false,
          }
        : basePricing;

    return {
      ...product,
      variants: enrichedVariants,
      pricing,
      hasVariantPricing,
      hasPartialDiscount,
      minEffectivePrice,
      hasStock,
      trackInventory,
      enableCategories,
    };
  }

  async listPublic(query: PublicProductsQueryDto) {
    const flags = await this.resolveCatalogFlags();
    const { items, total } = await this.productsRepo.findPublicCatalog({
      search: query.search?.trim() || undefined,
      categorySlug: flags.enableCategories
        ? query.category?.trim() || undefined
        : undefined,
      onSale: query.onSale === 'true' ? true : undefined,
      enableCategories: flags.enableCategories,
      sort: query.sort,
      page: query.page,
      limit: query.limit,
    });

    return {
      products: items.map((product) => this.enrichPublicProduct(product, flags)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getPublicBySlug(slug: string) {
    const flags = await this.resolveCatalogFlags();
    const product = await this.productsRepo.findPublicBySlug(
      slug,
      flags.enableCategories,
    );
    if (!product) {
      throw AppError.notFound('Producto no encontrado');
    }
    return this.enrichPublicProduct(product, flags);
  }

  async listForAdmin(query: AdminProductsQueryDto = {}) {
    const products = await this.productsRepo.findAllForAdmin({
      search: query.search?.trim() || undefined,
      categoryId: query.categoryId || undefined,
      isActive:
        query.isActive === 'true'
          ? true
          : query.isActive === 'false'
            ? false
            : undefined,
    });
    return products.map((product) => this.attachPricing(product));
  }

  async getById(id: string) {
    const product = await this.productsRepo.findById(id);
    if (!product) {
      throw AppError.notFound('Producto no encontrado');
    }
    return this.attachPricing(product);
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

  private normalizeVariantAxes(axes?: string[]): string[] {
    if (!axes || axes.length === 0) return [];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const raw of axes) {
      const cleaned = raw.trim();
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(cleaned);
      }
      if (result.length >= 3) break;
    }
    return result;
  }

  private normalizeVariantData(
    dto: VariantPayloadDto,
    productAxes: readonly string[] = [],
  ): VariantWriteData {
    const sku = dto.sku.trim().toUpperCase();
    const rawEntries: Array<[string, string]> = [];
    for (const [rawKey, rawValue] of Object.entries(dto.attributes ?? {})) {
      const key = rawKey.trim();
      const value = rawValue.trim();
      if (key && value && !FORBIDDEN_ATTRIBUTE_KEYS.has(key.toLowerCase())) {
        rawEntries.push([key, value]);
      }
    }

    // Usa Map + Object.fromEntries para evitar escritura dinámica sobre objetos (CWE-915 / Prototype Pollution)
    // y ordena las claves según `productAxes` para garantizar que `label` sea 100% determinista.
    const attributeMap = new Map<string, string>();
    const consumedKeys = new Set<string>();
    for (const axis of productAxes) {
      const canonicalAxis = axis.trim();
      if (
        !canonicalAxis ||
        FORBIDDEN_ATTRIBUTE_KEYS.has(canonicalAxis.toLowerCase())
      ) {
        continue;
      }
      const found = rawEntries.find(
        ([k]) => k.toLowerCase() === canonicalAxis.toLowerCase(),
      );
      if (found) {
        attributeMap.set(canonicalAxis, found[1]);
        consumedKeys.add(found[0].toLowerCase());
      }
    }
    for (const [key, value] of rawEntries) {
      if (!consumedKeys.has(key.toLowerCase())) {
        attributeMap.set(key, value);
      }
    }
    const attributes: Record<string, string> = Object.fromEntries(attributeMap);

    const attrColorEntry = Object.entries(attributes).find(([key]) =>
      /^color(es)?$/i.test(key),
    );
    const attrSizeEntry = Object.entries(attributes).find(([key]) =>
      /^(talla|size)$/i.test(key),
    );

    const color = dto.color?.trim() || attrColorEntry?.[1] || null;
    const size = dto.size?.trim() || attrSizeEntry?.[1] || null;
    const attributeValues = Object.values(attributes);
    const label =
      dto.label?.trim() ||
      (attributeValues.length > 0
        ? attributeValues.join(' / ')
        : [color, size].filter(Boolean).join(' / '));

    if (!label) {
      throw AppError.badRequest(
        'La variante debe incluir una etiqueta o al menos un atributo válido',
      );
    }

    if (!Number.isInteger(dto.stock) || dto.stock < 0) {
      throw AppError.badRequest(
        'El stock de la variante debe ser un número entero mayor o igual a 0',
      );
    }

    const priceOverride = dto.priceOverride ?? null;
    if (
      priceOverride !== null &&
      (!Number.isInteger(priceOverride) || priceOverride < 100)
    ) {
      throw AppError.badRequest(
        'El precio propio de la variante debe ser un entero en COP mayor o igual a $100',
      );
    }

    return {
      sku,
      color,
      size,
      attributes,
      label,
      priceOverride,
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
    const { enableCategories } = await this.resolveCatalogFlags();
    const resolvedCategoryId = dto.categoryId ?? null;

    if (resolvedCategoryId) {
      await this.ensureCategoryExists(resolvedCategoryId);
    } else if (enableCategories) {
      throw AppError.badRequest('Debes seleccionar una categoría válida');
    }

    const slug = this.generateValidSlug(dto.name);
    const existingSlug = await this.productsRepo.findBySlug(slug);
    if (existingSlug) {
      throw AppError.conflict('Ya existe un producto con ese nombre o slug');
    }

    const productData = {
      categoryId: resolvedCategoryId,
      name: dto.name,
      slug,
      description: dto.description ? dto.description : null,
      basePrice: dto.basePrice,
      variantAxes: this.normalizeVariantAxes(dto.variantAxes),
    };

    const normalizedVariants = (dto.variants ?? []).map((variant) =>
      this.normalizeVariantData(variant, productData.variantAxes),
    );

    if (normalizedVariants.length === 0) {
      const created = await this.productsRepo.create(productData);
      return this.attachPricing(created);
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

    const createdWithVariants = await this.productsRepo.runInTransaction(
      async (tx) => {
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
      },
    );

    return this.attachPricing(createdWithVariants);
  }

  async update(id: string, dto: UpdateProductDto) {
    const [existing, { enableCategories }] = await Promise.all([
      this.getById(id),
      this.resolveCatalogFlags(),
    ]);

    // Si categorías está apagado y el formulario no envió `categoryId`, preservamos el vínculo previo
    const resolvedCategoryId =
      dto.categoryId === undefined
        ? existing.categoryId
        : (dto.categoryId ?? null);

    if (resolvedCategoryId) {
      await this.ensureCategoryExists(resolvedCategoryId);
    } else if (enableCategories) {
      throw AppError.badRequest('Debes seleccionar una categoría válida');
    }

    if (existing.salePrice != null && dto.basePrice <= existing.salePrice) {
      throw AppError.badRequest(
        'El nuevo precio base debe ser mayor al precio promocional configurado. Ajusta o limpia la oferta primero.',
      );
    }

    const slug = this.generateValidSlug(dto.name);
    const conflicting = await this.productsRepo.findBySlug(slug);
    if (conflicting && conflicting.id !== id) {
      throw AppError.conflict('Ya existe otro producto con ese nombre o slug');
    }

    const updated = await this.productsRepo.update(id, {
      categoryId: resolvedCategoryId,
      name: dto.name,
      slug,
      description: dto.description ? dto.description : null,
      basePrice: dto.basePrice,
      variantAxes:
        dto.variantAxes !== undefined
          ? this.normalizeVariantAxes(dto.variantAxes)
          : (existing.variantAxes ?? []),
    });
    return this.attachPricing(updated);
  }

  async updateStatus(id: string, isActive: boolean) {
    const existing = await this.getById(id);
    if (existing.isActive === isActive) {
      return { ...existing, cancelledPendingCheckouts: 0 };
    }
    const updated = await this.productsRepo.updateStatus(id, isActive);
    const cancelledPendingCheckouts =
      !isActive && this.pendingCheckoutCanceller
        ? await this.pendingCheckoutCanceller.cancelPendingCheckoutsForCatalogTarget(
            { productId: id },
            `Cancelada automáticamente porque el producto "${existing.name}" fue desactivado por el administrador.`,
          )
        : 0;
    return {
      ...this.attachPricing(updated),
      cancelledPendingCheckouts,
    };
  }

  /**
   * Configura descuentos simples (porcentaje 1–99% o precio promocional directo)
   * y el interruptor `isOnSale` en 1 clic (HU-08 / RF-04 / RF-18).
   */
  async updateDiscount(id: string, dto: UpdateProductDiscountDto) {
    const existing = await this.getById(id);

    if (dto.discountPercent != null && dto.salePrice != null) {
      throw AppError.badRequest(
        'Indica un porcentaje de descuento o un precio promocional directo, no ambos a la vez',
      );
    }

    let nextDiscountPercent = existing.discountPercent;
    let nextSalePrice = existing.salePrice;

    if (dto.discountPercent != null) {
      if (
        !Number.isInteger(dto.discountPercent) ||
        dto.discountPercent < 1 ||
        dto.discountPercent > 99
      ) {
        throw AppError.badRequest(
          'El porcentaje de descuento debe ser un entero entre 1% y 99%',
        );
      }
      nextDiscountPercent = dto.discountPercent;
      nextSalePrice = null;
    } else if (dto.salePrice != null) {
      if (
        !Number.isInteger(dto.salePrice) ||
        dto.salePrice <= 0 ||
        dto.salePrice >= existing.basePrice
      ) {
        throw AppError.badRequest(
          'El precio promocional debe ser un entero mayor a $0 y menor al precio base del producto',
        );
      }
      nextSalePrice = dto.salePrice;
      nextDiscountPercent = null;
    } else if (dto.discountPercent === null && dto.salePrice === null) {
      nextDiscountPercent = null;
      nextSalePrice = null;
    }

    if (dto.isOnSale) {
      const hasValidPercent =
        nextDiscountPercent != null &&
        nextDiscountPercent >= 1 &&
        nextDiscountPercent <= 99;
      const hasValidSalePrice =
        nextSalePrice != null &&
        nextSalePrice > 0 &&
        nextSalePrice < existing.basePrice;

      if (!hasValidPercent && !hasValidSalePrice) {
        throw AppError.badRequest(
          'Debes configurar un porcentaje (1–99%) o un precio promocional menor al precio base antes de activar la oferta',
        );
      }
    }

    const hasDiscountConfig =
      nextDiscountPercent != null || nextSalePrice != null;

    // Validación de alcance selectivo por variantes (FIX-02)
    let normalizedVariantIds: string[] | null | undefined = dto.variantIds;
    if (Array.isArray(dto.variantIds)) {
      const uniqueIds = [...new Set(dto.variantIds)];
      if (uniqueIds.length === 0 && (dto.isOnSale || hasDiscountConfig)) {
        throw AppError.badRequest(
          'Selecciona al menos una variante para aplicar la oferta.',
        );
      }

      const ownedIds = new Set(existing.variants.map((v) => v.id));
      const hasForeignVariant = uniqueIds.some((vid) => !ownedIds.has(vid));
      if (hasForeignVariant) {
        throw AppError.badRequest(
          'Una o más variantes seleccionadas no pertenecen a este producto.',
        );
      }

      normalizedVariantIds = uniqueIds;
    }

    const discountWriteData = {
      isOnSale: dto.isOnSale,
      discountPercent: nextDiscountPercent,
      salePrice: nextSalePrice,
    };

    if (normalizedVariantIds !== undefined) {
      const updated = await this.productsRepo.runInTransaction(async (tx) => {
        await this.productsRepo.setDiscountVariants(
          id,
          normalizedVariantIds,
          tx,
        );
        return this.productsRepo.updateDiscount(id, discountWriteData, tx);
      });
      return this.attachPricing(updated);
    }

    const updated = await this.productsRepo.updateDiscount(id, discountWriteData);

    return this.attachPricing(updated);
  }

  /** Verifica que la imagen exista y pertenezca al producto solicitado (previene IDOR). */
  private async getOwnedImageOrThrow(productId: string, imageId: string) {
    const existing = await this.productsRepo.findImageById(imageId);
    if (!existing || existing.productId !== productId) {
      throw AppError.notFound('Imagen no encontrada para este producto');
    }
    return existing;
  }

  /**
   * Impide borrado físico cuando el producto tiene pedidos históricos asociados,
   * recomendando desactivarlo para preservar la trazabilidad comercial.
   * Si se elimina, limpia también sus archivos multimedia en Cloudflare R2.
   */
  async remove(id: string) {
    await this.getById(id);

    const orderItemsCount = await this.productsRepo.countOrderItemsByProduct(id);
    if (orderItemsCount > 0) {
      throw AppError.conflict(
        'No se puede eliminar el producto porque tiene pedidos asociados. Desactívalo en su lugar.',
      );
    }

    const imageKeys = await this.productsRepo.findImageKeysByProductId(id);
    await this.productsRepo.deleteById(id);

    if (imageKeys.length > 0) {
      await Promise.allSettled(
        imageKeys.map((img) => this.storageProvider.delete(img.r2Key)),
      );
    }

    return { message: 'Producto eliminado correctamente.' };
  }

  async addVariant(productId: string, dto: VariantPayloadDto) {
    const product = await this.getById(productId);

    const normalized = this.normalizeVariantData(dto, product.variantAxes);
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
    const [product] = await Promise.all([
      this.getById(productId),
      this.getOwnedVariantOrThrow(productId, variantId),
    ]);

    const normalized = this.normalizeVariantData(dto, product.variantAxes);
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
      return { ...existing, cancelledPendingCheckouts: 0 };
    }
    const updated = await this.productsRepo.updateVariantStatus(
      variantId,
      isActive,
    );
    const cancelledPendingCheckouts =
      !isActive && this.pendingCheckoutCanceller
        ? await this.pendingCheckoutCanceller.cancelPendingCheckoutsForCatalogTarget(
            { variantId },
            `Cancelada automáticamente porque la variante "${existing.label}" fue desactivada por el administrador.`,
          )
        : 0;
    return {
      ...updated,
      cancelledPendingCheckouts,
    };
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

  /**
   * Valida magic bytes, sube la imagen directo a Cloudflare R2 y registra la URL en PostgreSQL.
   * Si falla el guardado en DB, aplica borrado compensatorio en R2 para evitar objetos huérfanos.
   */
  async uploadImage(
    productId: string,
    fileBuffer: Buffer,
    color?: string | null,
  ) {
    const product = await this.getById(productId);

    if (product.images.length >= MAX_PRODUCT_IMAGES) {
      throw AppError.badRequest(
        `Un producto puede tener máximo ${MAX_PRODUCT_IMAGES} imágenes.`,
      );
    }

    if (fileBuffer.length === 0 || fileBuffer.length > MAX_IMAGE_SIZE_BYTES) {
      throw AppError.badRequest(
        'El archivo está vacío o supera el límite permitido de 5 MB.',
      );
    }

    const detected = detectImageFormat(fileBuffer);
    if (!detected) {
      throw AppError.badRequest(
        'El archivo no corresponde a una imagen válida (JPG, PNG, WebP o AVIF).',
      );
    }

    const normalizedColor = color?.trim() || null;
    const optimized = await this.imageOptimizer(fileBuffer);

    const r2Key = `products/${productId}/${randomUUID()}.${optimized.extension}`;
    const uploaded = await this.storageProvider.upload({
      key: r2Key,
      body: optimized.buffer,
      contentType: optimized.mimeType,
    });

    const maxSortOrder = product.images.reduce(
      (max, img) => Math.max(max, img.sortOrder),
      -1,
    );

    try {
      const image = await this.productsRepo.createImage({
        productId,
        url: uploaded.url,
        r2Key: uploaded.key,
        color: normalizedColor,
        isPrimary: product.images.length === 0,
        sortOrder: maxSortOrder + 1,
      });

      const images = await this.productsRepo.findImagesByProductId(productId);
      return { image, images };
    } catch (error) {
      // Compensación: evita dejar archivos huérfanos en R2 si falla PostgreSQL
      await this.storageProvider.delete(uploaded.key).catch((cleanupError) => {
        console.error(
          '[R2 ROLLBACK ERROR] Falló limpieza de archivo temporal:',
          sanitizeForLog(cleanupError),
        );
      });
      throw error;
    }
  }

  /** Asocia o quita el color/opción de una imagen para enlazarla con variantes en tienda. */
  async updateImageColor(
    productId: string,
    imageId: string,
    color: string | null,
  ) {
    await this.getOwnedImageOrThrow(productId, imageId);
    const normalizedColor = color?.trim() || null;
    await this.productsRepo.updateImageColor(imageId, normalizedColor);
    return this.productsRepo.findImagesByProductId(productId);
  }

  async setPrimaryImage(productId: string, imageId: string) {
    const existing = await this.getOwnedImageOrThrow(productId, imageId);

    if (existing.isPrimary) {
      return this.productsRepo.findImagesByProductId(productId);
    }

    return this.productsRepo.runInTransaction(async (tx) => {
      await this.productsRepo.unsetPrimaryImages(productId, tx);
      await this.productsRepo.markImageAsPrimary(imageId, tx);
      return this.productsRepo.findImagesByProductId(productId, tx);
    });
  }

  /**
   * Elimina el objeto físico en Cloudflare R2 y su registro en PostgreSQL.
   * Si era la imagen principal, promueve automáticamente la siguiente imagen disponible.
   */
  async removeImage(productId: string, imageId: string) {
    const existing = await this.getOwnedImageOrThrow(productId, imageId);

    await this.storageProvider.delete(existing.r2Key);

    const images = await this.productsRepo.runInTransaction(async (tx) => {
      await this.productsRepo.deleteImageById(imageId, tx);
      const remaining = await this.productsRepo.findImagesByProductId(
        productId,
        tx,
      );

      const nextPrimary = remaining[0];
      if (existing.isPrimary && nextPrimary && !nextPrimary.isPrimary) {
        await this.productsRepo.markImageAsPrimary(nextPrimary.id, tx);
        return this.productsRepo.findImagesByProductId(productId, tx);
      }

      return remaining;
    });

    return { message: 'Imagen eliminada correctamente.', images };
  }
}
