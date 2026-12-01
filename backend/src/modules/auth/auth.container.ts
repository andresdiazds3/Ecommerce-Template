import { ConsoleEmailProvider } from '../../shared/providers/email/console.email.js';
import { AuthController } from './auth.controller.js';
import { AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';

const authRepository = new AuthRepository();
const emailProvider = new ConsoleEmailProvider();
const authService = new AuthService(authRepository, emailProvider);

export const authController = new AuthController(authService);
