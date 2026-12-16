/**
 * Configuración centralizada de identidad y canales de contacto de Horizon.
 * Edita aquí el número de WhatsApp, correo o enlaces para actualizar toda la landing.
 */
export const horizonConfig = {
  brandName: 'HORIZON',
  tagline: 'Software a la medida, Commerce & ERP',
  location: 'Colombia',
  whatsappNumber: '573123177113',
  contactEmail: 'horizonvalley.info@gmail.com',
} as const;

export function buildWhatsAppUrl(message: string): string {
  const digits = horizonConfig.whatsappNumber.replace(/[^\d]/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
