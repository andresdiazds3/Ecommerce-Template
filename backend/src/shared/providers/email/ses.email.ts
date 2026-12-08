import {
  SESv2Client,
  SendEmailCommand,
  type SendEmailCommandInput,
  type SendEmailCommandOutput,
} from '@aws-sdk/client-sesv2';
import { env } from '../../../config/env.js';
import { AppError } from '../../errors/AppError.js';
import { sanitizeForLog } from '../../utils/logSanitizer.js';
import type {
  AdminNewOrderEmailData,
  IEmailProvider,
  OrderEmailData,
} from './email.interface.js';
import {
  buildAdminNewOrderEmail,
  buildOrderConfirmationEmail,
  buildPasswordResetEmail,
  buildVerificationOtpEmail,
  type RenderedEmailTemplate,
} from './email.templates.js';

export interface SesEmailClient {
  send(command: SendEmailCommand): Promise<SendEmailCommandOutput>;
}

export interface SesEmailProviderConfig {
  region?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  fromEmail?: string;
  fromName?: string;
  replyToEmail?: string;
  configurationSetName?: string;
  storeName?: string;
}

/**
 * Proveedor productivo de correo transaccional sobre **Amazon SES v2** (`@aws-sdk/client-sesv2`).
 * Cumple `IEmailProvider` (RF-21): únicamente envía verificación OTP, recuperación de contraseña
 * y confirmación de compra al comprador, sanitizando todos los logs contra CWE-117.
 */
export class SesEmailProvider implements IEmailProvider {
  private readonly config: SesEmailProviderConfig;
  private client: SesEmailClient | null;

  constructor(
    config: SesEmailProviderConfig = {},
    injectedClient?: SesEmailClient,
  ) {
    this.config = {
      region: config.region ?? env.AWS_SES_REGION,
      accessKeyId: config.accessKeyId ?? env.AWS_SES_ACCESS_KEY_ID,
      secretAccessKey: config.secretAccessKey ?? env.AWS_SES_SECRET_ACCESS_KEY,
      fromEmail: config.fromEmail ?? env.AWS_SES_FROM_EMAIL,
      fromName: config.fromName ?? env.AWS_SES_FROM_NAME,
      replyToEmail: config.replyToEmail ?? env.AWS_SES_REPLY_TO_EMAIL,
      configurationSetName:
        config.configurationSetName ?? env.AWS_SES_CONFIGURATION_SET,
      storeName: config.storeName ?? env.STORE_NAME,
    };
    this.client = injectedClient ?? null;
  }

  private getValidatedSender(): string {
    const email = this.config.fromEmail?.trim();
    if (!email) {
      throw new AppError(
        'Amazon SES no está configurado correctamente (falta AWS_SES_FROM_EMAIL).',
        503,
        'EMAIL_PROVIDER_NOT_CONFIGURED',
      );
    }

    const displayName = (
      this.config.fromName?.trim() ||
      this.config.storeName?.trim() ||
      ''
    ).replaceAll(/[\r\n"<>]/g, '');

    return displayName ? `"${displayName}" <${email}>` : email;
  }

  private getClient(): SesEmailClient {
    if (this.client) return this.client;

    const { region, accessKeyId, secretAccessKey } = this.config;
    if (!region || !accessKeyId || !secretAccessKey) {
      throw new AppError(
        'Amazon SES no está configurado correctamente (faltan AWS_SES_REGION, AWS_SES_ACCESS_KEY_ID o AWS_SES_SECRET_ACCESS_KEY).',
        503,
        'EMAIL_PROVIDER_NOT_CONFIGURED',
      );
    }

    this.client = new SESv2Client({
      region,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
    return this.client;
  }

  private async dispatch(
    to: string,
    template: RenderedEmailTemplate,
    kind: string,
  ): Promise<void> {
    const fromAddress = this.getValidatedSender();
    const client = this.getClient();

    const input: SendEmailCommandInput = {
      FromEmailAddress: fromAddress,
      Destination: {
        ToAddresses: [to.trim()],
      },
      ...(this.config.replyToEmail
        ? { ReplyToAddresses: [this.config.replyToEmail.trim()] }
        : {}),
      ...(this.config.configurationSetName
        ? { ConfigurationSetName: this.config.configurationSetName.trim() }
        : {}),
      Content: {
        Simple: {
          Subject: {
            Data: template.subject,
            Charset: 'UTF-8',
          },
          Body: {
            Html: {
              Data: template.html,
              Charset: 'UTF-8',
            },
            Text: {
              Data: template.text,
              Charset: 'UTF-8',
            },
          },
        },
      },
    };

    try {
      const response = await client.send(new SendEmailCommand(input));
      if (env.NODE_ENV !== 'test') {
        console.info(
          `[SES EMAIL SENT] kind=${sanitizeForLog(kind, 32)} to=${sanitizeForLog(to, 120)} messageId=${sanitizeForLog(response.MessageId ?? 'unknown', 80)}`,
        );
      }
    } catch (error) {
      console.error(
        `[SES EMAIL ERROR] kind=${sanitizeForLog(kind, 32)} to=${sanitizeForLog(to, 120)} err=${sanitizeForLog(error)}`,
      );
      throw new AppError(
        'No fue posible enviar el correo transaccional en este momento.',
        502,
        'EMAIL_DELIVERY_FAILED',
      );
    }
  }

  async sendVerificationOtp(
    to: string,
    fullName: string,
    otp: string,
  ): Promise<void> {
    const template = buildVerificationOtpEmail({
      storeName: this.config.storeName ?? 'Horizon Commerce',
      fullName,
      otp,
    });
    await this.dispatch(to, template, 'VERIFY_OTP');
  }

  async sendPasswordReset(
    to: string,
    fullName: string,
    resetUrl: string,
  ): Promise<void> {
    const template = buildPasswordResetEmail({
      storeName: this.config.storeName ?? 'Horizon Commerce',
      fullName,
      resetUrl,
    });
    await this.dispatch(to, template, 'RESET_PASSWORD');
  }

  async sendOrderConfirmation(to: string, data: OrderEmailData): Promise<void> {
    const template = buildOrderConfirmationEmail({
      storeName: this.config.storeName ?? 'Horizon Commerce',
      data,
    });
    await this.dispatch(to, template, 'ORDER_CONFIRMATION');
  }

  async sendAdminNewOrderNotification(
    to: string,
    data: AdminNewOrderEmailData,
  ): Promise<void> {
    const template = buildAdminNewOrderEmail({
      storeName: this.config.storeName ?? 'Horizon Commerce',
      data,
    });
    await this.dispatch(to, template, 'ADMIN_NEW_ORDER');
  }
}
