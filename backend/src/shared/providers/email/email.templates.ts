import { renderOrderMessageTemplate } from '../../utils/whatsapp.js';
import type {
  AdminNewOrderEmailData,
  OrderEmailData,
  OrderEmailItem,
  OrderEmailPaymentMethod,
} from './email.interface.js';

export interface RenderedEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

/** Escapa caracteres HTML para prevenir inyección HTML/XSS en correos transaccionales. */
export function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatCop(amount: number): string {
  return `$${Math.round(amount).toLocaleString('es-CO')} COP`;
}

function formatPaymentMethodLabel(method: OrderEmailPaymentMethod): string {
  if (method === 'MERCADO_PAGO') return 'Mercado Pago';
  if (method === 'BANK_TRANSFER') return 'Transferencia Bancaria + WhatsApp';
  return 'Pago Contraentrega';
}

function buildOrderItemsRowsHtml(items: OrderEmailItem[]): string {
  return items
    .map(
      (item) => `
        <tr>
          <td style="padding:10px 0;border-bottom:1px solid #f4f4f5;font-size:13px;color:#18181b;">
            <strong>${escapeHtml(item.productName)}</strong>
            <div style="font-size:12px;color:#71717a;">${escapeHtml(item.variantLabel)} · Cant. ${item.quantity}</div>
          </td>
          <td align="right" style="padding:10px 0;border-bottom:1px solid #f4f4f5;font-size:13px;font-weight:600;color:#18181b;white-space:nowrap;">
            ${formatCop(item.lineTotal)}
          </td>
        </tr>`,
    )
    .join('');
}

function buildOrderItemsText(items: OrderEmailItem[]): string {
  return items
    .map(
      (item) =>
        `- ${item.productName} (${item.variantLabel}) x${item.quantity}: ${formatCop(item.lineTotal)}`,
    )
    .join('\n');
}

function wrapEmailLayout(storeName: string, bodyHtml: string): string {
  const safeStore = escapeHtml(storeName);
  return `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  </head>
  <body style="margin:0;padding:0;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18181b;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e4e4e7;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="background-color:#09090b;padding:20px 28px;">
                <p style="margin:0;font-size:16px;font-weight:700;letter-spacing:0.06em;color:#ffffff;text-transform:uppercase;">${safeStore}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:18px 28px;border-top:1px solid #f4f4f5;background-color:#fafafa;">
                <p style="margin:0;font-size:12px;line-height:1.5;color:#71717a;">
                  Este es un correo automático enviado por ${safeStore}. Si no solicitaste esta acción, puedes ignorar este mensaje.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

/** Plantilla de verificación de correo con código OTP de 15 minutos (HU-03). */
export function buildVerificationOtpEmail(params: {
  storeName: string;
  fullName: string;
  otp: string;
}): RenderedEmailTemplate {
  const safeName = escapeHtml(params.fullName);
  const safeOtp = escapeHtml(params.otp);

  const subject = `Tu código de verificación — ${params.storeName}`;
  const html = wrapEmailLayout(
    params.storeName,
    `
      <h1 style="margin:0 0 12px;font-size:20px;font-weight:600;color:#09090b;">Verifica tu correo electrónico</h1>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#3f3f46;">
        Hola ${safeName}, usa el siguiente código para confirmar tu cuenta y acceder a <strong>Mis Pedidos</strong>:
      </p>
      <div style="margin:24px 0;padding:18px;border-radius:10px;background-color:#f4f4f5;text-align:center;">
        <span style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:28px;font-weight:700;letter-spacing:0.28em;color:#09090b;">${safeOtp}</span>
      </div>
      <p style="margin:0;font-size:13px;line-height:1.5;color:#71717a;">
        Este código vence en <strong>15 minutos</strong> y es de un solo uso.
      </p>
    `,
  );

  const text = [
    `Hola ${params.fullName},`,
    '',
    `Tu código de verificación para ${params.storeName} es: ${params.otp}`,
    '',
    'Este código vence en 15 minutos y es de un solo uso.',
  ].join('\n');

  return { subject, html, text };
}

/** Plantilla de recuperación de contraseña con enlace seguro de 30 minutos (HU-04). */
export function buildPasswordResetEmail(params: {
  storeName: string;
  fullName: string;
  resetUrl: string;
}): RenderedEmailTemplate {
  const safeName = escapeHtml(params.fullName);
  const safeUrl = escapeHtml(params.resetUrl);

  const subject = `Restablecer contraseña — ${params.storeName}`;
  const html = wrapEmailLayout(
    params.storeName,
    `
      <h1 style="margin:0 0 12px;font-size:20px;font-weight:600;color:#09090b;">Restablece tu contraseña</h1>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#3f3f46;">
        Hola ${safeName}, recibimos una solicitud para cambiar la contraseña de tu cuenta en ${escapeHtml(params.storeName)}.
      </p>
      <p style="margin:24px 0;text-align:center;">
        <a href="${safeUrl}" style="display:inline-block;padding:12px 24px;border-radius:8px;background-color:#09090b;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">
          Crear nueva contraseña
        </a>
      </p>
      <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#71717a;">
        Si el botón no funciona, copia y pega este enlace en tu navegador:
      </p>
      <p style="margin:0 0 16px;font-size:12px;word-break:break-all;color:#52525b;">${safeUrl}</p>
      <p style="margin:0;font-size:13px;line-height:1.5;color:#71717a;">
        Este enlace vence en <strong>30 minutos</strong> y solo puede utilizarse una vez.
      </p>
    `,
  );

  const text = [
    `Hola ${params.fullName},`,
    '',
    `Recibimos una solicitud para restablecer tu contraseña en ${params.storeName}.`,
    `Abre el siguiente enlace (válido por 30 minutos):`,
    params.resetUrl,
    '',
    'Si no realizaste esta solicitud, ignora este correo.',
  ].join('\n');

  return { subject, html, text };
}

/**
 * Plantilla de confirmación de compra enviada al comprador (RF-21).
 * Adapta título, texto e instrucciones personalizadas según el método de pago
 * (`MERCADO_PAGO`, `BANK_TRANSFER` o `CASH_ON_DELIVERY`).
 */
export function buildOrderConfirmationEmail(params: {
  storeName: string;
  data: OrderEmailData;
}): RenderedEmailTemplate {
  const { data } = params;
  const storeName = data.storeName?.trim() || params.storeName;
  const safeName = escapeHtml(data.customerName);
  const safeOrderNumber = escapeHtml(data.orderNumber);
  const paymentLabel = formatPaymentMethodLabel(data.paymentMethod);

  const renderedCustomMessage = data.customMessage?.trim()
    ? renderOrderMessageTemplate(data.customMessage, {
        customerName: data.customerName,
        orderNumber: data.orderNumber,
        totalCop: data.total,
      })
    : null;

  let heading = '¡Gracias por tu compra!';
  let introText = `Hola ${data.customerName}, confirmamos el pago de tu pedido ${data.orderNumber} (${paymentLabel}).`;
  let introHtml = `Hola ${safeName}, confirmamos el pago de tu pedido <strong>${safeOrderNumber}</strong> (${escapeHtml(paymentLabel)}).`;
  let totalLabel = 'Total pagado';
  let footerNote =
    'Pronto prepararemos tu envío. Puedes consultar el estado de tu compra en cualquier momento desde Mis Pedidos.';

  if (data.paymentMethod === 'BANK_TRANSFER') {
    heading = '¡Recibimos tu pedido!';
    introText = `Hola ${data.customerName}, registramos tu pedido ${data.orderNumber} por ${paymentLabel}.`;
    introHtml = `Hola ${safeName}, registramos tu pedido <strong>${safeOrderNumber}</strong> por <strong>${escapeHtml(paymentLabel)}</strong>.`;
    totalLabel = 'Total a transferir';
    footerNote =
      renderedCustomMessage ??
      'En breve nos comunicaremos a tu WhatsApp para compartirte los datos de transferencia y coordinar tu envío.';
  } else if (data.paymentMethod === 'CASH_ON_DELIVERY') {
    heading = '¡Pedido contraentrega recibido!';
    introText = `Hola ${data.customerName}, confirmamos tu pedido contraentrega ${data.orderNumber}.`;
    introHtml = `Hola ${safeName}, confirmamos tu pedido contraentrega <strong>${safeOrderNumber}</strong>.`;
    totalLabel = 'Total a pagar al recibir';
    footerNote =
      renderedCustomMessage ??
      `Pagarás ${formatCop(data.total)} al momento de recibir tu pedido en la dirección registrada.`;
  }

  const customBoxHtml =
    data.paymentMethod !== 'MERCADO_PAGO'
      ? `<div style="margin:18px 0 0;padding:14px 16px;border-radius:8px;background-color:#f4f4f5;border-left:3px solid #09090b;font-size:13px;line-height:1.6;color:#27272a;white-space:pre-line;">${escapeHtml(footerNote)}</div>`
      : `<p style="margin:16px 0 0;font-size:13px;line-height:1.5;color:#71717a;">${escapeHtml(footerNote)}</p>`;

  const subject =
    data.paymentMethod === 'MERCADO_PAGO'
      ? `Confirmación de pedido ${data.orderNumber} — ${storeName}`
      : `Pedido recibido ${data.orderNumber} — ${storeName}`;

  const html = wrapEmailLayout(
    storeName,
    `
      <h1 style="margin:0 0 8px;font-size:20px;font-weight:600;color:#09090b;">${escapeHtml(heading)}</h1>
      <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#3f3f46;">
        ${introHtml}
      </p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;">
        ${buildOrderItemsRowsHtml(data.items)}
        <tr>
          <td style="padding:14px 0 0;font-size:15px;font-weight:700;color:#09090b;">${escapeHtml(totalLabel)}</td>
          <td align="right" style="padding:14px 0 0;font-size:15px;font-weight:700;color:#09090b;white-space:nowrap;">
            ${formatCop(data.total)}
          </td>
        </tr>
      </table>
      ${customBoxHtml}
    `,
  );

  const text = [
    introText,
    '',
    'Resumen:',
    buildOrderItemsText(data.items),
    '',
    `${totalLabel}: ${formatCop(data.total)}`,
    '',
    footerNote,
  ].join('\n');

  return { subject, html, text };
}

/** Plantilla de alerta interna enviada al correo principal del dueño cuando ingresa un nuevo pedido. */
export function buildAdminNewOrderEmail(params: {
  storeName: string;
  data: AdminNewOrderEmailData;
}): RenderedEmailTemplate {
  const { data } = params;
  const storeName = data.storeName?.trim() || params.storeName;
  const paymentLabel = formatPaymentMethodLabel(data.paymentMethod);
  const isOutOfStockAlert = data.status === 'PAID_OUT_OF_STOCK';

  const subject = isOutOfStockAlert
    ? `[ALERTA SIN STOCK] Pedido ${data.orderNumber} — ${formatCop(data.total)}`
    : `[Nuevo pedido] ${data.orderNumber} (${paymentLabel}) — ${formatCop(data.total)}`;

  const alertBannerHtml = isOutOfStockAlert
    ? `<div style="margin:0 0 16px;padding:12px 14px;border-radius:8px;background-color:#fef2f2;border:1px solid #fecaca;font-size:13px;color:#991b1b;">
         <strong>Atención:</strong> Este pago de Mercado Pago se acreditó sin inventario disponible. Revisa el pedido en el panel para coordinar reposición o reembolso.
       </div>`
    : '';

  const html = wrapEmailLayout(
    storeName,
    `
      ${alertBannerHtml}
      <h1 style="margin:0 0 8px;font-size:19px;font-weight:600;color:#09090b;">Nuevo pedido ${escapeHtml(data.orderNumber)}</h1>
      <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#52525b;">
        Método: <strong>${escapeHtml(paymentLabel)}</strong> · Estado: <strong>${escapeHtml(data.status)}</strong>
      </p>
      <div style="margin:0 0 16px;padding:12px 14px;border-radius:8px;background-color:#fafafa;border:1px solid #e4e4e7;font-size:13px;line-height:1.6;color:#27272a;">
        <div><strong>Cliente:</strong> ${escapeHtml(data.customerName)}</div>
        <div><strong>Correo:</strong> ${escapeHtml(data.customerEmail)}</div>
        <div><strong>WhatsApp:</strong> +${escapeHtml(data.whatsappPhone)}</div>
        <div><strong>Entrega:</strong> ${escapeHtml(data.shippingAddress)}, ${escapeHtml(data.shippingCity)}</div>
      </div>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:12px 0;">
        ${buildOrderItemsRowsHtml(data.items)}
        <tr>
          <td style="padding:14px 0 0;font-size:15px;font-weight:700;color:#09090b;">Total del pedido</td>
          <td align="right" style="padding:14px 0 0;font-size:15px;font-weight:700;color:#09090b;white-space:nowrap;">
            ${formatCop(data.total)}
          </td>
        </tr>
      </table>
    `,
  );

  const text = [
    `Nuevo pedido ${data.orderNumber} en ${storeName}`,
    `Método: ${paymentLabel} | Estado: ${data.status}`,
    `Cliente: ${data.customerName} (${data.customerEmail})`,
    `WhatsApp: +${data.whatsappPhone}`,
    `Entrega: ${data.shippingAddress}, ${data.shippingCity}`,
    '',
    'Artículos:',
    buildOrderItemsText(data.items),
    '',
    `Total: ${formatCop(data.total)}`,
  ].join('\n');

  return { subject, html, text };
}
