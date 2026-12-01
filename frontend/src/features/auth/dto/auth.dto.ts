import { z } from 'zod';

export type UserRole = 'ADMIN' | 'CUSTOMER';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role: UserRole;
  emailVerified: boolean;
}

export interface AuthResponseData {
  user: AuthUser;
  accessToken: string;
  message?: string;
}

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .email('Ingresa un correo electrónico válido');

const passwordField = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .max(72, 'La contraseña no puede superar los 72 caracteres');

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Ingresa tu contraseña'),
});

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Ingresa tu nombre completo'),
  email: emailField,
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\s()-]{7,20}$/, 'Número de teléfono inválido')
    .optional()
    .or(z.literal('')),
  password: passwordField,
});

export const verifyEmailSchema = z.object({
  email: emailField,
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'El código debe tener 6 dígitos numéricos'),
});

export const forgotPasswordSchema = z.object({
  email: emailField,
});

export const resetPasswordSchema = z
  .object({
    newPassword: passwordField,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Las contraseñas no coinciden',
    path: ['confirmPassword'],
  });

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
export type VerifyEmailFormValues = z.infer<typeof verifyEmailSchema>;
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
