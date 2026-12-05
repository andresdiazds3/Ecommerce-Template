import type { OrderEmailData } from './email.interface.js';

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

/** Plantilla de confirmación de compra enviada únicamente al comprador (RF-21). */
export function buildOrderConfirmationEmail(params: {
  storeName: string;
  data: OrderEmailData;
}): RenderedEmailTemplate {
  const { data } = params;
  const safeName = escapeHtml(data.customerName);
  const safeOrderNumber = escapeHtml(data.orderNumber);
  const paymentLabel =
    data.paymentMethod === 'MERCADO_PAGO'
      ? 'Mercado Pago'
      : 'Transferencia Bancaria';

  const rowsHtml = data.items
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

  const subject = `Confirmación de pedido ${data.orderNumber} — ${params.storeName}`;
  const html = wrapEmailLayout(
    params.storeName,
    `
      <h1 style="margin:0 0 8px;font-size:20px;font-weight:600;color:#09090b;">¡Gracias por tu compra!</h1>
      <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#3f3f46;">
        Hola ${safeName}, confirmamos el pago de tu pedido <strong>${safeOrderNumber}</strong> (${escapeHtml(paymentLabel)}).
      </p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;">
        ${rowsHtml}
        <tr>
          <td style="padding:14px 0 0;font-size:15px;font-weight:700;color:#09090b;">Total pagado</td>
          <td align="right" style="padding:14px 0 0;font-size:15px;font-weight:700;color:#09090b;white-space:nowrap;">
            ${formatCop(data.total)}
          </td>
        </tr>
      </table>
      <p style="margin:16px 0 0;font-size:13px;line-height:1.5;color:#71717a;">
        Pronto prepararemos tu envío. Puedes consultar el estado de tu compra en cualquier momento desde <strong>Mis Pedidos</strong>.
      </p>
    `,
  );

  const itemsText = data.items
    .map(
      (item) =>
        `- ${item.productName} (${item.variantLabel}) x${item.quantity}: ${formatCop(item.lineTotal)}`,
    )
    .join('\n');

  const text = [
    `Hola ${data.customerName},`,
    '',
    `Confirmamos el pago de tu pedido ${data.orderNumber} (${paymentLabel}) en ${params.storeName}.`,
    '',
    'Resumen:',
    itemsText,
    '',
    `Total pagado: ${formatCop(data.total)}`,
  ].join('\n');

  return { subject, html, text };
}
