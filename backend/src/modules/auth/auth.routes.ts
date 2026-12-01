import { Router } from 'express';
import { authenticate } from '../../shared/middlewares/auth.middleware.js';
import {
  apiRateLimiter,
  authRateLimiter,
} from '../../shared/middlewares/rateLimit.middleware.js';
import { validate } from '../../shared/middlewares/validate.middleware.js';
import { authController } from './auth.container.js';
import {
  emailOnlySchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from './auth.dto.js';

const authRouter = Router();

authRouter.post(
  '/register',
  authRateLimiter,
  validate({ body: registerSchema }),
  authController.register,
);
authRouter.post(
  '/verify-email',
  authRateLimiter,
  validate({ body: verifyEmailSchema }),
  authController.verifyEmail,
);
authRouter.post(
  '/resend-code',
  authRateLimiter,
  validate({ body: emailOnlySchema }),
  authController.resendCode,
);
authRouter.post(
  '/login',
  authRateLimiter,
  validate({ body: loginSchema }),
  authController.login,
);
authRouter.post(
  '/forgot-password',
  authRateLimiter,
  validate({ body: emailOnlySchema }),
  authController.forgotPassword,
);
authRouter.post(
  '/reset-password',
  authRateLimiter,
  validate({ body: resetPasswordSchema }),
  authController.resetPassword,
);
authRouter.get('/me', apiRateLimiter, authenticate, authController.me);

export { authRouter };
