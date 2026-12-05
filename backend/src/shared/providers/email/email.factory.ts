import { env } from '../../../config/env.js';
import { ConsoleEmailProvider } from './console.email.js';
import type { IEmailProvider } from './email.interface.js';
import { SesEmailProvider } from './ses.email.js';

/**
 * Fábrica centralizada del proveedor de correo (RF-21).
 * Selecciona `SesEmailProvider` cuando `EMAIL_PROVIDER=ses` y `ConsoleEmailProvider` por defecto.
 */
export function createEmailProvider(
  providerMode: 'console' | 'ses' = env.EMAIL_PROVIDER,
): IEmailProvider {
  if (providerMode === 'ses') {
    return new SesEmailProvider();
  }
  return new ConsoleEmailProvider();
}

/** Instancia singleton compartida por Auth, Webhooks y gestión de pedidos. */
export const emailProvider: IEmailProvider = createEmailProvider();
