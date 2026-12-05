import { env } from '../src/config/env.js';
import { SesEmailProvider } from '../src/shared/providers/email/ses.email.js';

/**
 * Script de prueba real para Amazon SES v2.
 * Uso: npm --prefix backend run email:test -- [destinatario@ejemplo.com]
 * Si no se pasa destinatario, envía al mismo `AWS_SES_FROM_EMAIL` verificado en `.env`.
 */
async function main() {
  const recipient = process.argv[2]?.trim() || env.AWS_SES_FROM_EMAIL?.trim();
  if (!recipient || !recipient.includes('@')) {
    console.error(
      'Uso: npm --prefix backend run email:test -- destinatario@ejemplo.com (o define AWS_SES_FROM_EMAIL en .env)',
    );
    process.exit(1);
  }

  const provider = new SesEmailProvider();
  console.info('Enviando correo de prueba vía Amazon SES...');

  await provider.sendVerificationOtp(recipient, 'Prueba AWS SES', '123456');
  console.info(
    'Correo enviado correctamente por Amazon SES. Revisa tu bandeja de entrada (y spam).',
  );
}

main().catch((error: unknown) => {
  console.error('Error al enviar correo de prueba con Amazon SES:', error);
  process.exit(1);
});
