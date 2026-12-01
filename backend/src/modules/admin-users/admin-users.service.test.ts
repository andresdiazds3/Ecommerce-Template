import bcrypt from 'bcryptjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../../shared/errors/AppError.js';
import type { AdminUsersRepository } from './admin-users.repository.js';
import { AdminUsersService } from './admin-users.service.js';

vi.mock('../../shared/db/prisma.js', () => ({
  prisma: {
    $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({}),
    ),
  },
}));

function buildAdmin(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'admin-1',
    email: 'admin@horizoncommerce.co',
    fullName: 'Administrador Principal',
    phone: null,
    role: 'ADMIN' as const,
    emailVerified: true,
    isActive: true,
    createdAt: new Date('2026-11-30T00:00:00Z'),
    updatedAt: new Date('2026-11-30T00:00:00Z'),
    ...overrides,
  };
}

describe('AdminUsersService (HU-05)', () => {
  let repo: Record<keyof AdminUsersRepository, ReturnType<typeof vi.fn>>;
  let service: AdminUsersService;

  beforeEach(() => {
    repo = {
      findAllAdmins: vi.fn(),
      findUserByEmail: vi.fn(),
      findAdminById: vi.fn(),
      countActiveAdmins: vi.fn(),
      createAdmin: vi.fn(),
      promoteCustomerToAdmin: vi.fn(),
      updateAdminStatus: vi.fn(),
    };

    service = new AdminUsersService(repo as unknown as AdminUsersRepository);
  });

  describe('listAdmins', () => {
    it('retorna el listado de administradores desde el repositorio', async () => {
      const admins = [
        buildAdmin(),
        buildAdmin({ id: 'admin-2', email: 'ops@horizon.co' }),
      ];
      repo.findAllAdmins.mockResolvedValue(admins);

      const result = await service.listAdmins();

      expect(result).toHaveLength(2);
      expect(repo.findAllAdmins).toHaveBeenCalledTimes(1);
    });
  });

  describe('createAdmin', () => {
    it('crea un ADMIN nuevo hasheando la contraseña con bcrypt', async () => {
      const created = buildAdmin({
        id: 'admin-2',
        email: 'nuevo@horizon.co',
        fullName: 'Ana Ops',
      });
      repo.findUserByEmail.mockResolvedValue(null);
      repo.createAdmin.mockResolvedValue(created);

      const result = await service.createAdmin({
        fullName: 'Ana Ops',
        email: 'nuevo@horizon.co',
        password: 'SuperPassword123!',
      });

      expect(result.promoted).toBe(false);
      expect(result.admin.role).toBe('ADMIN');
      expect(result.admin.email).toBe('nuevo@horizon.co');

      const passedArg = repo.createAdmin.mock.calls[0]?.[0];
      expect(passedArg.passwordHash).not.toBe('SuperPassword123!');
      expect(
        await bcrypt.compare('SuperPassword123!', passedArg.passwordHash),
      ).toBe(true);
    });

    it('promueve una cuenta CUSTOMER existente a ADMIN conservando ID, contraseña y pedidos', async () => {
      const existingCustomer = {
        id: 'cust-1',
        email: 'cliente@horizon.co',
        role: 'CUSTOMER',
      };
      const promoted = buildAdmin({
        id: 'cust-1',
        email: 'cliente@horizon.co',
      });

      repo.findUserByEmail.mockResolvedValue(existingCustomer);
      repo.promoteCustomerToAdmin.mockResolvedValue(promoted);

      const result = await service.createAdmin({
        fullName: 'Cliente Promovido',
        email: 'cliente@horizon.co',
        password: 'IgnoredPassword123!',
      });

      expect(result.promoted).toBe(true);
      expect(result.admin.id).toBe('cust-1');
      expect(result.admin.role).toBe('ADMIN');
      expect(repo.promoteCustomerToAdmin).toHaveBeenCalledWith('cust-1');
      expect(repo.createAdmin).not.toHaveBeenCalled();
    });

    it('rechaza con 409 CONFLICT si el correo ya pertenece a un ADMIN', async () => {
      repo.findUserByEmail.mockResolvedValue({
        id: 'admin-2',
        email: 'dup@horizon.co',
        role: 'ADMIN',
      });

      await expect(
        service.createAdmin({
          fullName: 'Duplicado',
          email: 'dup@horizon.co',
          password: 'SuperPassword123!',
        }),
      ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });

      expect(repo.createAdmin).not.toHaveBeenCalled();
      expect(repo.promoteCustomerToAdmin).not.toHaveBeenCalled();
    });
  });

  describe('updateAdminStatus', () => {
    it('desactiva a otro administrador cuando existen al menos 2 activos', async () => {
      const target = buildAdmin({ id: 'admin-2', isActive: true });
      const updated = buildAdmin({ id: 'admin-2', isActive: false });
      repo.findAdminById.mockResolvedValue(target);
      repo.countActiveAdmins.mockResolvedValue(2);
      repo.updateAdminStatus.mockResolvedValue(updated);

      const result = await service.updateAdminStatus('admin-2', false, 'admin-1');

      expect(result.isActive).toBe(false);
      expect(repo.updateAdminStatus).toHaveBeenCalledWith(
        'admin-2',
        false,
        expect.anything(),
      );
    });

    it('reactiva un administrador previamente desactivado', async () => {
      const target = buildAdmin({ id: 'admin-2', isActive: false });
      const updated = buildAdmin({ id: 'admin-2', isActive: true });
      repo.findAdminById.mockResolvedValue(target);
      repo.updateAdminStatus.mockResolvedValue(updated);

      const result = await service.updateAdminStatus('admin-2', true, 'admin-1');

      expect(result.isActive).toBe(true);
      expect(repo.countActiveAdmins).not.toHaveBeenCalled();
    });

    it('es idempotente si el administrador ya se encuentra en el estado solicitado', async () => {
      const target = buildAdmin({ id: 'admin-2', isActive: true });
      repo.findAdminById.mockResolvedValue(target);

      const result = await service.updateAdminStatus('admin-2', true, 'admin-1');

      expect(result).toEqual(target);
      expect(repo.updateAdminStatus).not.toHaveBeenCalled();
    });

    it('lanza 404 NOT_FOUND si el administrador objetivo no existe', async () => {
      repo.findAdminById.mockResolvedValue(null);

      await expect(
        service.updateAdminStatus('missing-id', false, 'admin-1'),
      ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
    });

    it('bloquea con 400 si el administrador intenta desactivarse a sí mismo', async () => {
      const self = buildAdmin({ id: 'admin-1', isActive: true });
      repo.findAdminById.mockResolvedValue(self);

      await expect(
        service.updateAdminStatus('admin-1', false, 'admin-1'),
      ).rejects.toBeInstanceOf(AppError);
      expect(repo.updateAdminStatus).not.toHaveBeenCalled();
    });

    it('bloquea con 400 si se intenta desactivar el último administrador activo', async () => {
      const target = buildAdmin({ id: 'admin-2', isActive: true });
      repo.findAdminById.mockResolvedValue(target);
      repo.countActiveAdmins.mockResolvedValue(1);

      await expect(
        service.updateAdminStatus('admin-2', false, 'admin-1'),
      ).rejects.toMatchObject({ statusCode: 400, code: 'BAD_REQUEST' });
      expect(repo.updateAdminStatus).not.toHaveBeenCalled();
    });
  });
});
