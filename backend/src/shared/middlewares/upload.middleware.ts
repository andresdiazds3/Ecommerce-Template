import type { NextFunction, Request, Response } from 'express';
import multer, { MulterError } from 'multer';
import { AppError } from '../errors/AppError.js';
import {
  isAllowedImageMimeType,
  MAX_IMAGE_SIZE_BYTES,
} from '../utils/imageValidation.js';

/**
 * Multer en memoria: garantiza la regla "sin almacenamiento local" (AGENTS.md),
 * enviando el buffer directamente hacia Cloudflare R2.
 */
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedImageMimeType(file.mimetype)) {
      cb(
        AppError.badRequest(
          'Formato no permitido. Solo se aceptan imágenes JPG, PNG, WebP o AVIF.',
        ),
      );
      return;
    }
    cb(null, true);
  },
}).single('image');

/**
 * Middleware Express para subir una sola imagen en el campo multipart `image`,
 * traduciendo errores de tamaño o formato a `AppError` (HTTP 400).
 */
export function uploadSingleImage(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  imageUpload(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }

    if (err instanceof MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(
          AppError.badRequest(
            'La imagen supera el tamaño máximo permitido de 5 MB.',
          ),
        );
        return;
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        next(
          AppError.badRequest(
            'Campo de archivo inválido. Envía la imagen en el campo "image".',
          ),
        );
        return;
      }
      next(AppError.badRequest(`Error al procesar la imagen: ${err.message}`));
      return;
    }

    next(err);
  });
}
