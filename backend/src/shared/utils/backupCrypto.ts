import crypto from 'node:crypto';

const MAGIC_HEADER = Buffer.from('HZBK01', 'ascii'); // 6 bytes
const SALT_LENGTH = 16;
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const HEADER_LENGTH = MAGIC_HEADER.length + SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH;
const KEY_LENGTH = 32;

const BACKUP_FILENAME_REGEX =
  /horizon-(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})-(\d{2})Z\.dump\.enc$/;

function deriveKey(passphrase: string, salt: Buffer): Buffer {
  return crypto.scryptSync(passphrase, salt, KEY_LENGTH);
}

/**
 * Cifra un respaldo binario de PostgreSQL con AES-256-GCM y clave derivada por `scrypt`.
 * Formato: [MAGIC 6B][SALT 16B][IV 12B][AUTH_TAG 16B][CIPHERTEXT].
 */
export function encryptBackupBuffer(plain: Buffer, passphrase: string): Buffer {
  if (passphrase.trim().length < 16) {
    throw new Error(
      'BACKUP_ENCRYPTION_KEY debe tener al menos 16 caracteres para cifrar respaldos.',
    );
  }

  const salt = crypto.randomBytes(SALT_LENGTH);
  const iv = crypto.randomBytes(IV_LENGTH);
  const key = deriveKey(passphrase, salt);

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return Buffer.concat([MAGIC_HEADER, salt, iv, authTag, encrypted]);
}

/**
 * Descifra y verifica la autenticidad (GCM auth tag) de un respaldo generado con `encryptBackupBuffer`.
 */
export function decryptBackupBuffer(payload: Buffer, passphrase: string): Buffer {
  if (payload.length < HEADER_LENGTH) {
    throw new Error('Archivo de respaldo corrupto o incompleto.');
  }

  const magic = payload.subarray(0, MAGIC_HEADER.length);
  if (!magic.equals(MAGIC_HEADER)) {
    throw new Error('Formato de respaldo no reconocido (cabecera inválida).');
  }

  let offset = MAGIC_HEADER.length;
  const salt = payload.subarray(offset, offset + SALT_LENGTH);
  offset += SALT_LENGTH;
  const iv = payload.subarray(offset, offset + IV_LENGTH);
  offset += IV_LENGTH;
  const authTag = payload.subarray(offset, offset + AUTH_TAG_LENGTH);
  offset += AUTH_TAG_LENGTH;
  const ciphertext = payload.subarray(offset);

  const key = deriveKey(passphrase, salt);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

/** Construye la clave S3/R2 estandarizada para un respaldo en UTC. */
export function buildBackupObjectKey(date: Date = new Date()): string {
  const iso = date.toISOString().replace(/:/g, '-').replace(/\.\d{3}Z$/, 'Z');
  return `backups/db/horizon-${iso}.dump.enc`;
}

/** Extrae la fecha UTC desde una clave de respaldo R2 si cumple el formato estándar. */
export function parseBackupDateFromKey(key: string): Date | null {
  const match = BACKUP_FILENAME_REGEX.exec(key);
  if (!match) return null;

  const [, year, month, day, hour, minute, second] = match;
  const parsed = new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getIsoWeekKey(date: Date): string {
  const utc = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((utc.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7,
  );
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function getMonthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

/**
 * Aplica la política de retención `7d/4s/3m` (HU-24):
 * - Todos los respaldos de los últimos 7 días.
 * - 1 respaldo por semana (el más reciente) de las últimas 4 semanas.
 * - 1 respaldo por mes (el más reciente) de los últimos 3 meses.
 * Devuelve las claves que deben eliminarse de R2.
 */
export function selectExpiredBackupKeys(
  keys: string[],
  now: Date = new Date(),
): string[] {
  const parsed = keys
    .map((key) => ({ key, date: parseBackupDateFromKey(key) }))
    .filter((item): item is { key: string; date: Date } => item.date !== null)
    .sort((a, b) => b.date.getTime() - a.date.getTime());

  const sevenDaysAgo = now.getTime() - 7 * 86_400_000;
  const fourWeeksAgo = now.getTime() - 28 * 86_400_000;
  const threeMonthsAgo = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 3, now.getUTCDate()),
  ).getTime();

  const keptKeys = new Set<string>();
  const keptWeeks = new Set<string>();
  const keptMonths = new Set<string>();

  for (const item of parsed) {
    const ts = item.date.getTime();

    if (ts >= sevenDaysAgo) {
      keptKeys.add(item.key);
      continue;
    }

    if (ts >= fourWeeksAgo) {
      const weekKey = getIsoWeekKey(item.date);
      if (!keptWeeks.has(weekKey)) {
        keptWeeks.add(weekKey);
        keptKeys.add(item.key);
      }
      continue;
    }

    if (ts >= threeMonthsAgo) {
      const monthKey = getMonthKey(item.date);
      if (!keptMonths.has(monthKey)) {
        keptMonths.add(monthKey);
        keptKeys.add(item.key);
      }
    }
  }

  return parsed
    .filter((item) => !keptKeys.has(item.key))
    .map((item) => item.key);
}
