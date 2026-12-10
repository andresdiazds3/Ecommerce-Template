import { describe, expect, it } from 'vitest';
import { pickVariantImageUrl } from './variantImage.js';

describe('pickVariantImageUrl', () => {
  const images = [
    { url: 'https://r2.dev/general.webp', color: null, isPrimary: true },
    { url: 'https://r2.dev/500gr.webp', color: '500 gr', isPrimary: false },
    {
      url: 'https://r2.dev/1000gr-molido.webp',
      color: '1000 gr / Molido',
      isPrimary: false,
    },
  ];

  it('prioriza coincidencia exacta por etiqueta de variante sobre atributo individual', () => {
    expect(
      pickVariantImageUrl(images, {
        label: '1000 gr / Molido',
        attributes: { Gramaje: '1000 gr', Molienda: 'Molido' },
      }),
    ).toBe('https://r2.dev/1000gr-molido.webp');
  });

  it('resuelve imagen asociada a cualquier atributo dinámico (ej. Gramaje)', () => {
    expect(
      pickVariantImageUrl(images, {
        label: '500 gr / Grano',
        attributes: { Gramaje: '500 gr', Molienda: 'Grano' },
        color: null,
      }),
    ).toBe('https://r2.dev/500gr.webp');
  });

  it('hace fallback a la imagen principal cuando no hay coincidencia o lista vacía', () => {
    expect(
      pickVariantImageUrl(images, {
        label: '250 gr',
        attributes: { Gramaje: '250 gr' },
      }),
    ).toBe('https://r2.dev/general.webp');
    expect(pickVariantImageUrl([], { label: '250 gr' })).toBeNull();
  });
});
