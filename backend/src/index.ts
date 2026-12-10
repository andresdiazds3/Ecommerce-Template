import { createApp } from './app.js';
import { env } from './config/env.js';
import { disconnectPrisma } from './shared/db/prisma.js';
import { sanitizeForLog } from './shared/utils/logSanitizer.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.info('[API] Horizon Commerce Core listo y escuchando peticiones.');
});

/** Cierre limpio ante señales del sistema operativo o contenedor Docker. */
function shutdown(signal: string): void {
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
