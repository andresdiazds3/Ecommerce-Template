import { prisma, type DbClient } from '../db/prisma.js';

/**
 * Consultas transversales sobre `users` compartidas entre módulos
 * (`auth`, `admin-users`, `auth.middleware`) para evitar duplicidad de acceso a datos.
 */
export class UserLookupRepository {
  async findByEmail(email: string, db: DbClient = prisma) {
    return db.user.findUnique({
      where: { email },
    });
  }

  async findById(id: string, db: DbClient = prisma) {
    return db.user.findUnique({
      where: { id },
    });
  }
}

export const userLookupRepository = new UserLookupRepository();
