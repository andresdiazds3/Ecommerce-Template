import { z } from 'zod';

const skuSchema = z
  .string()
  .trim()
  .min(2, 'El SKU debe tener al menos 2 caracteres')
  .max(60, 'El SKU no puede superar los 60 caracteres')
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9._-]*$/,
    'El SKU solo puede contener letras, números, guiones, puntos o guiones bajos',
  )
  .transform((value) => value.toUpperCase());

const stockSchema = z
  .number({ error: 'El stock debe ser un número entero' })
  .int('El stock debe ser un número entero')
  .min(0, 'El stock no puede ser negativo')
  .max(1_000_000, 'El stock supera el límite permitido');

const optionalShortText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} no puede superar los ${max} caracteres`)
    .optional()
    .or(z.literal(''));

const priceCopSchema = z
  .number({ error: 'El precio debe ser un número entero en COP' })
  .int('El precio debe ser un entero en COP sin decimales')
  .min(100, 'El precio mínimo es $100 COP')
  .max(1_000_000_000, 'El precio supera el límite permitido');

const FORBIDDEN_ATTRIBUTE_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

const safeAttributeKeySchema = z
  .string()
  .trim()
  .min(1, 'El nombre del atributo no puede estar vacío')
  .max(40, 'El nombre del atributo no puede superar los 40 caracteres')
  .refine(
    (key) => !FORBIDDEN_ATTRIBUTE_KEYS.has(key.toLowerCase()),
    'Nombre de atributo no permitido',
  );

const variantAxesSchema = z
  .array(safeAttributeKeySchema)
  .max(3, 'Puedes definir máximo 3 atributos por producto');

const variantAttributesSchema = z
  .record(
    safeAttributeKeySchema,
    z
      .string()
      .trim()
      .max(60, 'El valor del atributo no puede superar los 60 caracteres'),
  )
  .refine(
    (record) => Object.keys(record).length <= 5,
    'Una variante puede tener máximo 5 atributos',
  )
  .optional();

export const variantPayloadSchema = z
  .object({
    sku: skuSchema,
    color: optionalShortText(50, 'El color'),
    size: optionalShortText(50, 'La talla'),
    attributes: variantAttributesSchema,
    label: optionalShortText(120, 'La etiqueta'),
    priceOverride: priceCopSchema.nullable().optional(),
    stock: stockSchema.default(0),
  })
  .refine(
    (data) => {
      const hasAttributeValue = Object.values(data.attributes ?? {}).some(
        (value) => value.trim().length > 0,
      );
      return Boolean(
        data.label?.trim() ||
          data.color?.trim() ||
          data.size?.trim() ||
          hasAttributeValue,
      );
    },
    {
      message:
        'Debes indicar una etiqueta o al menos un atributo (color, talla, gramaje, etc.) para la variante',
      path: ['label'],
    },
  );

const optionalCategoryIdSchema = z.preprocess(
  (val) => {
    if (val === '' || val === null) return null;
    return val;
  },
  z
    .string()
    .uuid('Debes seleccionar una categoría válida')
    .nullable()
    .optional(),
);

export const updateProductSchema = z.object({
  categoryId: optionalCategoryIdSchema,
  name: z
    .string()
    .trim()
    .min(2, 'El nombre debe tener al menos 2 caracteres')
    .max(140, 'El nombre no puede superar los 140 caracteres'),
  description: optionalShortText(2000, 'La descripción'),
  basePrice: priceCopSchema,
  variantAxes: variantAxesSchema.optional(),
});

export const createProductSchema = updateProductSchema.extend({
  variants: z
    .array(variantPayloadSchema)
    .max(100, 'No puedes crear más de 100 variantes a la vez')
    .optional(),
});

export const productIdParamSchema = z.object({
  id: z.string().uuid('ID de producto inválido'),
});

export const variantParamsSchema = z.object({
  id: z.string().uuid('ID de producto inválido'),
  variantId: z.string().uuid('ID de variante inválido'),
});

export const imageParamsSchema = z.object({
  id: z.string().uuid('ID de producto inválido'),
  imageId: z.string().uuid('ID de imagen inválido'),
});

export const updateStatusSchema = z.object({
  isActive: z.boolean(),
});

export const updateVariantStockSchema = z.object({
  stock: stockSchema,
});

export const updateProductDiscountSchema = z
  .object({
    isOnSale: z.boolean(),
    discountPercent: z
      .number({ error: 'El porcentaje debe ser un número entero' })
      .int('El porcentaje debe ser un número entero')
      .min(1, 'El porcentaje mínimo es 1%')
      .max(99, 'El porcentaje máximo es 99%')
      .nullable()
      .optional(),
    salePrice: z
      .number({ error: 'El precio promocional debe ser un entero en COP' })
      .int('El precio promocional debe ser un entero en COP sin decimales')
      .min(1, 'El precio promocional debe ser mayor a $0 COP')
      .max(1_000_000_000, 'El precio promocional supera el límite permitido')
      .nullable()
      .optional(),
    /**
     * Alcance opcional por variantes (FIX-02):
     * - `undefined`: conserva la selección actual (ej. toggle rápido 1-clic `isOnSale`).
     * - `null`: aplica la oferta a todas las variantes del producto.
     * - `string[]`: aplica la oferta únicamente a los IDs indicados.
     */
    variantIds: z
      .array(z.string().uuid('ID de variante inválido'))
      .max(200, 'No puedes seleccionar más de 200 variantes')
      .nullable()
      .optional(),
  })
  .refine(
    (data) => !(data.discountPercent != null && data.salePrice != null),
    {
      message:
        'Indica un porcentaje de descuento o un precio promocional directo, no ambos a la vez',
      path: ['discountPercent'],
    },
  );

export const updateProductImageSchema = z.object({
  color: optionalShortText(120, 'La opción asociada').nullable(),
});

export const adminProductsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  categoryId: z.string().uuid('Categoría inválida').optional().or(z.literal('')),
  isActive: z.enum(['true', 'false']).optional(),
});

export const productSlugParamSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, 'Slug de producto inválido')
    .max(160, 'Slug de producto inválido'),
});

export const publicProductsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  category: z.string().trim().max(100).optional(),
  onSale: z.enum(['true', 'false']).optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc']).default('newest'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});

// Tipos inferidos de entrada HTTP (Zod)
export type VariantPayloadDto = z.infer<typeof variantPayloadSchema>;
export type CreateProductDto = z.infer<typeof createProductSchema>;
export type UpdateProductDto = z.infer<typeof updateProductSchema>;
export type UpdateStatusDto = z.infer<typeof updateStatusSchema>;
export type UpdateVariantStockDto = z.infer<typeof updateVariantStockSchema>;
export type UpdateProductDiscountDto = z.infer<typeof updateProductDiscountSchema>;
export type UpdateProductImageDto = z.infer<typeof updateProductImageSchema>;
export type AdminProductsQueryDto = z.infer<typeof adminProductsQuerySchema>;
export type PublicProductsQueryDto = z.infer<typeof publicProductsQuerySchema>;

// Tipos de datos normalizados para la capa de persistencia (Service -> Repository)
export interface PublicProductFilters {
  search?: string;
  categorySlug?: string;
  onSale?: boolean;
  enableCategories?: boolean;
  sort: 'newest' | 'price_asc' | 'price_desc';
  page: number;
  limit: number;
}

export interface AdminProductFilters {
  search?: string;
  categoryId?: string;
  isActive?: boolean;
}

export interface ProductWriteData {
  categoryId: string | null;
  name: string;
  slug: string;
  description: string | null;
  basePrice: number;
  variantAxes: string[];
}

export interface ProductDiscountWriteData {
  isOnSale: boolean;
  discountPercent: number | null;
  salePrice: number | null;
}

export interface VariantWriteData {
  sku: string;
  color: string | null;
  size: string | null;
  attributes: Record<string, string>;
  label: string;
  priceOverride: number | null;
  stock: number;
}

export type CreateVariantData = VariantWriteData & { productId: string };

export interface CreateProductImageData {
  productId: string;
  url: string;
  r2Key: string;
  color: string | null;
  isPrimary: boolean;
  sortOrder: number;
}
