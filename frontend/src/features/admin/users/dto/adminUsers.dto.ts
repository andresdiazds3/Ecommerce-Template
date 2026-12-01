import { z } from 'zod';

export interface AdminUserItem {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role: 'ADMIN';
  emailVerified: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export const createAdminSchema = z.object({
  fullName: z.string().trim().min(2, 'Ingresa el nombre completo'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Ingresa un correo electrónico válido'),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\s()-]{7,20}$/, 'Número de teléfono inválido')
    .optional()
    .or(z.literal('')),
  password: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres')
    .max(72, 'La contraseña no puede superar los 72 caracteres'),
});

export type CreateAdminFormValues = z.infer<typeof createAdminSchema>;
