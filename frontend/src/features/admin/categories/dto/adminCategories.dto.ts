import { z } from 'zod';

export interface AdminCategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  cancelledPendingCheckouts?: number;
  createdAt: string;
  updatedAt: string;
  _count: {
    products: number;
  };
}

export const categoryFormSchema = z.object({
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

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;
