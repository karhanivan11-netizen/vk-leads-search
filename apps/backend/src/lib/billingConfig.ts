import { prisma } from './prisma.js';

const DEFAULT_CONFIG = {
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
  discount3Months: null as number | null,
  discount6Months: null as number | null,
  discount12Months: null as number | null,
  labelDays: 'Дни',
  labelMonths: 'Месяцы',
};

export async function getOrCreateBillingConfig() {
  let config = await prisma.billingConfig.findFirst();
  if (!config) {
    config = await prisma.billingConfig.create({
      data: DEFAULT_CONFIG,
    });
  }
  return config;
}
