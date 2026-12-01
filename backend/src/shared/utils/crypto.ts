import crypto from 'node:crypto';

/** Genera un hash SHA-256 determinístico para almacenar tokens y OTP sin texto plano en DB. */
export function hashToken(rawValue: string): string {
  return crypto.createHash('sha256').update(rawValue).digest('hex');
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
