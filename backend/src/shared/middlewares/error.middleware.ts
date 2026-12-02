import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../../config/env.js';
import { AppError } from '../errors/AppError.js';

/** Captura rutas inexistentes y delega al manejador centralizado. */
export function notFoundHandler(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  next(AppError.notFound(`Ruta no encontrada: ${req.method} ${req.originalUrl}`));
}

/**
 * Middleware centralizado de errores HTTP.
 * Estandariza respuestas de ZodError, AppError y errores no controlados.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Los datos enviados no son válidos',
        details: err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  // Error inesperado: sanitiza saltos de línea (CWE-117) y nunca filtra el stack en producción
  const safeLogMessage =
    err instanceof Error
      ? `${err.name}: ${err.message.replace(/[\r\n]/g, ' ')}`
      : 'Error desconocido';
  console.error('[UNHANDLED ERROR]', safeLogMessage);

  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message:
        env.NODE_ENV === 'production'
          ? 'Error interno del servidor'
          : err instanceof Error
            ? err.message
            : 'Error desconocido',
    },
  });
}
