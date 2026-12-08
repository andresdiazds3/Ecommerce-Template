import type {
  OrderStatus,
  PaymentMethod,
} from '../../generated/prisma/client.js';

export interface AdminWhatsAppMessageInput {
  whatsappPhone: string;
  customerName: string;
  orderNumber: string;
  totalCop: number;
  storeName: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  customTemplate?: string | null;
}

/**
 * Interpola de forma segura las variables `{cliente}`, `{pedido}` y `{total}` en
 * plantillas configurables de WhatsApp o correo (reemplazo literal sin expresiones dinámicas).
 */
export function renderOrderMessageTemplate(
  template: string,
  vars: { customerName: string; orderNumber: string; totalCop: number },
): string {
  const formattedTotal = `$${Math.round(vars.totalCop).toLocaleString('es-CO')} COP`;
  const firstName =
    vars.customerName.trim().split(/\s+/)[0] || vars.customerName.trim();

  return template
    .trim()
    .replaceAll('{cliente}', firstName)
    .replaceAll('{pedido}', vars.orderNumber)
    .replaceAll('{total}', formattedTotal);
}

/**
 * Construye el enlace oficial `https://wa.me/{tel}?text={mensaje}` para contactar
 * al comprador en 1 clic (< 5 s) desde el panel administrativo (HU-21 / RF-15).
 *
 * - Si el comercio definió una plantilla en `/admin/configuracion`, interpola de forma segura
 *   `{cliente}`, `{pedido}` y `{total}` (reemplazo literal sin expresiones dinámicas).
 * - Si no hay plantilla personalizada, redacta un mensaje contextual según el estado y método de pago.
 */
export function buildAdminWhatsAppUrl(input: AdminWhatsAppMessageInput): string {
  const digits = input.whatsappPhone.replace(/\D/g, '');
  const formattedTotal = `$${Math.round(input.totalCop).toLocaleString('es-CO')} COP`;
  const firstName = input.customerName.trim().split(/\s+/)[0] || input.customerName.trim();

  let message: string;
  const trimmedTemplate = input.customTemplate?.trim();

  if (trimmedTemplate) {
    message = renderOrderMessageTemplate(trimmedTemplate, {
      customerName: input.customerName,
      orderNumber: input.orderNumber,
      totalCop: input.totalCop,
    });
  } else if (input.status === 'PENDING_TRANSFER') {
    message = `Hola ${firstName}, te escribimos de ${input.storeName} sobre tu pedido ${input.orderNumber} por ${formattedTotal}. Tus unidades ya están reservadas; te compartimos nuestros datos para realizar la transferencia y confirmar tu envío:`;
  } else if (input.status === 'PAID_OUT_OF_STOCK') {
    message = `Hola ${firstName}, te escribimos de ${input.storeName} respecto a tu pedido ${input.orderNumber} (${formattedTotal}). Queremos coordinar contigo una solución inmediata sobre la disponibilidad de uno de los artículos.`;
  } else if (input.paymentMethod === 'CASH_ON_DELIVERY') {
    message = `Hola ${firstName}, te escribimos de ${input.storeName} para confirmar tu pedido contraentrega ${input.orderNumber} por ${formattedTotal} y coordinar el despacho.`;
  } else {
    message = `Hola ${firstName}, te escribimos de ${input.storeName} con novedades sobre tu pedido ${input.orderNumber} (${formattedTotal}).`;
  }

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
