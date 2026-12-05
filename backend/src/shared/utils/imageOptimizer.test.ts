import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { optimizeProductImage } from './imageOptimizer.js';
import { detectImageFormat } from './imageValidation.js';

describe('optimizeProductImage (HU-09)', () => {
  it('convierte a WebP y redimensiona imágenes mayores a 2048 px manteniendo proporción', async () => {
    const largePng = await sharp({
      create: {
        width: 3000,
        height: 1500,
        channels: 3,
        background: { r: 24, g: 24, b: 27 },
      },
    })
      .png()
      .toBuffer();

    const optimized = await optimizeProductImage(largePng);
    const metadata = await sharp(optimized.buffer).metadata();

    expect(optimized.mimeType).toBe('image/webp');
    expect(optimized.extension).toBe('webp');
    expect(detectImageFormat(optimized.buffer)).toEqual({
      mimeType: 'image/webp',
      extension: 'webp',
    });
    expect(metadata.width).toBe(2048);
    expect(metadata.height).toBe(1024);
  });

  it('no agranda imágenes pequeñas (withoutEnlargement)', async () => {
    const smallJpeg = await sharp({
      create: {
        width: 400,
        height: 300,
        channels: 3,
        background: { r: 250, g: 250, b: 250 },
      },
    })
      .jpeg()
      .toBuffer();

    const optimized = await optimizeProductImage(smallJpeg);
    const metadata = await sharp(optimized.buffer).metadata();

    expect(metadata.width).toBe(400);
    expect(metadata.height).toBe(300);
  });

  it('rechaza con 400 un archivo corrupto o no decodificable', async () => {
    await expect(
      optimizeProductImage(Buffer.from('not-a-valid-image-payload')),
    ).rejects.toMatchObject({
      statusCode: 400,
      code: 'BAD_REQUEST',
    });
  });
});
