import type { Request, Response } from 'express';
import { env } from '../../config/env.js';

/** Devuelve el estado operativo del servicio para monitoreo externo (UptimeRobot / Better Stack). */
export function getHealth(_req: Request, res: Response): void {
  res.status(200).json({
    status: 'ok',
    service: 'horizon-commerce-api',
    environment: env.NODE_ENV,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
}
