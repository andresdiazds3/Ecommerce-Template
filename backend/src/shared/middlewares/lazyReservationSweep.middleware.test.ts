import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { createLazyReservationSweepMiddleware } from './lazyReservationSweep.middleware.js';

describe('lazyReservationSweep.middleware', () => {
  it('ejecuta el barrido en la primera petición y respeta el throttle en peticiones cercanas', async () => {
    let fakeNow = 10_000;
    const sweepFn = vi.fn().mockResolvedValue(0);
    const middleware = createLazyReservationSweepMiddleware(
      sweepFn,
      120_000,
      () => fakeNow,
    );
    const next = vi.fn() as unknown as NextFunction;

    middleware({} as Request, {} as Response, next);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(sweepFn).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledTimes(1);

    // Petición 30s después: dentro de la ventana de throttle -> no vuelve a correr
    fakeNow += 30_000;
    middleware({} as Request, {} as Response, next);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(sweepFn).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledTimes(2);

    // Petición 120s después: vuelve a disparar
    fakeNow += 120_000;
    middleware({} as Request, {} as Response, next);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(sweepFn).toHaveBeenCalledTimes(2);
    expect(next).toHaveBeenCalledTimes(3);
  });

  it('evita barridos concurrentes mientras hay uno en vuelo y no rompe next() si falla', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    let rejectPending: ((reason?: unknown) => void) | undefined;
    const sweepFn = vi.fn().mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          rejectPending = reject;
        }),
    );

    const middleware = createLazyReservationSweepMiddleware(
      sweepFn,
      0,
      () => 1_000,
    );
    const next = vi.fn() as unknown as NextFunction;

    middleware({} as Request, {} as Response, next);
    middleware({} as Request, {} as Response, next);

    expect(sweepFn).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledTimes(2);

    rejectPending?.(new Error('DB temporarily unavailable'));
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(errorSpy).toHaveBeenCalledTimes(1);
    errorSpy.mockRestore();
  });
});
