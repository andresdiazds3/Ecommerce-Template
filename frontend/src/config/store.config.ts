/**
 * Configuración centralizada de identidad y parámetros del comercio.
 * Facilita clonar y personalizar la tienda plantilla para nuevos clientes.
 */
export const storeConfig = {
  apiUrl: import.meta.env.VITE_API_URL || 'http://localhost:4000',
  storeName: import.meta.env.VITE_STORE_NAME || 'Horizon Store',
  whatsappNumber: import.meta.env.VITE_STORE_WHATSAPP || '573000000000',
  currency: 'COP',
  locale: 'es-CO',
} as const;
