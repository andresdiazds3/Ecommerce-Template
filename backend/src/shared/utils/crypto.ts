import crypto from 'node:crypto';
import { env } from '../../config/env.js';

/**
 * Genera un digest HMAC-SHA256 con clave de servidor para almacenar tokens
 * temporales (OTP y enlaces de recuperación) sin texto plano en PostgreSQL.
 */
export function hashToken(rawValue: string): string {
  return crypto
    .createHmac('sha256', env.JWT_SECRET)
    .update(rawValue)
    .digest('hex');
}

/** Genera un código numérico criptográficamente seguro de N dígitos (por defecto 6). */
export function generateNumericOtp(digits = 6): string {
  const min = 10 ** (digits - 1);
  const max = 10 ** digits;
  return crypto.randomInt(min, max).toString();
}

/** Genera un token aleatorio criptográfico en hexadecimal (para enlaces de reset). */
export function generateSecureToken(byteLength = 32): string {
  return crypto.randomBytes(byteLength).toString('hex');
}
