import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env.js';
import type { User } from '../../generated/prisma/client.js';
import { prisma } from '../../shared/db/prisma.js';
import { AppError } from '../../shared/errors/AppError.js';
import type { IEmailProvider } from '../../shared/providers/email/email.interface.js';
import {
  generateNumericOtp,
  generateSecureToken,
  hashToken,
} from '../../shared/utils/crypto.js';
import type {
  EmailOnlyDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from './auth.dto.js';
import type { AuthRepository } from './auth.repository.js';

const OTP_TTL_MS = 15 * 60 * 1000; // 15 minutos (HU-03)
const RESET_TTL_MS = 30 * 60 * 1000; // 30 minutos (HU-04)
const BCRYPT_ROUNDS = 12;
// Hash dummy para igualar tiempos de respuesta cuando el correo no existe en login
const DUMMY_PASSWORD_HASH =
  '$2b$12$C6UzMDM.H6dfI/f/IKcEeO5P9.8bK4g5uQ1m8n7vW6xY5zA4bC3dE';

export class AuthService {
  constructor(
    private readonly authRepo: AuthRepository,
    private readonly emailProvider: IEmailProvider,
  ) {}

  private sanitizeUser(user: User) {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
      emailVerified: user.emailVerified,
    };
  }

  private signAccessToken(user: User): string {
    const options: SignOptions = {
      algorithm: 'HS256',
      expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
    };
    return jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, options);
  }

  private async issueVerificationOtp(user: User): Promise<void> {
    const otp = generateNumericOtp(6);
    const tokenHash = hashToken(`${user.id}:${otp}`);
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    await prisma.$transaction(async (tx) => {
      await this.authRepo.invalidateUnusedTokens(user.id, 'VERIFY_EMAIL', tx);
      await this.authRepo.createAuthToken(
        {
          userId: user.id,
          type: 'VERIFY_EMAIL',
          tokenHash,
          expiresAt,
        },
        tx,
      );
    });

    await this.emailProvider.sendVerificationOtp(user.email, user.fullName, otp);
  }

  async register(dto: RegisterDto) {
    const existing = await this.authRepo.findUserByEmail(dto.email);
    if (existing) {
      throw AppError.conflict('Ya existe una cuenta registrada con este correo');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = await this.authRepo.createCustomerUser({
      fullName: dto.fullName,
      email: dto.email,
      passwordHash,
      phone: dto.phone,
    });

    await this.issueVerificationOtp(user);

    return {
      user: this.sanitizeUser(user),
      accessToken: this.signAccessToken(user),
      message: 'Cuenta creada. Revisa tu correo para verificar el código OTP.',
    };
  }

  async verifyEmail(dto: VerifyEmailDto) {
    const user = await this.authRepo.findUserByEmail(dto.email);
    if (!user || !user.isActive) {
      throw AppError.badRequest('Código de verificación inválido o expirado');
    }

    if (user.emailVerified) {
      return {
        user: this.sanitizeUser(user),
        accessToken: this.signAccessToken(user),
        message: 'El correo ya estaba verificado.',
      };
    }

    const tokenHash = hashToken(`${user.id}:${dto.otp}`);
    const tokenRecord = await this.authRepo.findValidToken(
      tokenHash,
      'VERIFY_EMAIL',
    );

    if (!tokenRecord || tokenRecord.userId !== user.id) {
      throw AppError.badRequest('Código de verificación inválido o expirado');
    }

    const updatedUser = await prisma.$transaction(async (tx) => {
      await this.authRepo.markTokenUsed(tokenRecord.id, tx);
      const verified = await this.authRepo.markEmailVerified(user.id, tx);
      await this.authRepo.linkGuestOrdersToUser(user.id, user.email, tx);
      return verified;
    });

    return {
      user: this.sanitizeUser(updatedUser),
      accessToken: this.signAccessToken(updatedUser),
      message: 'Correo verificado correctamente.',
    };
  }

  async resendVerificationCode(dto: EmailOnlyDto) {
    const user = await this.authRepo.findUserByEmail(dto.email);
    if (user && user.isActive && !user.emailVerified) {
      await this.issueVerificationOtp(user);
    }

    return {
      message:
        'Si el correo existe y está pendiente de verificación, enviaremos un nuevo código.',
    };
  }

  async login(dto: LoginDto) {
    const user = await this.authRepo.findUserByEmail(dto.email);
    const hashToCompare = user?.passwordHash ?? DUMMY_PASSWORD_HASH;
    const isMatch = await bcrypt.compare(dto.password, hashToCompare);

    if (!user || !user.isActive || !isMatch) {
      throw AppError.unauthorized('Correo o contraseña incorrectos');
    }

    return {
      user: this.sanitizeUser(user),
      accessToken: this.signAccessToken(user),
    };
  }

  async forgotPassword(dto: EmailOnlyDto) {
    const user = await this.authRepo.findUserByEmail(dto.email);

    // Respuesta siempre idéntica para evitar enumeración de correos registrados (HU-04)
    if (user && user.isActive) {
      const rawToken = generateSecureToken(32);
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + RESET_TTL_MS);

      await prisma.$transaction(async (tx) => {
        await this.authRepo.invalidateUnusedTokens(
          user.id,
          'RESET_PASSWORD',
          tx,
        );
        await this.authRepo.createAuthToken(
          {
            userId: user.id,
            type: 'RESET_PASSWORD',
            tokenHash,
            expiresAt,
          },
          tx,
        );
      });

      const resetUrl = `${env.FRONTEND_URL}/reset-password?token=${rawToken}`;
      await this.emailProvider.sendPasswordReset(
        user.email,
        user.fullName,
        resetUrl,
      );
    }

    return {
      message:
        'Si el correo está registrado, recibirás instrucciones para restablecer tu contraseña.',
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = hashToken(dto.token);
    const tokenRecord = await this.authRepo.findValidToken(
      tokenHash,
      'RESET_PASSWORD',
    );

    if (!tokenRecord || !tokenRecord.user.isActive) {
      throw AppError.badRequest(
        'El enlace de recuperación es inválido o ha expirado',
      );
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);

    await prisma.$transaction(async (tx) => {
      await this.authRepo.updatePasswordHash(
        tokenRecord.userId,
        passwordHash,
        tx,
      );
      await this.authRepo.markTokenUsed(tokenRecord.id, tx);
    });

    return {
      message: 'Contraseña actualizada correctamente. Ya puedes iniciar sesión.',
    };
  }
}
