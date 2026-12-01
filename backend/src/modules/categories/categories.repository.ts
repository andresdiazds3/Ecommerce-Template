import { prisma, type DbClient } from '../../shared/db/prisma.js';

export class CategoriesRepository {
  /** Lista categorías activas para el escaparate público (RF-02 / HU-06). */
  async findPublicActive(db: DbClient = prisma) {
    return db.category.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
      },
      orderBy: { name: 'asc' },
    });
  }

  /** Lista todas las categorías con conteo de productos asociados para el panel admin. */
  async findAllForAdmin(db: DbClient = prisma) {
    return db.category.findMany({
      include: {
        _count: {
          select: { products: true },
        },
      },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });
  }

  async findById(id: string, db: DbClient = prisma) {
    return db.category.findUnique({
      where: { id },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });
  }

  async findBySlug(slug: string, db: DbClient = prisma) {
    return db.category.findUnique({
      where: { slug },
      select: { id: true, slug: true },
    });
  }

  async create(
    data: { name: string; slug: string; description: string | null },
    db: DbClient = prisma,
  ) {
    return db.category.create({
      data: {
        name: data.name,
        slug: data.slug,
        description: data.description,
        isActive: true,
      },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });
  }

  async update(
    id: string,
    data: { name: string; slug: string; description: string | null },
    db: DbClient = prisma,
  ) {
    return db.category.update({
      where: { id },
      data,
      include: {
        _count: {
          select: { products: true },
        },
      },
    });
  }

  async updateStatus(id: string, isActive: boolean, db: DbClient = prisma) {
    return db.category.update({
      where: { id },
      data: { isActive },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });
  }

  async deleteById(id: string, db: DbClient = prisma) {
    return db.category.delete({
      where: { id },
    });
  }
}
