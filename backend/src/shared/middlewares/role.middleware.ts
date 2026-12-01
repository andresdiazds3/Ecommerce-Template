import type { NextFunction, Request, Response } from 'express';
import type { Role } from '../../generated/prisma/client.js';
import { AppError } from '../errors/AppError.js';

/**
 * Middleware RBAC que restringe el acceso únicamente a los roles indicados.
 */
export function requireRole(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(AppError.unauthorized('Autenticación requerida'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(AppError.forbidden('No tienes permisos para realizar esta acción'));
      return;
    }

    next();
  };
}

/**
 * Exige que el usuario autenticado haya verificado la titularidad de su correo (RF-07 / RF-09).
 */
export function requireVerifiedEmail(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    next(AppError.unauthorized('Autenticación requerida'));
    return;
  }

  if (!req.user.emailVerified) {
    next(
      AppError.forbidden(
        'Debes verificar tu correo electrónico para acceder a este recurso',
      ),
    );
    return;
  }

  next();
}
