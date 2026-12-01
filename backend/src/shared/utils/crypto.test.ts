import { describe, expect, it } from 'vitest';
import {
  generateNumericOtp,
  generateSecureToken,
  hashToken,
} from './crypto.js';

describe('crypto utils', () => {
  it('hashToken genera un hash scrypt determinístico de 64 caracteres distinto del texto plano', () => {
    const raw = 'mi-token-secreto';
    const h1 = hashToken(raw);
    const h2 = hashToken(raw);

    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
    expect(h1).not.toBe(raw);
    expect(h1).not.toBe(hashToken('otro-token'));
  });

  it('generateNumericOtp genera un código numérico exacto de 6 dígitos', () => {
    for (let i = 0; i < 20; i += 1) {
      const otp = generateNumericOtp(6);
      expect(otp).toMatch(/^\d{6}$/);
    }
  });

  it('generateSecureToken genera tokens hex aleatorios de 64 caracteres para 32 bytes', () => {
    const t1 = generateSecureToken(32);
    const t2 = generateSecureToken(32);

    expect(t1).toMatch(/^[a-f0-9]{64}$/);
    expect(t2).toMatch(/^[a-f0-9]{64}$/);
    expect(t1).not.toBe(t2);
  });
});
