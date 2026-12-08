import { describe, expect, it } from 'vitest';
import {
  buildBackupObjectKey,
  decryptBackupBuffer,
  encryptBackupBuffer,
  parseBackupDateFromKey,
  selectExpiredBackupKeys,
} from './backupCrypto.js';

describe('backupCrypto', () => {
  const passphrase = 'super-secret-backup-key-32-chars!!';

  it('cifra y descifra correctamente un respaldo binario', () => {
    const original = Buffer.from('PGDMP-test-content-horizon-commerce');
    const encrypted = encryptBackupBuffer(original, passphrase);

    expect(encrypted.equals(original)).toBe(false);
    expect(encrypted.subarray(0, 6).toString('ascii')).toBe('HZBK01');

    const decrypted = decryptBackupBuffer(encrypted, passphrase);
    expect(decrypted.equals(original)).toBe(true);
  });

  it('falla al descifrar si la clave es incorrecta o el payload fue alterado', () => {
    const original = Buffer.from('sensitive-db-dump');
    const encrypted = encryptBackupBuffer(original, passphrase);

    expect(() =>
      decryptBackupBuffer(encrypted, 'wrong-passphrase-123456'),
    ).toThrow();

    const tampered = Buffer.from(encrypted);
    const lastIndex = tampered.length - 1;
    tampered[lastIndex] = (tampered[lastIndex] ?? 0) ^ 0xff;
    expect(() => decryptBackupBuffer(tampered, passphrase)).toThrow();
  });

  it('rechaza claves de cifrado demasiado cortas', () => {
    expect(() => encryptBackupBuffer(Buffer.from('data'), 'short')).toThrow(
      /al menos 16 caracteres/,
    );
  });

  it('genera y parsea claves R2 UTC correctamente', () => {
    const date = new Date('2026-12-08T03:15:30.000Z');
    const key = buildBackupObjectKey(date);

    expect(key).toBe('backups/db/horizon-2026-12-08T03-15-30Z.dump.enc');
    expect(parseBackupDateFromKey(key)?.toISOString()).toBe(
      '2026-12-08T03:15:30.000Z',
    );
  });

  it('aplica retención 7d/4s/3m conservando diarios recientes, 1 por semana y 1 por mes', () => {
    const now = new Date('2026-12-08T12:00:00Z');
    const keys = [
      // Últimos 7 días (se conservan todos)
      buildBackupObjectKey(new Date('2026-12-08T02:00:00Z')),
      buildBackupObjectKey(new Date('2026-12-05T02:00:00Z')),
      // Entre 8 y 28 días: misma semana ISO -> conserva el más reciente y borra el otro
      buildBackupObjectKey(new Date('2026-11-26T02:00:00Z')),
      buildBackupObjectKey(new Date('2026-11-24T02:00:00Z')),
      // Entre 29 días y 3 meses: mismo mes -> conserva el más reciente y borra el otro
      buildBackupObjectKey(new Date('2026-10-20T02:00:00Z')),
      buildBackupObjectKey(new Date('2026-10-05T02:00:00Z')),
      // Más de 3 meses -> se elimina
      buildBackupObjectKey(new Date('2026-08-15T02:00:00Z')),
    ];

    const expired = selectExpiredBackupKeys(keys, now);

    expect(expired).toEqual([
      'backups/db/horizon-2026-11-24T02-00-00Z.dump.enc',
      'backups/db/horizon-2026-10-05T02-00-00Z.dump.enc',
      'backups/db/horizon-2026-08-15T02-00-00Z.dump.enc',
    ]);
  });
});
