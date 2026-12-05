import sharp from 'sharp';
import { AppError } from '../errors/AppError.js';

// Configuración conservadora de recursos para contenedores pequeños (Fase 1 VPS/Railway):
// evita retener caché interna de libvips y limita hilos para no saturar CPU/RAM.
sharp.cache(false);
sharp.concurrency(1);

const MAX_DIMENSION_PX = 2048;
const MAX_INPUT_PIXELS = 25_000_000; // 25 MP: protege contra decompression bombs
const WEBP_QUALITY = 92;
const WEBP_ALPHA_QUALITY = 95;
const WEBP_EFFORT = 4; // Mayor eficiencia de compresión preservando nitidez en telas y detalles

export interface OptimizedImageResult {
  buffer: Buffer;
  mimeType: 'image/webp';
  extension: 'webp';
}

export type ImageOptimizerFn = (
  input: Buffer,
) => Promise<OptimizedImageResult>;

/**
 * Optimiza imágenes de producto en memoria antes de subirlas a Cloudflare R2:
 * - Auto-rota según EXIF y elimina metadatos (GPS/cámara).
 * - Redimensiona a máximo 2048x2048 px sin agrandar imágenes pequeñas (nitidez en pantallas Retina).
 * - Convierte a WebP de alta fidelidad (quality 92, smartSubsample) reduciendo peso sin degradar detalle.
 */
export async function optimizeProductImage(
  input: Buffer,
): Promise<OptimizedImageResult> {
  try {
    const buffer = await sharp(input, {
      limitInputPixels: MAX_INPUT_PIXELS,
      failOn: 'error',
    })
      .rotate()
      .resize({
        width: MAX_DIMENSION_PX,
        height: MAX_DIMENSION_PX,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({
        quality: WEBP_QUALITY,
        alphaQuality: WEBP_ALPHA_QUALITY,
        smartSubsample: true,
        effort: WEBP_EFFORT,
      })
      .toBuffer();

    return {
      buffer,
      mimeType: 'image/webp',
      extension: 'webp',
    };
  } catch {
    throw AppError.badRequest(
      'No se pudo procesar la imagen. Verifica que el archivo no esté dañado ni supere 25 megapíxeles.',
    );
  }
}
