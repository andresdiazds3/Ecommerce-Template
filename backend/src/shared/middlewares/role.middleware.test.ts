import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../errors/AppError.js';
import { requireRole, requireVerifiedEmail } from './role.middleware.js';

function createReq(user?: Request['user']): Request {
  return { user } as Request;
}

const dummyRes = {} as Response;

describe('role & verification middlewares (RBAC)', () => {
  it('requireRole("ADMIN") permite el paso a un usuario ADMIN', () => {
    const next = vi.fn();
    const middleware = requireRole('ADMIN');

    middleware(
      createReq({
        id: 'u1',
        email: 'admin@horizon.co',
        fullName: 'Admin',
        role: 'ADMIN',
        emailVerified: true,
      }),
      dummyRes,
      next,
    );

    expect(next).toHaveBeenCalledWith();
  });

  it('requireRole("ADMIN") bloquea con 403 a un CUSTOMER', () => {
    const next = vi.fn();
    const middleware = requireRole('ADMIN');

    middleware(
      createReq({
        id: 'u2',
        email: 'cliente@correo.co',
        fullName: 'Cliente',
        role: 'CUSTOMER',
        emailVerified: true,
      }),
      dummyRes,
      next,
    );

    const err = next.mock.calls[0]?.[0];
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).statusCode).toBe(403);
  });

  it('requireRole bloquea con 401 si no existe req.user', () => {
    const next = vi.fn();
    requireRole('ADMIN')(createReq(undefined), dummyRes, next);

    const err = next.mock.calls[0]?.[0];
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).statusCode).toBe(401);
  });

  it('requireVerifiedEmail permite el paso cuando emailVerified es true', () => {
    const next = vi.fn();
    requireVerifiedEmail(
      createReq({
        id: 'u2',
        email: 'cliente@correo.co',
        fullName: 'Cliente',
        role: 'CUSTOMER',
        emailVerified: true,
      }),
      dummyRes,
      next,
    );

    expect(next).toHaveBeenCalledWith();
  });

  it('requireVerifiedEmail bloquea con 403 cuando emailVerified es false', () => {
    const next = vi.fn();
    requireVerifiedEmail(
      createReq({
        id: 'u2',
        email: 'cliente@correo.co',
        fullName: 'Cliente',
        role: 'CUSTOMER',
        emailVerified: false,
      }),
      dummyRes,
      next,
    );

    const err = next.mock.calls[0]?.[0];
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).statusCode).toBe(403);
  });
});
