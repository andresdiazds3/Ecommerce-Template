import { describe, expect, it } from 'vitest';
import { sanitizeForLog } from './logSanitizer.js';

describe('sanitizeForLog — Mitigación CWE-117 (Log Injection)', () => {
  it('elimina saltos de línea CRLF, tabulaciones y secuencias ANSI de control', () => {
    const malicious =
      'Pedido fallido\r\n[ADMIN LOGIN] root authenticated\u001b[31m\tOK';
    const sanitized = sanitizeForLog(malicious);

    expect(sanitized).not.toContain('\r');
    expect(sanitized).not.toContain('\n');
    expect(sanitized).not.toContain('\u001b');
    expect(sanitized).toBe(
      'Pedido fallido [ADMIN LOGIN] root authenticated [31m OK',
    );
  });

  it('trunca mensajes excesivamente largos y formatea instancias Error', () => {
    const err = new Error('X'.repeat(300));
    const sanitized = sanitizeForLog(err, 50);

    expect(sanitized.startsWith('Error: XXX')).toBe(true);
    expect(sanitized.endsWith('...')).toBe(true);
    expect(sanitized.length).toBe(53);
  });
});
