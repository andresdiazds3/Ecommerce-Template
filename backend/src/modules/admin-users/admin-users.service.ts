import bcrypt from 'bcryptjs';
import { prisma } from '../../shared/db/prisma.js';
import { AppError } from '../../shared/errors/AppError.js';
import type { CreateAdminUserDto } from './admin-users.dto.js';
import type { AdminUsersRepository } from './admin-users.repository.js';

const BCRYPT_ROUNDS = 12;

export class AdminUsersService {
  constructor(private readonly adminUsersRepo: AdminUsersRepository) {}

  async listAdmins() {
    return this.adminUsersRepo.findAllAdmins();
  }

  /**
   * Crea una nueva cuenta ADMIN o promueve una cuenta CUSTOMER existente
   * conservando su historial de pedidos y contraseña actual.
   */
  async createAdmin(dto: CreateAdminUserDto) {
    const existing = await this.adminUsersRepo.findUserByEmail(dto.email);

    if (existing) {
      if (existing.role === 'ADMIN') {
        throw AppError.conflict(
          'Ya existe un administrador registrado con este correo',
        );
      }

      const promotedAdmin = await this.adminUsersRepo.promoteCustomerToAdmin(
        existing.id,
      );
      return {
        admin: promotedAdmin,
        promoted: true,
        message:
          'La cuenta de cliente existente fue promovida a administrador conservando su contraseña e historial de pedidos.',
      };
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const createdAdmin = await this.adminUsersRepo.createAdmin({
      fullName: dto.fullName,
      email: dto.email,
      passwordHash,
      phone: dto.phone,
    });

    return {
      admin: createdAdmin,
      promoted: false,
      message: 'Administrador creado correctamente.',
    };
  }

  /**
   * Activa o desactiva una cuenta ADMIN dentro de una transacción ACID.
   * Impide autodesactivación y garantiza que siempre quede al menos un ADMIN activo (HU-05).
   */
  async updateAdminStatus(
    targetAdminId: string,
    isActive: boolean,
    actingAdminId: string,
  ) {
    return prisma.$transaction(async (tx) => {
      const target = await this.adminUsersRepo.findAdminById(targetAdminId, tx);
      if (!target) {
        throw AppError.notFound('Administrador no encontrado');
      }

      if (target.isActive === isActive) {
        return target;
      }

      if (!isActive) {
        if (target.id === actingAdminId) {
          throw AppError.badRequest(
            'No puedes desactivar tu propia cuenta de administrador',
          );
        }

        const activeAdminsCount = await this.adminUsersRepo.countActiveAdmins(tx);
        if (activeAdminsCount <= 1) {
          throw AppError.badRequest(
            'No se puede desactivar el último administrador activo del sistema',
          );
        }
      }

      return this.adminUsersRepo.updateAdminStatus(target.id, isActive, tx);
    });
  }
}
