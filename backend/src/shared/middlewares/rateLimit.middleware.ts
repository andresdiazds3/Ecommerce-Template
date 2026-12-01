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

/**
 * Limitador general para rutas protegidas de la API (sesión y panel administrativo).
 * Evita abuso automatizado sin afectar la operación normal del comercio.
 */
export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Has excedido el límite de peticiones. Intenta nuevamente en unos minutos.',
    },
  },
});
