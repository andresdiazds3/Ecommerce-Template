import { AdminUsersController } from './admin-users.controller.js';
import { AdminUsersRepository } from './admin-users.repository.js';
import { AdminUsersService } from './admin-users.service.js';

const adminUsersRepository = new AdminUsersRepository();
const adminUsersService = new AdminUsersService(adminUsersRepository);

export const adminUsersController = new AdminUsersController(adminUsersService);
