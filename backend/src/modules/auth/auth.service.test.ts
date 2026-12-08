import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '../../generated/prisma/client.js';
import { AppError } from '../../shared/errors/AppError.js';
import type { IEmailProvider } from '../../shared/providers/email/email.interface.js';
import { hashToken } from '../../shared/utils/crypto.js';
import type { AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';

// Mock ligero de prisma.$transaction para ejecutar callbacks atómicos en memoria
vi.mock('../../shared/db/prisma.js', () => ({
  prisma: {
    $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({}),
    ),
  },
}));

function buildUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-1',
    email: 'cliente@horizon.co',
    passwordHash: bcrypt.hashSync('Password123!', 4),
    fullName: 'Laura Gómez',
    phone: '3001234567',
    role: 'CUSTOMER',
    emailVerified: false,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('AuthService (HU-03 & HU-04)', () => {
  let authRepo: Record<keyof AuthRepository, ReturnType<typeof vi.fn>>;
  let emailProvider: Record<keyof IEmailProvider, ReturnType<typeof vi.fn>>;
  let authService: AuthService;

  beforeEach(() => {
    authRepo = {
      findUserByEmail: vi.fn(),
      createCustomerUser: vi.fn(),
      invalidateUnusedTokens: vi.fn(),
      createAuthToken: vi.fn(),
      findValidToken: vi.fn(),
      markTokenUsed: vi.fn(),
      markEmailVerified: vi.fn(),
      linkGuestOrdersToUser: vi.fn(),
      updatePasswordHash: vi.fn(),
    };

    emailProvider = {
      sendVerificationOtp: vi.fn().mockResolvedValue(undefined),
      sendPasswordReset: vi.fn().mockResolvedValue(undefined),
      sendOrderConfirmation: vi.fn().mockResolvedValue(undefined),
      sendAdminNewOrderNotification: vi.fn().mockResolvedValue(undefined),
    };

    authService = new AuthService(
      authRepo as unknown as AuthRepository,
      emailProvider as unknown as IEmailProvider,
    );
  });

  describe('register', () => {
    it('registra CUSTOMER, guarda OTP hasheado (nunca texto plano) y emite JWT HS256', async () => {
      const createdUser = buildUser();
      authRepo.findUserByEmail.mockResolvedValue(null);
      authRepo.createCustomerUser.mockResolvedValue(createdUser);

      const result = await authService.register({
        fullName: 'Laura Gómez',
        email: 'cliente@horizon.co',
        password: 'Password123!',
      });

      expect(result.user.role).toBe('CUSTOMER');
      expect('passwordHash' in result.user).toBe(false);
      expect(emailProvider.sendVerificationOtp).toHaveBeenCalledTimes(1);

      const sentOtp = emailProvider.sendVerificationOtp.mock.calls[0]?.[2];
      expect(sentOtp).toMatch(/^\d{6}$/);

      // El token persistido en DB debe ser el hash SHA-256 de `${userId}:${otp}`
      const savedTokenArg = authRepo.createAuthToken.mock.calls[0]?.[0];
      expect(savedTokenArg.tokenHash).toBe(hashToken(`${createdUser.id}:${sentOtp}`));
      expect(savedTokenArg.tokenHash).not.toBe(sentOtp);

      // Verifica firma HS256 del JWT devuelto
      const decoded = jwt.verify(
        result.accessToken,
        process.env['JWT_SECRET']!,
        { algorithms: ['HS256'] },
      ) as { sub: string; role: string };
      expect(decoded.sub).toBe(createdUser.id);
      expect(decoded.role).toBe('CUSTOMER');
    });

    it('rechaza con 409 si el correo ya existe y no envía correo', async () => {
      authRepo.findUserByEmail.mockResolvedValue(buildUser());

      await expect(
        authService.register({
          fullName: 'Laura',
          email: 'cliente@horizon.co',
          password: 'Password123!',
        }),
      ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });

      expect(emailProvider.sendVerificationOtp).not.toHaveBeenCalled();
    });
  });

  describe('verifyEmail', () => {
    it('verifica OTP válido, marca emailVerified=true y vincula compras previas de invitado', async () => {
      const user = buildUser({ emailVerified: false });
      const verifiedUser = buildUser({ emailVerified: true });
      authRepo.findUserByEmail.mockResolvedValue(user);
      authRepo.findValidToken.mockResolvedValue({
        id: 'tok-1',
        userId: user.id,
        user,
      });
      authRepo.markEmailVerified.mockResolvedValue(verifiedUser);

      const result = await authService.verifyEmail({
        email: user.email,
        otp: '123456',
      });

      expect(authRepo.markTokenUsed).toHaveBeenCalledWith('tok-1', expect.anything());
      expect(authRepo.markEmailVerified).toHaveBeenCalledWith(user.id, expect.anything());
      expect(authRepo.linkGuestOrdersToUser).toHaveBeenCalledWith(
        user.id,
        user.email,
        expect.anything(),
      );
      expect(result.user.emailVerified).toBe(true);
    });

    it('falla con 400 si el OTP es inválido o expirado', async () => {
      authRepo.findUserByEmail.mockResolvedValue(buildUser());
      authRepo.findValidToken.mockResolvedValue(null);

      await expect(
        authService.verifyEmail({ email: 'cliente@horizon.co', otp: '000000' }),
      ).rejects.toBeInstanceOf(AppError);
    });

    it('retorna respuesta idempotente si el correo ya estaba verificado', async () => {
      const alreadyVerified = buildUser({ emailVerified: true });
      authRepo.findUserByEmail.mockResolvedValue(alreadyVerified);

      const result = await authService.verifyEmail({
        email: alreadyVerified.email,
        otp: '123456',
      });

      expect(result.user.emailVerified).toBe(true);
      expect(authRepo.findValidToken).not.toHaveBeenCalled();
    });
  });

  describe('resendVerificationCode', () => {
    it('no revela si el correo existe ni envía correo si ya está verificado', async () => {
      authRepo.findUserByEmail.mockResolvedValue(null);
      const resUnknown = await authService.resendVerificationCode({
        email: 'noexiste@horizon.co',
      });

      authRepo.findUserByEmail.mockResolvedValue(buildUser({ emailVerified: true }));
      const resVerified = await authService.resendVerificationCode({
        email: 'cliente@horizon.co',
      });

      expect(resUnknown.message).toBe(resVerified.message);
      expect(emailProvider.sendVerificationOtp).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('autentica correctamente con credenciales válidas', async () => {
      const user = buildUser();
      authRepo.findUserByEmail.mockResolvedValue(user);

      const result = await authService.login({
        email: user.email,
        password: 'Password123!',
      });

      expect(result.user.email).toBe(user.email);
      expect(result.accessToken).toBeTruthy();
    });

    it('rechaza con 401 contraseña incorrecta, usuario inexistente o cuenta desactivada', async () => {
      authRepo.findUserByEmail.mockResolvedValue(buildUser());
      await expect(
        authService.login({ email: 'cliente@horizon.co', password: 'WrongPassword!' }),
      ).rejects.toMatchObject({ statusCode: 401 });

      authRepo.findUserByEmail.mockResolvedValue(null);
      await expect(
        authService.login({ email: 'desconocido@horizon.co', password: 'Password123!' }),
      ).rejects.toMatchObject({ statusCode: 401 });

      authRepo.findUserByEmail.mockResolvedValue(buildUser({ isActive: false }));
      await expect(
        authService.login({ email: 'cliente@horizon.co', password: 'Password123!' }),
      ).rejects.toMatchObject({ statusCode: 401 });
    });
  });

  describe('forgotPassword & resetPassword (HU-04)', () => {
    it('genera enlace con token aleatorio, guarda solo el hash y responde mensaje genérico', async () => {
      const user = buildUser();
      authRepo.findUserByEmail.mockResolvedValue(user);

      const res = await authService.forgotPassword({ email: user.email });

      expect(res.message).toContain('Si el correo está registrado');
      expect(emailProvider.sendPasswordReset).toHaveBeenCalledTimes(1);

      const resetUrl = emailProvider.sendPasswordReset.mock.calls[0]?.[2] as string;
      const rawToken = new URL(resetUrl).searchParams.get('token');
      expect(rawToken).toBeTruthy();

      const savedTokenArg = authRepo.createAuthToken.mock.calls[0]?.[0];
      expect(savedTokenArg.tokenHash).toBe(hashToken(rawToken!));
      expect(savedTokenArg.tokenHash).not.toBe(rawToken);
    });

    it('anti-enumeración: devuelve exactamente la misma respuesta 200 si el correo no existe', async () => {
      authRepo.findUserByEmail.mockResolvedValue(null);

      const res = await authService.forgotPassword({
        email: 'inexistente@horizon.co',
      });

      expect(res.message).toContain('Si el correo está registrado');
      expect(emailProvider.sendPasswordReset).not.toHaveBeenCalled();
      expect(authRepo.createAuthToken).not.toHaveBeenCalled();
    });

    it('actualiza la contraseña hasheada e invalida el token en un solo uso', async () => {
      const user = buildUser();
      authRepo.findValidToken.mockResolvedValue({
        id: 'reset-tok-1',
        userId: user.id,
        user,
      });

      const res = await authService.resetPassword({
        token: 'a'.repeat(64),
        newPassword: 'NewSecurePassword99!',
      });

      expect(res.message).toContain('actualizada');
      const newHash = authRepo.updatePasswordHash.mock.calls[0]?.[1] as string;
      expect(newHash).not.toBe('NewSecurePassword99!');
      expect(await bcrypt.compare('NewSecurePassword99!', newHash)).toBe(true);
      expect(authRepo.markTokenUsed).toHaveBeenCalledWith(
        'reset-tok-1',
        expect.anything(),
      );
    });

    it('rechaza con 400 token de recuperación inválido, expirado o de cuenta inactiva', async () => {
      authRepo.findValidToken.mockResolvedValue(null);
      await expect(
        authService.resetPassword({
          token: 'invalid-token-value-12345',
          newPassword: 'NewSecurePassword99!',
        }),
      ).rejects.toMatchObject({ statusCode: 400 });

      authRepo.findValidToken.mockResolvedValue({
        id: 'reset-tok-2',
        userId: 'user-1',
        user: buildUser({ isActive: false }),
      });
      await expect(
        authService.resetPassword({
          token: 'b'.repeat(64),
          newPassword: 'NewSecurePassword99!',
        }),
      ).rejects.toMatchObject({ statusCode: 400 });
    });
  });
});
