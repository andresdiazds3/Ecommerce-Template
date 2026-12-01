import type { Request, Response } from 'express';
import type { AdminUsersService } from './admin-users.service.js';

export class AdminUsersController {
  constructor(private readonly adminUsersService: AdminUsersService) {}

  list = async (_req: Request, res: Response): Promise<void> => {
    const admins = await this.adminUsersService.listAdmins();
    res.status(200).json({ success: true, data: { admins } });
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const result = await this.adminUsersService.createAdmin(req.body);
    res
      .status(result.promoted ? 200 : 201)
      .json({ success: true, data: result });
  };

  updateStatus = async (req: Request, res: Response): Promise<void> => {
    const targetAdminId = String(req.params['id']);
    const actingAdminId = req.user!.id;
    const { isActive } = req.body as { isActive: boolean };

    const admin = await this.adminUsersService.updateAdminStatus(
      targetAdminId,
      isActive,
      actingAdminId,
    );

    res.status(200).json({ success: true, data: { admin } });
  };
}
