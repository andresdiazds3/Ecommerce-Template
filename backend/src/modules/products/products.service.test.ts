import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { IStorageProvider } from '../../shared/providers/storage/storage.interface.js';
import type { ImageOptimizerFn } from '../../shared/utils/imageOptimizer.js';
import type { CategoriesRepository } from '../categories/categories.repository.js';
import type { ProductsRepository } from './products.repository.js';
import { ProductsService } from './products.service.js';

function buildCategory(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'cat-1',
    name: 'Camisetas',
    slug: 'camisetas',
    description: null,
    isActive: true,
    createdAt: new Date('2026-12-01T00:00:00Z'),
    updatedAt: new Date('2026-12-01T00:00:00Z'),
    _count: { products: 1 },
    ...overrides,
  };
}

function buildVariant(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'var-1',
    productId: 'prod-1',
    sku: 'CAM-NEG-M',
    color: 'Negro',
    size: 'M',
    label: 'Negro / M',
    stock: 15,
    isActive: true,
    createdAt: new Date('2026-12-01T00:00:00Z'),
    updatedAt: new Date('2026-12-01T00:00:00Z'),
    _count: { orderItems: 0 },
    ...overrides,
  };
}

function buildProduct(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'prod-1',
    categoryId: 'cat-1',
    name: 'Camiseta Esencial Algodón',
    slug: 'camiseta-esencial-algodon',
    description: '100% algodón peinado',
    basePrice: 85000,
    discountPercent: null,
    salePrice: null,
    isOnSale: false,
    isActive: true,
    createdAt: new Date('2026-12-01T00:00:00Z'),
    updatedAt: new Date('2026-12-01T00:00:00Z'),
    category: { id: 'cat-1', name: 'Camisetas', slug: 'camisetas', isActive: true },
    variants: [buildVariant()],
    images: [],
    _count: { variants: 1, images: 0 },
    ...overrides,
  };
}

describe('ProductsService (HU-07)', () => {
  let productsRepo: Record<keyof ProductsRepository, ReturnType<typeof vi.fn>>;
  let categoriesRepo: Pick<
    Record<keyof CategoriesRepository, ReturnType<typeof vi.fn>>,
    'findById'
  >;
  let storageProvider: Record<keyof IStorageProvider, ReturnType<typeof vi.fn>>;
  let imageOptimizer: Mock<ImageOptimizerFn>;
  let service: ProductsService;

  beforeEach(() => {
    productsRepo = {
      runInTransaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn('mock-tx'),
      ),
      findPublicCatalog: vi.fn(),
      findPublicBySlug: vi.fn(),
      findAllForAdmin: vi.fn(),
      findById: vi.fn(),
      findBySlug: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateStatus: vi.fn(),
      updateDiscount: vi.fn(),
      setDiscountVariants: vi.fn().mockResolvedValue(undefined),
      deleteById: vi.fn(),
      countOrderItemsByProduct: vi.fn(),
      findVariantById: vi.fn(),
      findVariantBySku: vi.fn(),
      findVariantsBySkus: vi.fn(),
      createVariant: vi.fn(),
      createManyVariants: vi.fn(),
      updateVariant: vi.fn(),
      updateVariantStock: vi.fn(),
      updateVariantStatus: vi.fn(),
      deleteVariantById: vi.fn(),
      findImagesByProductId: vi.fn(),
      findImageKeysByProductId: vi.fn().mockResolvedValue([]),
      findImageById: vi.fn(),
      createImage: vi.fn(),
      updateImageColor: vi.fn(),
      unsetPrimaryImages: vi.fn(),
      markImageAsPrimary: vi.fn(),
      deleteImageById: vi.fn(),
    };

    categoriesRepo = {
      findById: vi.fn(),
    };

    storageProvider = {
      upload: vi.fn(),
      delete: vi.fn().mockResolvedValue(undefined),
    };

    imageOptimizer = vi.fn<ImageOptimizerFn>(async (buf: Buffer) => ({
      buffer: buf,
      mimeType: 'image/webp',
      extension: 'webp',
    }));

    service = new ProductsService(
      productsRepo as unknown as ProductsRepository,
      categoriesRepo as unknown as CategoriesRepository,
      storageProvider as unknown as IStorageProvider,
      imageOptimizer,
    );
  });

  it('crea producto sin variantes generando slug único en COP', async () => {
    const created = buildProduct({
      name: 'Buzo Oversize Negro',
      slug: 'buzo-oversize-negro',
      basePrice: 145000,
      variants: [],
    });
    categoriesRepo.findById.mockResolvedValue(buildCategory());
    productsRepo.findBySlug.mockResolvedValue(null);
    productsRepo.create.mockResolvedValue(created);

    const result = await service.create({
      categoryId: 'cat-1',
      name: 'Buzo Oversize Negro',
      description: 'Algodón perchado 350g',
      basePrice: 145000,
    });

    expect(result.slug).toBe('buzo-oversize-negro');
    expect(productsRepo.create).toHaveBeenCalledWith({
      categoryId: 'cat-1',
      name: 'Buzo Oversize Negro',
      slug: 'buzo-oversize-negro',
      description: 'Algodón perchado 350g',
      basePrice: 145000,
      variantAxes: [],
    });
    expect(productsRepo.runInTransaction).not.toHaveBeenCalled();
  });

  it('crea producto con variantes iniciales de forma atómica en transacción', async () => {
    const createdShell = buildProduct({ id: 'prod-99', variants: [] });
    const fullProduct = buildProduct({
      id: 'prod-99',
      variants: [
        buildVariant({ id: 'v-1', productId: 'prod-99', sku: 'BUZ-NEG-M', label: 'Negro / M', stock: 8 }),
        buildVariant({ id: 'v-2', productId: 'prod-99', sku: 'BUZ-NEG-L', label: 'Negro / L', stock: 5 }),
      ],
    });

    categoriesRepo.findById.mockResolvedValue(buildCategory());
    productsRepo.findBySlug.mockResolvedValue(null);
    productsRepo.findVariantsBySkus.mockResolvedValue([]);
    productsRepo.create.mockResolvedValue(createdShell);
    productsRepo.createManyVariants.mockResolvedValue(undefined);
    productsRepo.findById.mockResolvedValue(fullProduct);

    const result = await service.create({
      categoryId: 'cat-1',
      name: 'Buzo Oversize',
      description: '',
      basePrice: 145000,
      variants: [
        { sku: 'buz-neg-m', color: 'Negro', size: 'M', label: '', stock: 8 },
        { sku: 'buz-neg-l', color: 'Negro', size: 'L', label: 'Negro / L', stock: 5 },
      ],
    });

    expect(productsRepo.runInTransaction).toHaveBeenCalledTimes(1);
    expect(productsRepo.createManyVariants).toHaveBeenCalledWith(
      [
        {
          productId: 'prod-99',
          sku: 'BUZ-NEG-M',
          color: 'Negro',
          size: 'M',
          attributes: {},
          label: 'Negro / M',
          priceOverride: null,
          stock: 8,
        },
        {
          productId: 'prod-99',
          sku: 'BUZ-NEG-L',
          color: 'Negro',
          size: 'L',
          attributes: {},
          label: 'Negro / L',
          priceOverride: null,
          stock: 5,
        },
      ],
      'mock-tx',
    );
    expect(result.variants).toHaveLength(2);
  });

  it('rechaza creación con 404 si la categoría no existe', async () => {
    categoriesRepo.findById.mockResolvedValue(null);

    await expect(
      service.create({
        categoryId: 'cat-missing',
        name: 'Camiseta',
        description: '',
        basePrice: 50000,
      }),
    ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
    expect(productsRepo.create).not.toHaveBeenCalled();
  });

  it('rechaza creación con 409 si el slug ya existe o si hay SKUs duplicados', async () => {
    categoriesRepo.findById.mockResolvedValue(buildCategory());
    productsRepo.findBySlug.mockResolvedValueOnce({ id: 'prod-1', slug: 'camiseta' });

    await expect(
      service.create({
        categoryId: 'cat-1',
        name: 'Camiseta',
        description: '',
        basePrice: 50000,
      }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });

    // SKUs duplicados dentro del mismo payload
    productsRepo.findBySlug.mockResolvedValueOnce(null);
    await expect(
      service.create({
        categoryId: 'cat-1',
        name: 'Camiseta Nueva',
        description: '',
        basePrice: 50000,
        variants: [
          { sku: 'CAM-01', color: 'Negro', size: 'M', label: '', stock: 5 },
          { sku: 'cam-01', color: 'Negro', size: 'L', label: '', stock: 3 },
        ],
      }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });

    // SKU ya existente en base de datos
    productsRepo.findBySlug.mockResolvedValueOnce(null);
    productsRepo.findVariantsBySkus.mockResolvedValueOnce([{ id: 'var-1', sku: 'CAM-NEG-M' }]);
    await expect(
      service.create({
        categoryId: 'cat-1',
        name: 'Camiseta Nueva',
        description: '',
        basePrice: 50000,
        variants: [
          { sku: 'cam-neg-m', color: 'Negro', size: 'M', label: '', stock: 5 },
        ],
      }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });
  });

  it('actualiza producto permitiendo conservar su propio slug y rechaza colisión con otro', async () => {
    const existing = buildProduct();
    categoriesRepo.findById.mockResolvedValue(buildCategory());
    productsRepo.findById.mockResolvedValue(existing);
    productsRepo.findBySlug.mockResolvedValueOnce({ id: 'prod-1', slug: 'camiseta-esencial-algodon' });
    productsRepo.update.mockResolvedValue(buildProduct({ basePrice: 92000 }));

    const updated = await service.update('prod-1', {
      categoryId: 'cat-1',
      name: 'Camiseta Esencial Algodón',
      description: 'Actualizada',
      basePrice: 92000,
    });
    expect(updated.basePrice).toBe(92000);

    productsRepo.findBySlug.mockResolvedValueOnce({ id: 'prod-2', slug: 'gorra-clasica' });
    await expect(
      service.update('prod-1', {
        categoryId: 'cat-1',
        name: 'Gorra Clásica',
        description: '',
        basePrice: 92000,
      }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });
  });

  it('desactiva producto de forma idempotente y bloquea borrado si tiene pedidos asociados', async () => {
    const active = buildProduct({ isActive: true });
    const inactive = buildProduct({ isActive: false });
    productsRepo.findById.mockResolvedValueOnce(active).mockResolvedValueOnce(inactive);
    productsRepo.updateStatus.mockResolvedValue(inactive);

    const toggled = await service.updateStatus('prod-1', false);
    expect(toggled.isActive).toBe(false);

    const same = await service.updateStatus('prod-1', false);
    expect(same.isActive).toBe(false);
    expect(productsRepo.updateStatus).toHaveBeenCalledTimes(1);

    // Bloqueo por pedidos asociados
    productsRepo.findById.mockResolvedValueOnce(active);
    productsRepo.countOrderItemsByProduct.mockResolvedValueOnce(2);
    await expect(service.remove('prod-1')).rejects.toMatchObject({
      statusCode: 409,
      code: 'CONFLICT',
    });
    expect(productsRepo.deleteById).not.toHaveBeenCalled();

    // Borrado permitido sin pedidos
    productsRepo.findById.mockResolvedValueOnce(active);
    productsRepo.countOrderItemsByProduct.mockResolvedValueOnce(0);
    productsRepo.deleteById.mockResolvedValueOnce(undefined);
    const removed = await service.remove('prod-1');
    expect(removed.message).toContain('eliminado');
  });

  it('agrega variante normalizando SKU a mayúsculas y componiendo etiqueta automática', async () => {
    productsRepo.findById.mockResolvedValue(buildProduct());
    productsRepo.findVariantBySku.mockResolvedValue(null);
    productsRepo.createVariant.mockResolvedValue(
      buildVariant({ sku: 'CAM-AZU-XL', color: 'Azul', size: 'XL', label: 'Azul / XL', stock: 7 }),
    );

    const variant = await service.addVariant('prod-1', {
      sku: ' cam-azu-xl ',
      color: 'Azul',
      size: 'XL',
      label: '',
      stock: 7,
    });

    expect(productsRepo.createVariant).toHaveBeenCalledWith({
      productId: 'prod-1',
      sku: 'CAM-AZU-XL',
      color: 'Azul',
      size: 'XL',
      attributes: {},
      label: 'Azul / XL',
      priceOverride: null,
      stock: 7,
    });
    expect(variant.sku).toBe('CAM-AZU-XL');
  });

  it('impide SKU duplicado y stock negativo en variantes', async () => {
    productsRepo.findById.mockResolvedValue(buildProduct());
    productsRepo.findVariantBySku.mockResolvedValue({ id: 'var-1', sku: 'CAM-NEG-M', productId: 'prod-1' });

    await expect(
      service.addVariant('prod-1', {
        sku: 'cam-neg-m',
        color: 'Negro',
        size: 'M',
        label: 'Negro / M',
        stock: 5,
      }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });

    await expect(
      service.updateVariantStock('prod-1', 'var-1', -3),
    ).rejects.toMatchObject({ statusCode: 400, code: 'BAD_REQUEST' });
  });

  it('protege variantes contra acceso cruzado entre productos (IDOR) y borrado con pedidos', async () => {
    // Variante pertenece a otro producto
    productsRepo.findVariantById.mockResolvedValue(buildVariant({ productId: 'prod-other' }));

    await expect(
      service.updateVariantStock('prod-1', 'var-1', 20),
    ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });

    await expect(
      service.removeVariant('prod-1', 'var-1'),
    ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });

    // Variante con pedidos asociados no puede eliminarse físicamente
    productsRepo.findVariantById.mockResolvedValueOnce(
      buildVariant({ productId: 'prod-1', _count: { orderItems: 4 } }),
    );
    await expect(service.removeVariant('prod-1', 'var-1')).rejects.toMatchObject({
      statusCode: 409,
      code: 'CONFLICT',
    });
    expect(productsRepo.deleteVariantById).not.toHaveBeenCalled();

    // Variante sin pedidos sí puede eliminarse
    productsRepo.findVariantById.mockResolvedValueOnce(
      buildVariant({ productId: 'prod-1', _count: { orderItems: 0 } }),
    );
    productsRepo.deleteVariantById.mockResolvedValueOnce(undefined);
    const res = await service.removeVariant('prod-1', 'var-1');
    expect(res.message).toContain('eliminada');
  });

  it('configura descuento por porcentaje (1-99%), precio promocional directo y toggle 1-clic (HU-08)', async () => {
    // 1. Porcentaje de descuento
    productsRepo.findById.mockResolvedValueOnce(buildProduct({ basePrice: 100000 }));
    productsRepo.updateDiscount.mockResolvedValueOnce(
      buildProduct({
        basePrice: 100000,
        discountPercent: 20,
        salePrice: null,
        isOnSale: true,
      }),
    );

    const byPercent = await service.updateDiscount('prod-1', {
      isOnSale: true,
      discountPercent: 20,
    });
    expect(productsRepo.updateDiscount).toHaveBeenCalledWith('prod-1', {
      isOnSale: true,
      discountPercent: 20,
      salePrice: null,
    });
    expect(byPercent.pricing).toEqual({
      basePrice: 100000,
      effectivePrice: 80000,
      discountAmount: 20000,
      discountPercent: 20,
      hasActiveDiscount: true,
    });

    // 2. Precio promocional directo
    productsRepo.findById.mockResolvedValueOnce(buildProduct({ basePrice: 100000 }));
    productsRepo.updateDiscount.mockResolvedValueOnce(
      buildProduct({
        basePrice: 100000,
        discountPercent: null,
        salePrice: 69900,
        isOnSale: true,
      }),
    );

    const bySalePrice = await service.updateDiscount('prod-1', {
      isOnSale: true,
      salePrice: 69900,
    });
    expect(productsRepo.updateDiscount).toHaveBeenLastCalledWith('prod-1', {
      isOnSale: true,
      discountPercent: null,
      salePrice: 69900,
    });
    expect(bySalePrice.pricing.effectivePrice).toBe(69900);

    // 3. Interruptor 1-clic (desactivar sin perder configuración)
    productsRepo.findById.mockResolvedValueOnce(
      buildProduct({
        basePrice: 100000,
        discountPercent: 20,
        salePrice: null,
        isOnSale: true,
      }),
    );
    productsRepo.updateDiscount.mockResolvedValueOnce(
      buildProduct({
        basePrice: 100000,
        discountPercent: 20,
        salePrice: null,
        isOnSale: false,
      }),
    );

    const toggledOff = await service.updateDiscount('prod-1', {
      isOnSale: false,
    });
    expect(productsRepo.updateDiscount).toHaveBeenLastCalledWith('prod-1', {
      isOnSale: false,
      discountPercent: 20,
      salePrice: null,
    });
    expect(toggledOff.pricing.effectivePrice).toBe(100000);
    expect(toggledOff.pricing.hasActiveDiscount).toBe(false);
  });

  it('rechaza descuentos inválidos y protege basePrice contra salePrice superior (HU-08)', async () => {
    // Activar oferta sin tener descuento configurado
    productsRepo.findById.mockResolvedValueOnce(buildProduct());
    await expect(
      service.updateDiscount('prod-1', { isOnSale: true }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'BAD_REQUEST' });

    // Enviar porcentaje y salePrice simultáneamente
    productsRepo.findById.mockResolvedValueOnce(buildProduct());
    await expect(
      service.updateDiscount('prod-1', {
        isOnSale: true,
        discountPercent: 15,
        salePrice: 70000,
      }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'BAD_REQUEST' });

    // Precio promocional igual o mayor al precio base
    productsRepo.findById.mockResolvedValueOnce(buildProduct({ basePrice: 85000 }));
    await expect(
      service.updateDiscount('prod-1', { isOnSale: true, salePrice: 85000 }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'BAD_REQUEST' });

    // Bajar basePrice por debajo del salePrice configurado
    productsRepo.findById.mockResolvedValueOnce(
      buildProduct({ basePrice: 85000, salePrice: 70000, isOnSale: true }),
    );
    categoriesRepo.findById.mockResolvedValueOnce(buildCategory());
    await expect(
      service.update('prod-1', {
        categoryId: 'cat-1',
        name: 'Camiseta Esencial Algodón',
        description: '',
        basePrice: 65000,
      }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'BAD_REQUEST' });
  });

  it('sube imagen válida a R2 marcando la primera como principal y realiza rollback si falla DB (HU-09)', async () => {
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const savedImage = {
      id: 'img-1',
      url: 'https://pub-demo.r2.dev/products/prod-1/abc.webp',
      isPrimary: true,
      sortOrder: 0,
    };

    productsRepo.findById.mockResolvedValueOnce(buildProduct({ images: [] }));
    storageProvider.upload.mockResolvedValueOnce({
      key: 'products/prod-1/abc.webp',
      url: savedImage.url,
    });
    productsRepo.createImage.mockResolvedValueOnce(savedImage);
    productsRepo.findImagesByProductId.mockResolvedValueOnce([savedImage]);

    const result = await service.uploadImage('prod-1', validPng);

    expect(imageOptimizer).toHaveBeenCalledWith(validPng);
    expect(storageProvider.upload).toHaveBeenCalledWith(
      expect.objectContaining({
        contentType: 'image/webp',
        body: validPng,
      }),
    );
    expect(productsRepo.createImage).toHaveBeenCalledWith(
      expect.objectContaining({
        productId: 'prod-1',
        isPrimary: true,
        sortOrder: 0,
      }),
    );
    expect(result.image.isPrimary).toBe(true);

    // Si falla PostgreSQL tras subir a R2, ejecuta borrado compensatorio en R2
    productsRepo.findById.mockResolvedValueOnce(buildProduct({ images: [] }));
    storageProvider.upload.mockResolvedValueOnce({
      key: 'products/prod-1/orphan.png',
      url: 'https://pub-demo.r2.dev/products/prod-1/orphan.png',
    });
    productsRepo.createImage.mockRejectedValueOnce(new Error('DB failure'));

    await expect(service.uploadImage('prod-1', validPng)).rejects.toThrow(
      'DB failure',
    );
    expect(storageProvider.delete).toHaveBeenCalledWith(
      'products/prod-1/orphan.png',
    );
  });

  it('rechaza archivos falsificados o exceso de 10 imágenes en uploadImage (HU-09)', async () => {
    productsRepo.findById.mockResolvedValueOnce(buildProduct({ images: [] }));
    await expect(
      service.uploadImage('prod-1', Buffer.from('<script>alert(1)</script>')),
    ).rejects.toMatchObject({ statusCode: 400, code: 'BAD_REQUEST' });
    expect(storageProvider.upload).not.toHaveBeenCalled();

    const tenImages = Array.from({ length: 10 }, (_, idx) => ({
      id: `img-${idx}`,
      url: `https://pub-demo.r2.dev/${idx}.png`,
      isPrimary: idx === 0,
      sortOrder: idx,
    }));
    productsRepo.findById.mockResolvedValueOnce(
      buildProduct({ images: tenImages }),
    );
    await expect(
      service.uploadImage(
        'prod-1',
        Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 1, 2, 3, 4, 5, 6, 7]),
      ),
    ).rejects.toMatchObject({ statusCode: 400, code: 'BAD_REQUEST' });
  });

  it('borra imagen de R2 promoviendo la siguiente a principal y protege contra IDOR (HU-09)', async () => {
    // Protección anti-IDOR entre productos
    productsRepo.findImageById.mockResolvedValueOnce({
      id: 'img-9',
      productId: 'prod-other',
      url: 'https://pub-demo.r2.dev/other.png',
      r2Key: 'products/prod-other/other.png',
      isPrimary: false,
      sortOrder: 0,
    });
    await expect(service.removeImage('prod-1', 'img-9')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    });
    expect(storageProvider.delete).not.toHaveBeenCalled();

    // Borrado de imagen principal -> elimina de R2 y promueve img-2
    const nextImage = {
      id: 'img-2',
      url: 'https://pub-demo.r2.dev/products/prod-1/2.png',
      isPrimary: false,
      sortOrder: 1,
    };
    productsRepo.findImageById.mockResolvedValueOnce({
      id: 'img-1',
      productId: 'prod-1',
      url: 'https://pub-demo.r2.dev/products/prod-1/1.png',
      r2Key: 'products/prod-1/1.png',
      isPrimary: true,
      sortOrder: 0,
    });
    productsRepo.deleteImageById.mockResolvedValueOnce(undefined);
    productsRepo.findImagesByProductId
      .mockResolvedValueOnce([nextImage])
      .mockResolvedValueOnce([{ ...nextImage, isPrimary: true }]);
    productsRepo.markImageAsPrimary.mockResolvedValueOnce({
      ...nextImage,
      isPrimary: true,
    });

    const removed = await service.removeImage('prod-1', 'img-1');
    expect(storageProvider.delete).toHaveBeenCalledWith('products/prod-1/1.png');
    expect(productsRepo.markImageAsPrimary).toHaveBeenCalledWith(
      'img-2',
      'mock-tx',
    );
    expect(removed.images[0]?.isPrimary).toBe(true);
  });

  it('soporta priceOverride opcional por variante y asociación de color en imágenes', async () => {
    productsRepo.findById.mockResolvedValueOnce(buildProduct({ basePrice: 28000 }));
    productsRepo.findVariantBySku.mockResolvedValueOnce(null);
    productsRepo.createVariant.mockResolvedValueOnce(
      buildVariant({
        sku: 'CAF-500G',
        color: null,
        size: '500 g',
        label: 'Bolsa 500 g',
        priceOverride: 50000,
        stock: 12,
      }),
    );

    await service.addVariant('prod-1', {
      sku: 'caf-500g',
      color: '',
      size: '500 g',
      label: 'Bolsa 500 g',
      priceOverride: 50000,
      stock: 12,
    });

    expect(productsRepo.createVariant).toHaveBeenCalledWith({
      productId: 'prod-1',
      sku: 'CAF-500G',
      color: null,
      size: '500 g',
      attributes: {},
      label: 'Bolsa 500 g',
      priceOverride: 50000,
      stock: 12,
    });

    // Asociar color a una imagen existente
    productsRepo.findImageById.mockResolvedValueOnce({
      id: 'img-1',
      productId: 'prod-1',
      url: 'https://pub-demo.r2.dev/products/prod-1/1.webp',
      r2Key: 'products/prod-1/1.webp',
      color: null,
      isPrimary: true,
      sortOrder: 0,
    });
    productsRepo.updateImageColor.mockResolvedValueOnce({
      id: 'img-1',
      url: 'https://pub-demo.r2.dev/products/prod-1/1.webp',
      color: 'Blanco',
      isPrimary: true,
      sortOrder: 0,
    });
    productsRepo.findImagesByProductId.mockResolvedValueOnce([
      {
        id: 'img-1',
        url: 'https://pub-demo.r2.dev/products/prod-1/1.webp',
        color: 'Blanco',
        isPrimary: true,
        sortOrder: 0,
      },
    ]);

    const updatedImages = await service.updateImageColor(
      'prod-1',
      'img-1',
      ' Blanco ',
    );
    expect(productsRepo.updateImageColor).toHaveBeenCalledWith('img-1', 'Blanco');
    expect(updatedImages[0]?.color).toBe('Blanco');
  });

  it('lista catálogo público con paginación, minEffectivePrice y hasStock (HU-10)', async () => {
    productsRepo.findPublicCatalog.mockResolvedValueOnce({
      items: [
        buildProduct({
          basePrice: 85000,
          discountPercent: 15,
          isOnSale: true,
          variants: [
            buildVariant({ priceOverride: null, stock: 5 }),
            buildVariant({ id: 'var-2', priceOverride: 60000, stock: 3 }),
          ],
        }),
      ],
      total: 15,
    });

    const result = await service.listPublic({
      search: 'camiseta',
      category: 'camisetas',
      onSale: 'true',
      sort: 'newest',
      page: 1,
      limit: 12,
    });

    expect(result.pagination).toEqual({
      page: 1,
      limit: 12,
      total: 15,
      totalPages: 2,
    });
    expect(result.products[0]?.hasStock).toBe(true);
    expect(result.products[0]?.hasVariantPricing).toBe(true);
    expect(result.products[0]?.minEffectivePrice).toBe(51000); // 60000 - 15%
    expect(result.products[0]?.variants[1]?.pricing.effectivePrice).toBe(51000);
  });

  it('obtiene producto público por slug y lanza 404 si no existe o está inactivo (HU-10)', async () => {
    productsRepo.findPublicBySlug.mockResolvedValueOnce(
      buildProduct({ slug: 'camiseta-esencial-algodon', variants: [] }),
    );
    const found = await service.getPublicBySlug('camiseta-esencial-algodon');
    expect(found.slug).toBe('camiseta-esencial-algodon');
    expect(found.hasStock).toBe(false);

    productsRepo.findPublicBySlug.mockResolvedValueOnce(null);
    await expect(service.getPublicBySlug('no-existe')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    });
  });

  it('expone hasStock=true con variantes en stock=0 cuando trackInventory=false y cancela checkouts PENDING al desactivar (FIX-04)', async () => {
    const settingsRepoMock = {
      getOrCreate: vi.fn().mockResolvedValue({
        storeName: 'Horizon',
        originCity: 'Medellín',
        shippingMode: 'FLAT_NATIONAL',
        flatShippingCop: 15000,
        localCityShippingCop: 8000,
        nationalShippingCop: 15000,
        freeShippingThresholdCop: 200000,
        enableMercadoPago: true,
        enableBankTransfer: true,
        enableCashOnDelivery: false,
        trackInventory: false,
        whatsappMessageTemplate: null,
        updatedAt: new Date(),
      }),
    };
    const pendingCanceller = {
      cancelPendingCheckoutsForCatalogTarget: vi.fn().mockResolvedValue(2),
    };

    const untrackedProductsService = new ProductsService(
      productsRepo as unknown as ProductsRepository,
      categoriesRepo as unknown as CategoriesRepository,
      storageProvider as unknown as IStorageProvider,
      imageOptimizer,
      settingsRepoMock,
      pendingCanceller,
    );

    productsRepo.findPublicBySlug.mockResolvedValueOnce(
      buildProduct({
        variants: [buildVariant({ stock: 0 })],
      }),
    );
    const pub = await untrackedProductsService.getPublicBySlug(
      'camiseta-esencial-algodon',
    );
    expect(pub.trackInventory).toBe(false);
    expect(pub.hasStock).toBe(true);

    productsRepo.findById.mockResolvedValueOnce(buildProduct({ isActive: true }));
    productsRepo.updateStatus.mockResolvedValueOnce(
      buildProduct({ isActive: false }),
    );
    const deactivated = await untrackedProductsService.updateStatus(
      'prod-1',
      false,
    );
    expect(deactivated.cancelledPendingCheckouts).toBe(2);
    expect(
      pendingCanceller.cancelPendingCheckoutsForCatalogTarget,
    ).toHaveBeenCalledWith(
      { productId: 'prod-1' },
      expect.stringContaining('desactivado'),
    );
  });

  it('aplica oferta selectiva solo a variantes elegidas, rechaza IDs ajenos y calcula hasPartialDiscount en catálogo (FIX-02)', async () => {
    const varA = buildVariant({ id: 'var-a', applyDiscount: true });
    const varB = buildVariant({ id: 'var-b', sku: 'CAM-BLA-M', applyDiscount: false });
    const product = buildProduct({
      basePrice: 100000,
      discountPercent: 20,
      isOnSale: true,
      variants: [varA, varB],
    });

    // 1. Aplica descuento solo a var-a
    productsRepo.findById.mockResolvedValueOnce(product);
    productsRepo.updateDiscount.mockResolvedValueOnce(product);

    await service.updateDiscount('prod-1', {
      isOnSale: true,
      discountPercent: 20,
      variantIds: ['var-a'],
    });

    expect(productsRepo.setDiscountVariants).toHaveBeenCalledWith(
      'prod-1',
      ['var-a'],
      'mock-tx',
    );
    expect(productsRepo.updateDiscount).toHaveBeenCalledWith(
      'prod-1',
      { isOnSale: true, discountPercent: 20, salePrice: null },
      'mock-tx',
    );

    // 2. Rechaza variante ajena (anti-IDOR) y lista vacía con oferta activa
    productsRepo.findById.mockResolvedValueOnce(product);
    await expect(
      service.updateDiscount('prod-1', {
        isOnSale: true,
        discountPercent: 20,
        variantIds: ['var-ajena'],
      }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'BAD_REQUEST' });

    productsRepo.findById.mockResolvedValueOnce(product);
    await expect(
      service.updateDiscount('prod-1', {
        isOnSale: true,
        discountPercent: 20,
        variantIds: [],
      }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'BAD_REQUEST' });

    // 3. Catálogo público refleja descuento solo en var-a, hasPartialDiscount=true y hasVariantPricing=true
    productsRepo.findPublicBySlug.mockResolvedValueOnce(product);
    const pub = await service.getPublicBySlug('camiseta-esencial-algodon');
    expect(pub.hasPartialDiscount).toBe(true);
    expect(pub.hasVariantPricing).toBe(true);
    expect(pub.minEffectivePrice).toBe(80000);
    expect(pub.variants[0]?.pricing.effectivePrice).toBe(80000);
    expect(pub.variants[0]?.pricing.hasActiveDiscount).toBe(true);
    expect(pub.variants[1]?.pricing.effectivePrice).toBe(100000);
    expect(pub.variants[1]?.pricing.hasActiveDiscount).toBe(false);
  });

  it('normaliza variantAxes (sin duplicados, máx. 3) y genera label/color/size desde attributes dinámicos', async () => {
    categoriesRepo.findById.mockResolvedValue(buildCategory());
    productsRepo.findBySlug.mockResolvedValue(null);
    productsRepo.findVariantsBySkus.mockResolvedValue([]);
    productsRepo.create.mockResolvedValue(
      buildProduct({ variantAxes: ['Gramaje', 'Molienda'] }),
    );
    productsRepo.createManyVariants.mockResolvedValue({ count: 1 });
    productsRepo.findById.mockResolvedValue(
      buildProduct({ variantAxes: ['Gramaje', 'Molienda'] }),
    );

    await service.create({
      categoryId: 'cat-1',
      name: 'Café Origen Huila',
      basePrice: 42000,
      variantAxes: ['  Gramaje ', 'gramaje', 'Molienda', 'Extra1', 'Extra2'],
      variants: [
        {
          sku: 'caf-500-gr',
          attributes: { Gramaje: '500 gr', Molienda: 'Grano' },
          stock: 20,
        },
      ],
    });

    expect(productsRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        variantAxes: ['Gramaje', 'Molienda', 'Extra1'],
      }),
      'mock-tx',
    );
    expect(productsRepo.createManyVariants).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          sku: 'CAF-500-GR',
          color: null,
          size: null,
          attributes: { Gramaje: '500 gr', Molienda: 'Grano' },
          label: '500 gr / Grano',
        }),
      ],
      'mock-tx',
    );

    // Sincronización automática de color/size cuando los atributos incluyen Color y Talla
    productsRepo.findById.mockResolvedValueOnce(
      buildProduct({ variantAxes: ['Color', 'Talla'] }),
    );
    productsRepo.findVariantBySku.mockResolvedValueOnce(null);
    productsRepo.createVariant.mockResolvedValueOnce(buildVariant());

    await service.addVariant('prod-1', {
      sku: 'buz-neg-l',
      attributes: { Color: 'Negro', Talla: 'L' },
      stock: 8,
    });

    expect(productsRepo.createVariant).toHaveBeenCalledWith(
      expect.objectContaining({
        sku: 'BUZ-NEG-L',
        color: 'Negro',
        size: 'L',
        attributes: { Color: 'Negro', Talla: 'L' },
        label: 'Negro / L',
      }),
    );
  });

  it('permite operar sin categorías cuando enableCategories=false preservando vínculos previos al editar', async () => {
    const settingsRepoNoCats = {
      getOrCreate: vi.fn().mockResolvedValue({
        trackInventory: true,
        enableCategories: false,
      }),
    };
    const noCatService = new ProductsService(
      productsRepo as unknown as ProductsRepository,
      categoriesRepo as unknown as CategoriesRepository,
      storageProvider as unknown as IStorageProvider,
      imageOptimizer,
      settingsRepoNoCats as never,
    );

    // 1. Crear producto sin categoryId cuando enableCategories=false
    productsRepo.findBySlug.mockResolvedValueOnce(null);
    productsRepo.create.mockResolvedValueOnce(
      buildProduct({ categoryId: null, category: null }),
    );
    await noCatService.create({
      name: 'Café Especial Puente',
      basePrice: 48000,
      variantAxes: ['Gramaje'],
    });
    expect(categoriesRepo.findById).not.toHaveBeenCalled();
    expect(productsRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        categoryId: null,
        name: 'Café Especial Puente',
      }),
    );

    // 2. Al editar un producto existente que sí tenía categoría sin enviar categoryId, la preserva
    productsRepo.findById.mockResolvedValueOnce(
      buildProduct({ id: 'prod-1', categoryId: 'cat-1' }),
    );
    categoriesRepo.findById.mockResolvedValueOnce(buildCategory());
    productsRepo.findBySlug.mockResolvedValueOnce({ id: 'prod-1', slug: 'cafe-especial' });
    productsRepo.update.mockResolvedValueOnce(
      buildProduct({ id: 'prod-1', categoryId: 'cat-1', basePrice: 52000 }),
    );
    await noCatService.update('prod-1', {
      name: 'Café Especial',
      basePrice: 52000,
    });
    expect(productsRepo.update).toHaveBeenCalledWith(
      'prod-1',
      expect.objectContaining({ categoryId: 'cat-1' }),
    );

    // 3. Con enableCategories=false, listPublic ignora filtro ?category y propaga enableCategories=false
    productsRepo.findPublicCatalog.mockResolvedValueOnce({
      items: [buildProduct({ categoryId: null, category: null })],
      total: 1,
    });
    const publicRes = await noCatService.listPublic({
      category: 'camisetas',
      sort: 'newest',
      page: 1,
      limit: 12,
    });
    expect(productsRepo.findPublicCatalog).toHaveBeenCalledWith(
      expect.objectContaining({
        categorySlug: undefined,
        enableCategories: false,
      }),
    );
    expect(publicRes.products[0]?.enableCategories).toBe(false);

    // 4. Con enableCategories=true (por defecto), rechaza crear producto sin categoryId
    await expect(
      service.create({
        name: 'Producto sin categoría',
        basePrice: 30000,
      }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'BAD_REQUEST' });
  });
});
