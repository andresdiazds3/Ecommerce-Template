import { createApp } from './app.js';
import { env } from './config/env.js';
import { ordersService } from './modules/orders/orders.container.js';
import { disconnectPrisma } from './shared/db/prisma.js';
import { sanitizeForLog } from './shared/utils/logSanitizer.js';

const RESERVATION_SWEEP_INTERVAL_MS = 2 * 60 * 1000; // Cada 2 minutos

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.info('[API] Horizon Commerce Core listo y escuchando peticiones.');
});

/**
 * Limpiador ligero en segundo plano de reservas temporales vencidas de Mercado Pago (`PT10M`).
 * Devuelve al catálogo las unidades cuyo link expiró sin pago para que otros compradores las vean.
 */
const reservationSweepTimer = setInterval(() => {
  void ordersService
    .releaseExpiredMercadoPagoReservations()
    .catch((error: unknown) => {
      console.error(
        '[RESERVATION SWEEP ERROR]',
        sanitizeForLog(error),
      );
    });
}, RESERVATION_SWEEP_INTERVAL_MS);
reservationSweepTimer.unref();

/** Cierre limpio ante señales del sistema operativo o contenedor Docker. */
function shutdown(signal: string): void {
  clearInterval(reservationSweepTimer);
  console.log(`[API] Señal ${signal} recibida. Cerrando servidor...`);
  server.close(async () => {
    try {
      await disconnectPrisma();
      console.log('[API] Servidor y conexión PostgreSQL cerrados correctamente.');
      process.exit(0);
    } catch (error) {
      console.error('[API] Error al cerrar conexiones:', sanitizeForLog(error));
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
