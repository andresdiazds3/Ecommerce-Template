import { z } from 'zod';

export interface AdminProductVariant {
  id: string;
  productId: string;
  sku: string;
  color: string | null;
  size: string | null;
  attributes?: Record<string, string>;
  label: string;
  priceOverride: number | null;
  applyDiscount: boolean;
  stock: number;
  isActive: boolean;
  cancelledPendingCheckouts?: number;
  createdAt: string;
  updatedAt: string;
  _count: {
    orderItems: number;
  };
}

export interface AdminProductImage {
  id: string;
  url: string;
  color: string | null;
  isPrimary: boolean;
  sortOrder: number;
}

export interface ProductPricing {
  basePrice: number;
  effectivePrice: number;
  discountAmount: number;
  discountPercent: number;
  hasActiveDiscount: boolean;
}

export interface UpdateProductDiscountPayload {
  isOnSale: boolean;
  discountPercent?: number | null;
  salePrice?: number | null;
  variantIds?: string[] | null;
}

export interface AdminProductItem {
  id: string;
  categoryId: string | null;
  name: string;
  slug: string;
  description: string | null;
  basePrice: number;
  discountPercent: number | null;
  salePrice: number | null;
  isOnSale: boolean;
  variantAxes?: string[];
  pricing: ProductPricing;
  isActive: boolean;
  cancelledPendingCheckouts?: number;
  createdAt: string;
  updatedAt: string;
  category: {
    id: string;
    name: string;
    slug: string;
    isActive: boolean;
  } | null;
  variants: AdminProductVariant[];
  images: AdminProductImage[];
  _count: {
    variants: number;
    images: number;
  };
}

export interface AdminProductFilters {
  search?: string;
  categoryId?: string;
  isActive?: 'true' | 'false';
}

export const productFormSchema = z.object({
  categoryId: z
    .string()
    .uuid('Debes seleccionar una categoría válida')
    .nullable()
    .optional(),
  name: z
    .string()
    .trim()
    .min(2, 'El nombre debe tener al menos 2 caracteres')
    .max(140, 'El nombre no puede superar los 140 caracteres'),
  description: z
    .string()
    .trim()
    .max(2000, 'La descripción no puede superar los 2000 caracteres')
    .optional()
    .or(z.literal('')),
  basePrice: z
    .number({ error: 'Ingresa un precio entero válido en COP' })
    .int('El precio debe ser un número entero en COP')
    .min(100, 'El precio mínimo es $100 COP')
    .max(1_000_000_000, 'El precio supera el límite permitido'),
  variantAxes: z
    .array(
      z
        .string()
        .trim()
        .min(1, 'El nombre del atributo no puede estar vacío')
        .max(40, 'El nombre del atributo no puede superar los 40 caracteres'),
    )
    .max(3, 'Puedes definir máximo 3 atributos por producto')
    .optional(),
});

export const variantFormSchema = z
  .object({
    sku: z
      .string()
      .trim()
      .min(2, 'El SKU debe tener al menos 2 caracteres')
      .max(60, 'El SKU no puede superar los 60 caracteres')
      .regex(
        /^[A-Za-z0-9][A-Za-z0-9._-]*$/,
        'Solo letras, números, guiones, puntos o guiones bajos',
      )
      .transform((value) => value.toUpperCase()),
    color: z
      .string()
      .trim()
      .max(50, 'El color no puede superar los 50 caracteres')
      .optional()
      .or(z.literal('')),
    size: z
      .string()
      .trim()
      .max(50, 'La talla no puede superar los 50 caracteres')
      .optional()
      .or(z.literal('')),
    attributes: z
      .record(
        z.string().trim().min(1).max(40),
        z
          .string()
          .trim()
          .max(60, 'El valor del atributo no puede superar los 60 caracteres'),
      )
      .optional(),
    label: z
      .string()
      .trim()
      .max(120, 'La etiqueta no puede superar los 120 caracteres')
      .optional()
      .or(z.literal('')),
    priceOverride: z
      .number({ error: 'Ingresa un precio entero válido en COP' })
      .int('El precio debe ser un número entero en COP')
      .min(100, 'El precio mínimo es $100 COP')
      .max(1_000_000_000, 'El precio supera el límite permitido')
      .nullable()
      .optional(),
    stock: z
      .number({ error: 'Ingresa una cantidad entera de stock' })
      .int('El stock debe ser un número entero')
      .min(0, 'El stock no puede ser negativo')
      .max(1_000_000, 'El stock supera el límite permitido'),
  })
  .refine(
    (data) => {
      const hasAttributeValue = Object.values(data.attributes ?? {}).some(
        (val) => val.trim().length > 0,
      );
      return Boolean(
        data.label?.trim() ||
          data.color?.trim() ||
          data.size?.trim() ||
          hasAttributeValue,
      );
    },
    {
      message: 'Indica una etiqueta o al menos un atributo (color, talla, gramaje, etc.)',
      path: ['label'],
    },
  );

export type ProductFormValues = z.infer<typeof productFormSchema>;
export type VariantFormValues = z.infer<typeof variantFormSchema>;

/** Suma el stock disponible de las variantes activas de un producto. */
export function getActiveProductStock(
  product: Pick<AdminProductItem, 'variants'>,
): number {
  return product.variants
    .filter((variant) => variant.isActive)
    .reduce((sum, variant) => sum + variant.stock, 0);
}

/** Indica si alguna variante del producto ya está vinculada a pedidos. */
export function hasProductOrders(
  product: Pick<AdminProductItem, 'variants'>,
): boolean {
  return product.variants.some((variant) => variant._count.orderItems > 0);
}

/** Indica si el producto tiene un descuento válido listo para activar en 1 clic. */
export function hasConfiguredDiscount(
  product: Pick<AdminProductItem, 'basePrice' | 'discountPercent' | 'salePrice'>,
): boolean {
  const validPercent =
    product.discountPercent != null &&
    product.discountPercent >= 1 &&
    product.discountPercent <= 99;
  const validSalePrice =
    product.salePrice != null &&
    product.salePrice > 0 &&
    product.salePrice < product.basePrice;
  return validPercent || validSalePrice;
}
