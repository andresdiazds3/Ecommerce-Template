/**
 * Configuración centralizada de identidad y parámetros comerciales de la tienda.
 * Facilita clonar y personalizar la tienda plantilla para nuevos clientes.
 */
export const storeConfig = {
  apiUrl: import.meta.env.VITE_API_URL || 'http://localhost:4000',
  storeName: import.meta.env.VITE_STORE_NAME || 'HORIZON',
  whatsappNumber: import.meta.env.VITE_STORE_WHATSAPP || '573000000000',
  originCity: import.meta.env.VITE_STORE_CITY || 'Colombia',
  currency: 'COP',
  locale: 'es-CO',
  // Estimación visual en carrito (el costo definitivo siempre se recalcula en el backend en checkout)
  shippingFlatRateCop: Number(import.meta.env.VITE_SHIPPING_FLAT_RATE) || 15000,
  freeShippingThresholdCop:
    Number(import.meta.env.VITE_FREE_SHIPPING_THRESHOLD) || 200000,
} as const;
