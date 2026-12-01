import { z } from 'zod';

export const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'El nombre debe tener al menos 2 caracteres')
    .max(80, 'El nombre no puede superar los 80 caracteres'),
  description: z
    .string()
    .trim()
    .max(300, 'La descripción no puede superar los 300 caracteres')
    .optional()
    .or(z.literal('')),
});

export const updateCategorySchema = createCategorySchema;

export const categoryIdParamSchema = z.object({
  id: z.string().uuid('ID de categoría inválido'),
});

export const updateCategoryStatusSchema = z.object({
  isActive: z.boolean(),
});

export type CreateCategoryDto = z.infer<typeof createCategorySchema>;
export type UpdateCategoryDto = z.infer<typeof updateCategorySchema>;
export type UpdateCategoryStatusDto = z.infer<typeof updateCategoryStatusSchema>;
