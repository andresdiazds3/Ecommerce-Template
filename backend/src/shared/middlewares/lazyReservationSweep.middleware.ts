import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { sanitizeForLog } from '../utils/logSanitizer.js';

const DEFAULT_SWEEP_INTERVAL_MS = 2 * 60 * 1000; // Máximo 1 barrido cada 2 minutos bajo tráfico

/**
 * Middleware de limpieza perezosa (lazy + throttled) de reservas expiradas de Mercado Pago.
 * Reemplaza el `setInterval` global para que el servidor genere 0 consultas en reposo
 * y pueda entrar en modo Serverless/Sleeping en Railway sin sacrificar la liberación de stock.
 */
export function createLazyReservationSweepMiddleware(
  sweepFn: () => Promise<unknown>,
  minIntervalMs: number = DEFAULT_SWEEP_INTERVAL_MS,
  nowFn: () => number = () => Date.now(),
): RequestHandler {
  let lastRunAt = 0;
  let inFlight: Promise<unknown> | null = null;

  return (_req: Request, _res: Response, next: NextFunction): void => {
    const now = nowFn();

    if (!inFlight && (lastRunAt === 0 || now - lastRunAt >= minIntervalMs)) {
      lastRunAt = now;
      inFlight = (async () => {
        try {
          await sweepFn();
        } catch (error: unknown) {
          console.error(
            '[RESERVATION SWEEP ERROR]',
            sanitizeForLog(error),
          );
        } finally {
          inFlight = null;
        }
      })();
    }

    next();
  };
}
