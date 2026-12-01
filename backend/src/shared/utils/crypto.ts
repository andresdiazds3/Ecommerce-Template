import crypto from 'node:crypto';
import { env } from '../../config/env.js';

/**
 * Deriva un hash criptográfico determinístico con `scrypt` (KDF resistente a fuerza bruta)
 * para almacenar tokens temporales (OTP y enlaces de recuperación) sin texto plano en PostgreSQL.
 */
export function hashToken(rawValue: string): string {
  return crypto.scryptSync(rawValue, env.JWT_SECRET, 32).toString('hex');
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
