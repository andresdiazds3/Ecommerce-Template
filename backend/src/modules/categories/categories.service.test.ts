import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CategoriesRepository } from './categories.repository.js';
import { CategoriesService } from './categories.service.js';

function buildCategory(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'cat-1',
    name: 'Camisetas',
    slug: 'camisetas',
    description: 'Prendas básicas',
    isActive: true,
    createdAt: new Date('2026-12-01T00:00:00Z'),
    updatedAt: new Date('2026-12-01T00:00:00Z'),
    _count: { products: 0 },
    ...overrides,
  };
}

describe('CategoriesService (HU-06)', () => {
  let repo: Record<keyof CategoriesRepository, ReturnType<typeof vi.fn>>;
  let service: CategoriesService;

  beforeEach(() => {
    repo = {
      findPublicActive: vi.fn(),
      findAllForAdmin: vi.fn(),
      findById: vi.fn(),
      findBySlug: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateStatus: vi.fn(),
      deleteById: vi.fn(),
    };

    service = new CategoriesService(repo as unknown as CategoriesRepository);
  });

  it('crea categoría generando slug único automáticamente', async () => {
    const created = buildCategory({ name: 'Buzos & Hoodies', slug: 'buzos-hoodies' });
    repo.findBySlug.mockResolvedValue(null);
    repo.create.mockResolvedValue(created);

    const result = await service.create({
      name: 'Buzos & Hoodies',
      description: 'Colección invierno',
    });

    expect(result.slug).toBe('buzos-hoodies');
    expect(repo.create).toHaveBeenCalledWith({
      name: 'Buzos & Hoodies',
      slug: 'buzos-hoodies',
      description: 'Colección invierno',
    });
  });

  it('rechaza con 409 si el slug autogenerado ya existe al crear', async () => {
    repo.findBySlug.mockResolvedValue({ id: 'cat-1', slug: 'camisetas' });

    await expect(
      service.create({ name: 'Camisetas', description: '' }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('rechaza con 400 si el nombre no produce ningún slug válido', async () => {
    await expect(
      service.create({ name: '!!!', description: '' }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'BAD_REQUEST' });
  });

  it('actualiza nombre, slug y descripción permitiendo conservar su propio slug', async () => {
    const existing = buildCategory();
    const updated = buildCategory({ name: 'Camisetas Premium', slug: 'camisetas-premium' });
    repo.findById.mockResolvedValue(existing);
    repo.findBySlug.mockResolvedValue(null);
    repo.update.mockResolvedValue(updated);

    const result = await service.update('cat-1', {
      name: 'Camisetas Premium',
      description: '',
    });

    expect(result.slug).toBe('camisetas-premium');
    expect(repo.update).toHaveBeenCalledWith('cat-1', {
      name: 'Camisetas Premium',
      slug: 'camisetas-premium',
      description: null,
    });
  });

  it('rechaza actualización con 409 si el nuevo slug pertenece a otra categoría', async () => {
    repo.findById.mockResolvedValue(buildCategory({ id: 'cat-1' }));
    repo.findBySlug.mockResolvedValue({ id: 'cat-2', slug: 'accesorios' });

    await expect(
      service.update('cat-1', { name: 'Accesorios', description: '' }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });
  });

  it('desactiva y reactiva una categoría de forma limpia e idempotente', async () => {
    const active = buildCategory({ isActive: true });
    const inactive = buildCategory({ isActive: false });
    repo.findById.mockResolvedValueOnce(active).mockResolvedValueOnce(inactive);
    repo.updateStatus.mockResolvedValue(inactive);

    const deactivated = await service.updateStatus('cat-1', false);
    expect(deactivated.isActive).toBe(false);

    const sameState = await service.updateStatus('cat-1', false);
    expect(sameState.isActive).toBe(false);
    expect(repo.updateStatus).toHaveBeenCalledTimes(1);
  });

  it('bloquea borrado físico con 409 cuando existen productos asociados (HU-06)', async () => {
    repo.findById.mockResolvedValue(buildCategory({ _count: { products: 3 } }));

    await expect(service.remove('cat-1')).rejects.toMatchObject({
      statusCode: 409,
      code: 'CONFLICT',
    });
    expect(repo.deleteById).not.toHaveBeenCalled();
  });

  it('permite borrado físico cuando la categoría no tiene productos asociados', async () => {
    repo.findById.mockResolvedValue(buildCategory({ _count: { products: 0 } }));
    repo.deleteById.mockResolvedValue(undefined);

    const res = await service.remove('cat-1');
    expect(res.message).toContain('eliminada');
    expect(repo.deleteById).toHaveBeenCalledWith('cat-1');
  });

  it('lanza 404 si se intenta editar, cambiar estado o eliminar una categoría inexistente', async () => {
    repo.findById.mockResolvedValue(null);

    await expect(
      service.update('missing', { name: 'Nueva', description: '' }),
    ).rejects.toMatchObject({ statusCode: 404 });
    await expect(service.updateStatus('missing', false)).rejects.toMatchObject({
      statusCode: 404,
    });
    await expect(service.remove('missing')).rejects.toMatchObject({
      statusCode: 404,
    });
  });
});
