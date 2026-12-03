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

/**
 * Limitador específico para cotización y creación de órdenes en Checkout (HU-15 / HU-19).
 * Previene abuso automatizado contra el inventario y llamadas masivas a Mercado Pago.
 */
export const checkoutRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 40,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message:
        'Demasiados intentos de checkout. Por favor espera unos minutos antes de intentar de nuevo.',
    },
  },
});

/**
 * Limitador específico para notificaciones entrantes de webhooks (Mercado Pago).
 * Permite ráfagas legítimas de la pasarela sin abrir la puerta a flooding descontrolado.
 */
export const webhookRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Demasiadas notificaciones entrantes. Reintenta en unos minutos.',
    },
  },
});
