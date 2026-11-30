import { createApp } from './app.js';
import { env } from './config/env.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(
    `[API] Horizon Commerce Core escuchando en http://localhost:${env.PORT} (${env.NODE_ENV})`,
  );
});

/** Cierre limpio ante señales del sistema operativo o contenedor Docker. */
function shutdown(signal: string): void {
  console.log(`[API] Señal ${signal} recibida. Cerrando servidor...`);
  server.close(() => {
    console.log('[API] Servidor cerrado correctamente.');
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
