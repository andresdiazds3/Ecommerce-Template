import { createApp } from './app.js';
import { env } from './config/env.js';
import { disconnectPrisma } from './shared/db/prisma.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(
    `[API] Horizon Commerce Core escuchando en http://localhost:${env.PORT} (${env.NODE_ENV})`,
  );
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
      console.error('[API] Error al cerrar conexiones:', error);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
