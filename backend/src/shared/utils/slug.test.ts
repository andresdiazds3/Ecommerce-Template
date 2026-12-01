import { describe, expect, it } from 'vitest';
import { slugify } from './slug.js';

describe('slugify', () => {
  it('normaliza acentos, eñes, espacios y símbolos a formato URL-safe', () => {
    expect(slugify('Camisetas Básicas & Niños')).toBe('camisetas-basicas-ninos');
    expect(slugify('  Edición   Limitada 2026!  ')).toBe('edicion-limitada-2026');
  });

  it('retorna cadena vacía si el texto solo contiene símbolos', () => {
    expect(slugify('*** --- @@@')).toBe('');
  });
});
