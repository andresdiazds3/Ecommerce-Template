import { beforeEach, describe, expect, it, vi } from 'vitest';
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
  let service: ProductsService;

  beforeEach(() => {
    productsRepo = {
      runInTransaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn('mock-tx'),
      ),
      findAllForAdmin: vi.fn(),
      findById: vi.fn(),
      findBySlug: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateStatus: vi.fn(),
      updateDiscount: vi.fn(),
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
    };

    categoriesRepo = {
      findById: vi.fn(),
    };

    service = new ProductsService(
      productsRepo as unknown as ProductsRepository,
      categoriesRepo as unknown as CategoriesRepository,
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
        { productId: 'prod-99', sku: 'BUZ-NEG-M', color: 'Negro', size: 'M', label: 'Negro / M', stock: 8 },
        { productId: 'prod-99', sku: 'BUZ-NEG-L', color: 'Negro', size: 'L', label: 'Negro / L', stock: 5 },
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
      label: 'Azul / XL',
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
});
