import 'dotenv/config';
import { z } from 'zod';

const optionalNonEmptyString = z.preprocess(
  (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
  z.string().trim().min(1).optional(),
);

const optionalEmail = z.preprocess(
  (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
  z.string().trim().email().optional(),
);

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

  // Parámetros comerciales de envío calculados 100% en servidor (COP enteros, RF-10)
  SHIPPING_FLAT_RATE_COP: z.coerce.number().int().min(0).default(15000),
  FREE_SHIPPING_THRESHOLD_COP: z.coerce.number().int().min(0).default(200000),

  // Nombre comercial de la tienda (usado en mensajes de pedidos y WhatsApp)
  STORE_NAME: z.string().trim().min(1).default('Horizon Commerce'),

  // Integraciones externas (se activan en Sprints 2 y 3)
  // BACKEND_PUBLIC_URL (HTTPS) se usa como callback_url en Mercado Pago Orders API (HU-15/HU-16)
  BACKEND_PUBLIC_URL: z.string().url().optional(),
  // Duración ISO 8601 de vigencia del link Checkout Pro (default PT10M = 10 min para reserva atómica corta)
  MP_ORDER_EXPIRATION: z
    .string()
    .regex(
      /^(PT([5-9]|[1-5][0-9])M|PT([1-9]|1[0-9]|2[0-4])H|P1D)$/,
      'MP_ORDER_EXPIRATION debe ser una duración ISO 8601 válida entre PT5M y P1D (ej. PT10M)',
    )
    .default('PT10M'),
  MP_ACCESS_TOKEN: z.string().optional(),
  MP_WEBHOOK_SECRET: z.string().optional(),
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET_NAME: z.string().optional(),
  R2_PUBLIC_URL: z.string().optional(),
  R2_BACKUP_BUCKET_NAME: optionalNonEmptyString,
  BACKUP_ENCRYPTION_KEY: optionalNonEmptyString,

  // Correo transaccional (RF-21): `console` en local o `ses` para Amazon SES v2
  EMAIL_PROVIDER: z.enum(['console', 'ses']).default('console'),
  AWS_SES_REGION: optionalNonEmptyString,
  AWS_SES_ACCESS_KEY_ID: optionalNonEmptyString,
  AWS_SES_SECRET_ACCESS_KEY: optionalNonEmptyString,
  AWS_SES_FROM_EMAIL: optionalEmail,
  AWS_SES_FROM_NAME: optionalNonEmptyString,
  AWS_SES_REPLY_TO_EMAIL: optionalEmail,
  AWS_SES_CONFIGURATION_SET: optionalNonEmptyString,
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
