import { PrismaClient, Role, MovementType } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { normalizePhone } from '../src/common/phone';

const prisma = new PrismaClient();

async function main() {
  const adminPhone = normalizePhone(process.env.SEED_SUPER_ADMIN_PHONE ?? '0700000000');
  const adminPassword = process.env.SEED_SUPER_ADMIN_PASSWORD ?? 'admin1234';

  // Super admin (you)
  await prisma.user.upsert({
    where: { phone: adminPhone },
    update: {},
    create: {
      name: 'Super Admin',
      phone: adminPhone,
      passwordHash: await bcrypt.hash(adminPassword, 10),
      role: Role.SUPER_ADMIN,
    },
  });

  // Demo butchery
  let business = await prisma.business.findFirst({ where: { name: 'Demo Butchery' } });
  if (!business) {
    business = await prisma.business.create({ data: { name: 'Demo Butchery' } });
  }

  const ownerPhone = normalizePhone('0711111111');
  const employeePhone = normalizePhone('0722222222');

  const owner = await prisma.user.upsert({
    where: { phone: ownerPhone },
    update: {},
    create: {
      businessId: business.id,
      name: 'Demo Owner',
      phone: ownerPhone,
      passwordHash: await bcrypt.hash('owner1234', 10),
      role: Role.OWNER,
    },
  });

  await prisma.user.upsert({
    where: { phone: employeePhone },
    update: {},
    create: {
      businessId: business.id,
      name: 'Demo Cashier',
      phone: employeePhone,
      passwordHash: await bcrypt.hash('cashier1234', 10),
      role: Role.EMPLOYEE,
    },
  });

  // Products (price per kg in KES) with some opening stock
  const products = [
    { name: 'Beef', pricePerKg: 700, openingKg: 50 },
    { name: 'Goat Meat', pricePerKg: 800, openingKg: 20 },
    { name: 'Chicken', pricePerKg: 550, openingKg: 30 },
    { name: 'Tilapia', pricePerKg: 450, openingKg: 25 },
  ];

  for (const p of products) {
    const product = await prisma.product.upsert({
      where: { businessId_name: { businessId: business.id, name: p.name } },
      update: {},
      create: { businessId: business.id, name: p.name, pricePerKg: p.pricePerKg },
    });
    const existing = await prisma.stockMovement.count({ where: { productId: product.id } });
    if (existing === 0) {
      await prisma.stockMovement.create({
        data: {
          businessId: business.id,
          productId: product.id,
          type: MovementType.OPENING,
          kg: p.openingKg,
          note: 'Seed opening stock',
          createdById: owner.id,
        },
      });
    }
  }

  console.log('Seed complete.');
  console.log(`  Super admin : ${adminPhone} / ${adminPassword}`);
  console.log(`  Owner       : ${ownerPhone} / owner1234   (Demo Butchery)`);
  console.log(`  Cashier     : ${employeePhone} / cashier1234 (Demo Butchery)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
