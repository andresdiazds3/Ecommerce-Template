import type { TokenType } from '../../generated/prisma/client.js';
import { prisma, type DbClient } from '../../shared/db/prisma.js';
import { userLookupRepository } from '../../shared/repositories/user.repository.js';

export class AuthRepository {
  async findUserByEmail(email: string, db: DbClient = prisma) {
    return userLookupRepository.findByEmail(email, db);
  }

  async createCustomerUser(
    data: {
      fullName: string;
      email: string;
      passwordHash: string;
      phone?: string;
    },
    db: DbClient = prisma,
  ) {
    return db.user.create({
      data: {
        fullName: data.fullName,
        email: data.email,
        passwordHash: data.passwordHash,
        phone: data.phone,
        role: 'CUSTOMER',
        emailVerified: false,
        isActive: true,
      },
    });
  }

  async invalidateUnusedTokens(
    userId: string,
    type: TokenType,
    db: DbClient = prisma,
  ) {
    return db.authToken.updateMany({
      where: {
        userId,
        type,
        usedAt: null,
      },
      data: {
        usedAt: new Date(),
      },
    });
  }

  async createAuthToken(
    data: {
      userId: string;
      type: TokenType;
      tokenHash: string;
      expiresAt: Date;
    },
    db: DbClient = prisma,
  ) {
    return db.authToken.create({ data });
  }

  async findValidToken(
    tokenHash: string,
    type: TokenType,
    db: DbClient = prisma,
  ) {
    return db.authToken.findFirst({
      where: {
        tokenHash,
        type,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: {
        user: true,
      },
    });
  }

  async markTokenUsed(tokenId: string, db: DbClient = prisma) {
    return db.authToken.update({
      where: { id: tokenId },
      data: { usedAt: new Date() },
    });
  }

  async markEmailVerified(userId: string, db: DbClient = prisma) {
    return db.user.update({
      where: { id: userId },
      data: { emailVerified: true },
    });
  }

  /** Vincula automáticamente órdenes creadas como invitado con el mismo correo verificado (HU-03 / HU-14). */
  async linkGuestOrdersToUser(
    userId: string,
    email: string,
    db: DbClient = prisma,
  ) {
    return db.order.updateMany({
      where: {
        customerEmail: email,
        userId: null,
      },
      data: {
        userId,
      },
    });
  }

  async updatePasswordHash(
    userId: string,
    passwordHash: string,
    db: DbClient = prisma,
  ) {
    return db.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
  }
}
