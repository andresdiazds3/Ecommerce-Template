import type { SendEmailCommand } from '@aws-sdk/client-sesv2';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConsoleEmailProvider } from './console.email.js';
import { createEmailProvider } from './email.factory.js';
import { SesEmailProvider, type SesEmailClient } from './ses.email.js';

describe('SesEmailProvider & EmailFactory (RF-21)', () => {
  let sendMock: ReturnType<typeof vi.fn>;
  let provider: SesEmailProvider;

  beforeEach(() => {
    sendMock = vi.fn().mockResolvedValue({ MessageId: 'ses-msg-12345' });
    const mockClient: SesEmailClient = {
      send: sendMock as unknown as SesEmailClient['send'],
    };

    provider = new SesEmailProvider(
      {
        region: 'us-east-1',
        accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
        secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
        fromEmail: 'no-reply@horizoncommerce.co',
        fromName: 'Horizon Store',
        replyToEmail: 'soporte@horizoncommerce.co',
        configurationSetName: 'horizon-prod',
        storeName: 'Horizon Store',
      },
      mockClient,
    );
  });

  it('envía OTP de verificación por SES v2 escapando HTML contra XSS', async () => {
    await provider.sendVerificationOtp(
      'comprador@ejemplo.co',
      'Laura <script>alert(1)</script>',
      '482910',
    );

    expect(sendMock).toHaveBeenCalledTimes(1);
    const command = sendMock.mock.calls[0]?.[0] as SendEmailCommand;
    expect(command.input.FromEmailAddress).toBe(
      '"Horizon Store" <no-reply@horizoncommerce.co>',
    );
    expect(command.input.Destination?.ToAddresses).toEqual([
      'comprador@ejemplo.co',
    ]);
    expect(command.input.ReplyToAddresses).toEqual([
      'soporte@horizoncommerce.co',
    ]);
    expect(command.input.ConfigurationSetName).toBe('horizon-prod');

    const html = command.input.Content?.Simple?.Body?.Html?.Data ?? '';
    const text = command.input.Content?.Simple?.Body?.Text?.Data ?? '';
    expect(html).toContain('482910');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(text).toContain('482910');
  });

  it('envía enlace de recuperación de contraseña con HTML y texto plano', async () => {
    await provider.sendPasswordReset(
      'cliente@ejemplo.co',
      'Carlos Pérez',
      'https://tienda.ejemplo.co/reset-password?token=abc123',
    );

    const command = sendMock.mock.calls[0]?.[0] as SendEmailCommand;
    const html = command.input.Content?.Simple?.Body?.Html?.Data ?? '';
    const text = command.input.Content?.Simple?.Body?.Text?.Data ?? '';

    expect(command.input.Content?.Simple?.Subject?.Data).toContain(
      'Restablecer contraseña',
    );
    expect(html).toContain(
      'https://tienda.ejemplo.co/reset-password?token=abc123',
    );
    expect(text).toContain(
      'https://tienda.ejemplo.co/reset-password?token=abc123',
    );
  });

  it('envía confirmación de pedido con ítems y total formateado en COP', async () => {
    await provider.sendOrderConfirmation('cliente@ejemplo.co', {
      orderNumber: 'HZ-20261205-AB12CD34',
      customerName: 'Ana Gómez',
      paymentMethod: 'MERCADO_PAGO',
      total: 87250,
      items: [
        {
          productName: 'Camiseta Esencial',
          variantLabel: 'Negro / M',
          quantity: 1,
          lineTotal: 72250,
        },
      ],
    });

    const command = sendMock.mock.calls[0]?.[0] as SendEmailCommand;
    const html = command.input.Content?.Simple?.Body?.Html?.Data ?? '';
    expect(command.input.Content?.Simple?.Subject?.Data).toContain(
      'HZ-20261205-AB12CD34',
    );
    expect(html).toContain('Camiseta Esencial');
    expect(html).toContain('Negro / M');
    expect(html).toContain('Mercado Pago');
  });

  it('lanza 503 si falta AWS_SES_FROM_EMAIL o credenciales y 502 si SES rechaza el envío', async () => {
    const misconfigured = new SesEmailProvider({
      region: 'us-east-1',
      accessKeyId: '',
      secretAccessKey: '',
      fromEmail: '',
    });

    await expect(
      misconfigured.sendVerificationOtp('a@b.co', 'Test', '123456'),
    ).rejects.toMatchObject({
      statusCode: 503,
      code: 'EMAIL_PROVIDER_NOT_CONFIGURED',
    });

    sendMock.mockRejectedValueOnce(new Error('MessageRejected: Email address is not verified'));

    await expect(
      provider.sendVerificationOtp('no-verificado@ejemplo.co', 'Test', '123456'),
    ).rejects.toMatchObject({
      statusCode: 502,
      code: 'EMAIL_DELIVERY_FAILED',
    });
  });

  it('createEmailProvider selecciona ConsoleEmailProvider o SesEmailProvider según el modo', () => {
    expect(createEmailProvider('console')).toBeInstanceOf(ConsoleEmailProvider);
    expect(createEmailProvider('ses')).toBeInstanceOf(SesEmailProvider);
  });

  it('interpola mensaje personalizado en Transferencia/Contraentrega y envía alerta al dueño', async () => {
    await provider.sendOrderConfirmation('cliente@ejemplo.co', {
      orderNumber: 'HZ-20261208-WPP00001',
      customerName: 'Laura Gómez',
      paymentMethod: 'BANK_TRANSFER',
      total: 120000,
      customMessage: 'Hola {cliente}, transfiere {total} para el pedido {pedido}.',
      items: [
        {
          productName: 'Chaqueta',
          variantLabel: 'Negro / M',
          quantity: 1,
          lineTotal: 120000,
        },
      ],
    });

    const buyerCmd = sendMock.mock.calls[0]?.[0] as SendEmailCommand;
    const buyerHtml = buyerCmd.input.Content?.Simple?.Body?.Html?.Data ?? '';
    expect(buyerHtml).toContain('Hola Laura, transfiere');
    expect(buyerHtml).toContain('HZ-20261208-WPP00001');

    await provider.sendAdminNewOrderNotification('dueno@tienda.co', {
      orderNumber: 'HZ-20261208-WPP00001',
      status: 'PAID_OUT_OF_STOCK',
      paymentMethod: 'MERCADO_PAGO',
      customerName: 'Laura Gómez',
      customerEmail: 'cliente@ejemplo.co',
      whatsappPhone: '573001234567',
      shippingCity: 'Medellín',
      shippingAddress: 'Calle 10 # 20-30',
      total: 120000,
      items: [
        {
          productName: 'Chaqueta',
          variantLabel: 'Negro / M',
          quantity: 1,
          lineTotal: 120000,
        },
      ],
    });

    const adminCmd = sendMock.mock.calls[1]?.[0] as SendEmailCommand;
    expect(adminCmd.input.Destination?.ToAddresses).toEqual(['dueno@tienda.co']);
    expect(adminCmd.input.Content?.Simple?.Subject?.Data).toContain(
      '[ALERTA SIN STOCK]',
    );
  });
});
