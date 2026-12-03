import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import type { Role } from '../../generated/prisma/client.js';
import { AppError } from '../errors/AppError.js';
import { userLookupRepository } from '../repositories/user.repository.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  emailVerified: boolean;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthenticatedUser;
  }
}

interface JwtPayload {
  sub?: string;
  role?: Role;
}

/**
 * Middleware de autenticación JWT.
 * Valida el token Bearer y verifica en PostgreSQL que la cuenta siga activa.
 */
export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const token =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : '';

    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
    }) as JwtPayload;
    if (!decoded.sub) {
      throw AppError.unauthorized('Token inválido');
    }

    const user = await userLookupRepository.findById(decoded.sub);

    if (!user || !user.isActive) {
      throw AppError.unauthorized('Sesión inválida o cuenta desactivada');
    }

    req.user = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      emailVerified: user.emailVerified,
    };

    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }
    next(AppError.unauthorized('Token expirado o inválido'));
  }
}

/**
 * Middleware de autenticación opcional para flujos híbridos como Checkout (HU-15 / RF-08).
 *
 * - Si el comprador envía un JWT Bearer válido y su cuenta sigue activa, adjunta `req.user`
 *   para asociar `Order.userId` de inmediato.
 * - Si no envía token o el token almacenado en el navegador expiró, continúa como invitado
 *   (`req.user = undefined`) sin bloquear la conversión; el pedido igual podrá vincularse
 *   después mediante `customerEmail` verificado (HU-14).
 */
export async function optionalAuthenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  const token =
    typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';

  if (!token) {
    next();
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
    }) as JwtPayload;

    if (!decoded.sub) {
      next();
      return;
    }

    const user = await userLookupRepository.findById(decoded.sub);
    if (user && user.isActive) {
      req.user = {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        emailVerified: user.emailVerified,
      };
    }
  } catch {
    // Token expirado o inválido: degradación limpia a Guest Checkout sin abortar la compra
  }

  next();
}
