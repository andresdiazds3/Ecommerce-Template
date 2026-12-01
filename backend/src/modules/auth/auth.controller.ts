import type { Request, Response } from 'express';
import type { AuthService } from './auth.service.js';

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.register(req.body);
    res.status(201).json({ success: true, data: result });
  };

  verifyEmail = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.verifyEmail(req.body);
    res.status(200).json({ success: true, data: result });
  };

  resendCode = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.resendVerificationCode(req.body);
    res.status(200).json({ success: true, data: result });
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.login(req.body);
    res.status(200).json({ success: true, data: result });
  };

  me = async (req: Request, res: Response): Promise<void> => {
    res.status(200).json({ success: true, data: { user: req.user } });
  };

  forgotPassword = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.forgotPassword(req.body);
    res.status(200).json({ success: true, data: result });
  };

  resetPassword = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.resetPassword(req.body);
    res.status(200).json({ success: true, data: result });
  };
}
