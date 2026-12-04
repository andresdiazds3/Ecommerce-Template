import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import { Pool } from 'pg';
import { PrismaClient, Role } from '../src/generated/prisma/client.js';

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) {
  throw new Error('DATABASE_URL es obligatorio para ejecutar el seed.');
}

const pool = new Pool({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

/**
 * Seed inicial idempotente (puede ejecutarse varias veces sin duplicar registros):
 * 1. Crea el primer administrador desde variables de entorno (RF-16 / HU-05).
 * 2. Crea categorías, productos y variantes de referencia en COP.
 */
async function main(): Promise<void> {
  const adminEmail = (
    process.env['SEED_ADMIN_EMAIL'] ?? 'admin@horizoncommerce.co'
  )
    .trim()
    .toLowerCase();
  const adminPassword = process.env['SEED_ADMIN_PASSWORD'] ?? 'Admin123456!';
  const adminName = process.env['SEED_ADMIN_NAME'] ?? 'Administrador Principal';

  const passwordHash = await bcrypt.hash(adminPassword, 12);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      passwordHash,
      fullName: adminName,
      role: Role.ADMIN,
      emailVerified: true,
      isActive: true,
    },
  });

  console.log(`[SEED] Admin verificado: ${admin.email}`);

  await prisma.storeSettings.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      storeName: process.env['STORE_NAME'] ?? 'Horizon Commerce',
      originCity: 'Medellín',
    },
  });
  console.log('[SEED] Configuración inicial de tienda verificada.');

  const camisetas = await prisma.category.upsert({
    where: { slug: 'camisetas' },
    update: {},
    create: {
      name: 'Camisetas',
      slug: 'camisetas',
      description: 'Camisetas esenciales de algodón premium.',
      isActive: true,
    },
  });

  const accesorios = await prisma.category.upsert({
    where: { slug: 'accesorios' },
    update: {},
    create: {
      name: 'Accesorios',
      slug: 'accesorios',
      description: 'Complementos diarios para tu estilo.',
      isActive: true,
    },
  });

  const camisetaBase = await prisma.product.upsert({
    where: { slug: 'camiseta-esencial-algodon' },
    update: {},
    create: {
      categoryId: camisetas.id,
      name: 'Camiseta Esencial Algodón',
      slug: 'camiseta-esencial-algodon',
      description: 'Camiseta de corte regular 100% algodón peinado de 220 g.',
      basePrice: 85000,
      discountPercent: 15,
      salePrice: 72250,
      isOnSale: true,
      isActive: true,
    },
  });

  const gorraBase = await prisma.product.upsert({
    where: { slug: 'gorra-clasica-horizon' },
    update: {},
    create: {
      categoryId: accesorios.id,
      name: 'Gorra Clásica Horizon',
      slug: 'gorra-clasica-horizon',
      description: 'Gorra estructurada con ajuste metálico trasero.',
      basePrice: 65000,
      isOnSale: false,
      isActive: true,
    },
  });

  const demoVariants = [
    {
      productId: camisetaBase.id,
      sku: 'CAM-NEG-M',
      color: 'Negro',
      size: 'M',
      label: 'Negro / M',
      stock: 15,
    },
    {
      productId: camisetaBase.id,
      sku: 'CAM-NEG-L',
      color: 'Negro',
      size: 'L',
      label: 'Negro / L',
      stock: 10,
    },
    {
      productId: camisetaBase.id,
      sku: 'CAM-BLA-M',
      color: 'Blanco',
      size: 'M',
      label: 'Blanco / M',
      stock: 12,
    },
    {
      productId: gorraBase.id,
      sku: 'GOR-NEG-U',
      color: 'Negro',
      size: 'Única',
      label: 'Negro / Talla Única',
      stock: 20,
    },
  ];

  for (const variant of demoVariants) {
    await prisma.productVariant.upsert({
      where: { sku: variant.sku },
      update: {},
      create: variant,
    });
  }

  console.log('[SEED] Categorías, productos y variantes demo cargados.');
}

main()
  .catch((error) => {
    console.error('[SEED ERROR]', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
