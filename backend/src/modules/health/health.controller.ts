import type { Request, Response } from 'express';
import { env } from '../../config/env.js';
import { prisma } from '../../shared/db/prisma.js';
import { sanitizeForLog } from '../../shared/utils/logSanitizer.js';

export type DatabaseHealthChecker = () => Promise<void>;

const defaultDatabaseCheck: DatabaseHealthChecker = async () => {
  await prisma.$queryRaw`SELECT 1`;
};

/**
 * Construye el controlador de healthcheck verificando conectividad real a PostgreSQL
 * para monitoreo externo 24/7 (UptimeRobot / Better Stack / Railway).
 */
export function createHealthController(
  checkDatabase: DatabaseHealthChecker = defaultDatabaseCheck,
) {
  return async function getHealth(_req: Request, res: Response): Promise<void> {
    const basePayload = {
      service: 'horizon-commerce-api',
      environment: env.NODE_ENV,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    };

    try {
      await checkDatabase();
      res.status(200).json({
        status: 'ok',
        database: 'up',
        ...basePayload,
      });
    } catch (error: unknown) {
      console.error('[HEALTHCHECK ERROR] PostgreSQL no disponible:', sanitizeForLog(error));
      res.status(503).json({
        status: 'degraded',
        database: 'down',
        ...basePayload,
      });
    }
  };
}

export const getHealth = createHealthController();
