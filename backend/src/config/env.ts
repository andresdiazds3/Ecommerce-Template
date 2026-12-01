import 'dotenv/config';
import { z } from 'zod';

/**
 * Esquema de validación estricta para las variables de entorno del backend.
 * Si falta una variable crítica o tiene formato inválido, el servidor aborta
 * al iniciar para evitar fallos silenciosos en tiempo de ejecución.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  // Orígenes permitidos en CORS y URL pública del escaparate (para enlaces de correo)
  CORS_ORIGIN: z.string().min(1, 'CORS_ORIGIN es obligatorio'),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),

  // Base de datos y seguridad base
  DATABASE_URL: z.string().min(1, 'DATABASE_URL es obligatorio'),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET debe tener al menos 32 caracteres'),
  JWT_EXPIRES_IN: z.string().default('7d'),

  // Integraciones externas (se activan en Sprints 2 y 3)
  MP_ACCESS_TOKEN: z.string().optional(),
  MP_WEBHOOK_SECRET: z.string().optional(),
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET_NAME: z.string().optional(),
  R2_PUBLIC_URL: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const formattedErrors = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');

  console.error(
    `[ENV ERROR] Variables de entorno inválidas o faltantes:\n${formattedErrors}`,
  );
  process.exit(1);
}

/** Lista normalizada de orígenes permitidos para CORS. */
export const corsOrigins = parsed.data.CORS_ORIGIN.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export const env = parsed.data;
