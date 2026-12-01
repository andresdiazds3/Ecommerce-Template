import rateLimit from 'express-rate-limit';

/**
 * Limitador estricto para endpoints sensibles de autenticación (login, OTP, reset password).
 * Protege contra fuerza bruta y abuso de envío de correos.
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 15,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Demasiados intentos. Por favor espera 15 minutos e intenta nuevamente.',
    },
  },
});
