import { z } from 'zod';

export const createAdminUserSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'El nombre debe tener al menos 2 caracteres')
    .max(100, 'El nombre no puede superar los 100 caracteres'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Ingresa un correo electrónico válido'),
  password: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres')
    .max(72, 'La contraseña no puede superar los 72 caracteres'),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\s()-]{7,20}$/, 'Número de teléfono inválido')
    .optional(),
});

export const adminUserIdParamSchema = z.object({
  id: z.string().uuid('ID de administrador inválido'),
});

export const updateAdminStatusSchema = z.object({
  isActive: z.boolean(),
});

export type CreateAdminUserDto = z.infer<typeof createAdminUserSchema>;
export type UpdateAdminStatusDto = z.infer<typeof updateAdminStatusSchema>;
