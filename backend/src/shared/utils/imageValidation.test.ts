import { describe, expect, it } from 'vitest';
import { detectImageFormat } from './imageValidation.js';

describe('detectImageFormat (HU-09)', () => {
  it('detecta correctamente cabeceras válidas JPEG, PNG, WebP y AVIF', () => {
    const jpeg = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]);
    const png = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const webp = Buffer.from('RIFF\x24\x00\x00\x00WEBP', 'binary');
    const avif = Buffer.from('\x00\x00\x00\x1cftypavif', 'binary');

    expect(detectImageFormat(jpeg)).toEqual({
      mimeType: 'image/jpeg',
      extension: 'jpg',
    });
    expect(detectImageFormat(png)).toEqual({
      mimeType: 'image/png',
      extension: 'png',
    });
    expect(detectImageFormat(webp)).toEqual({
      mimeType: 'image/webp',
      extension: 'webp',
    });
    expect(detectImageFormat(avif)).toEqual({
      mimeType: 'image/avif',
      extension: 'avif',
    });
  });

  it('rechaza buffers vacíos, SVG/HTML camuflados o binarios desconocidos', () => {
    expect(detectImageFormat(Buffer.alloc(0))).toBeNull();
    expect(detectImageFormat(Buffer.from('short'))).toBeNull();
    expect(
      detectImageFormat(Buffer.from('<svg onload=alert(1)></svg>')),
    ).toBeNull();
    expect(
      detectImageFormat(Buffer.from('MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00')),
    ).toBeNull();
  });
});
