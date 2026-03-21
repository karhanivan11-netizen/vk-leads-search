import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const adminLogin = process.env.ADMIN_LOGIN ?? 'admin';
  const adminPassword = process.env.ADMIN_PASSWORD ?? 'change_me_now';

  const existingAdmin = await prisma.adminUser.findUnique({
    where: { login: adminLogin },
  });

  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    await prisma.adminUser.create({
      data: { login: adminLogin, passwordHash },
    });
    console.log('Admin user created');
  }

  const plans = [
    { type: 'trial', durationDays: 0, price: null, name: 'Пробный' },
    { type: 'paid_3d', durationDays: 3, price: 9900, name: '3 дня' },
    { type: 'paid_30d', durationDays: 30, price: 29900, name: '30 дней' },
  ];

  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { type: plan.type },
      create: plan,
      update: { price: plan.price, name: plan.name, durationDays: plan.durationDays },
    });
  }

  const billingConfig = await prisma.billingConfig.findFirst();
  if (!billingConfig) {
    await prisma.billingConfig.create({
      data: {
        pricePerDayRub: 49,
        pricePerMonthRub: 990,
        minDays: 1,
        maxDays: 30,
        minMonths: 1,
        maxMonths: 12,
        daysEnabled: true,
        monthsEnabled: true,
        trialEnabled: true,
        trialDurationMinutes: 60,
        labelDays: 'Дни',
        labelMonths: 'Месяцы',
      },
    });
    console.log('BillingConfig created');
  }

  const groupCount = await prisma.group.count();
  if (groupCount === 0) {
    await prisma.group.createMany({
      data: [
        { vkGroupId: BigInt(32998640), name: 'Подслушано Мурино', region: 'ЛО', isActive: false },
        { vkGroupId: BigInt(26833977), name: 'Подслушано СПб', region: 'СПб', isActive: false },
      ],
    });
    console.log('Sample groups created (isActive=false: wall disabled via VK API). Add working groups in /admin/groups');
  }
  // Deactivate groups known to return VK API error 15 (wall is disabled)
  const deactivated = await prisma.group.updateMany({
    where: { vkGroupId: { in: [BigInt(32998640), BigInt(26833977)] } },
    data: { isActive: false },
  });
  if (deactivated.count > 0) {
    console.log(`Deactivated ${deactivated.count} group(s) with wall disabled (VK error 15)`);
  }

  console.log('Seed completed');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
