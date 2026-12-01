import { prisma, type DbClient } from '../../shared/db/prisma.js';
import { userLookupRepository } from '../../shared/repositories/user.repository.js';

const adminPublicSelect = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  role: true,
  emailVerified: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export class AdminUsersRepository {
  async findAllAdmins(db: DbClient = prisma) {
    return db.user.findMany({
      where: { role: 'ADMIN' },
      select: adminPublicSelect,
      orderBy: { createdAt: 'asc' },
    });
  }

  async findUserByEmail(email: string, db: DbClient = prisma) {
    return userLookupRepository.findByEmail(email, db);
  }

  async findAdminById(id: string, db: DbClient = prisma) {
    return db.user.findFirst({
      where: { id, role: 'ADMIN' },
      select: adminPublicSelect,
    });
  }

  async countActiveAdmins(db: DbClient = prisma) {
    return db.user.count({
      where: { role: 'ADMIN', isActive: true },
    });
  }

  async createAdmin(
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
        role: 'ADMIN',
        emailVerified: true,
        isActive: true,
      },
      select: adminPublicSelect,
    });
  }

  /**
   * Promueve un usuario CUSTOMER existente a ADMIN conservando su ID,
   * contraseña actual e historial completo de pedidos.
   */
  async promoteCustomerToAdmin(id: string, db: DbClient = prisma) {
    return db.user.update({
      where: { id },
      data: {
        role: 'ADMIN',
        emailVerified: true,
        isActive: true,
      },
      select: adminPublicSelect,
    });
  }

  async updateAdminStatus(
    id: string,
    isActive: boolean,
    db: DbClient = prisma,
  ) {
    return db.user.update({
      where: { id },
      data: { isActive },
      select: adminPublicSelect,
    });
  }
}
