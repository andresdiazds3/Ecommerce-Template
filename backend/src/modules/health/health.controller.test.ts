import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { createHealthController } from './health.controller.js';

function createMockResponse() {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  return {
    res: { status } as unknown as Response,
    status,
    json,
  };
}

describe('health.controller', () => {
  it('responde 200 ok cuando PostgreSQL responde correctamente', async () => {
    const checkDatabase = vi.fn().mockResolvedValue(undefined);
    const getHealth = createHealthController(checkDatabase);
    const { res, status, json } = createMockResponse();

    await getHealth({} as Request, res);

    expect(checkDatabase).toHaveBeenCalledTimes(1);
    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'ok',
        database: 'up',
        service: 'horizon-commerce-api',
      }),
    );
  });

  it('responde 503 degraded sin filtrar detalles cuando PostgreSQL falla', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const checkDatabase = vi
      .fn()
      .mockRejectedValue(new Error('connect ECONNREFUSED 127.0.0.1:5433'));
    const getHealth = createHealthController(checkDatabase);
    const { res, status, json } = createMockResponse();

    await getHealth({} as Request, res);

    expect(status).toHaveBeenCalledWith(503);
    const payload = json.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(payload).toMatchObject({
      status: 'degraded',
      database: 'down',
      service: 'horizon-commerce-api',
    });
    expect(JSON.stringify(payload)).not.toContain('ECONNREFUSED');
    errorSpy.mockRestore();
  });
});
