import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { getOrCreateBillingConfig } from '../../lib/billingConfig.js';

const patchSchema = z.object({
  pricePerDayRub: z.number().int().min(0).optional(),
  pricePerMonthRub: z.number().int().min(0).optional(),
  minDays: z.number().int().min(1).optional(),
  maxDays: z.number().int().min(1).optional(),
  minMonths: z.number().int().min(1).optional(),
  maxMonths: z.number().int().min(1).optional(),
  daysEnabled: z.boolean().optional(),
  monthsEnabled: z.boolean().optional(),
  trialEnabled: z.boolean().optional(),
  trialDurationMinutes: z.number().int().min(1).optional(),
  discount3Months: z.number().int().min(0).max(100).nullable().optional(),
  discount6Months: z.number().int().min(0).max(100).nullable().optional(),
  discount12Months: z.number().int().min(0).max(100).nullable().optional(),
  labelDays: z.string().nullable().optional(),
  labelMonths: z.string().nullable().optional(),
});

export async function adminBillingRoutes(app: FastifyInstance) {
  app.get('/', async () => {
    const config = await getOrCreateBillingConfig();

    return {
      id: config.id,
      pricePerDayRub: config.pricePerDayRub,
      pricePerMonthRub: config.pricePerMonthRub,
      minDays: config.minDays,
      maxDays: config.maxDays,
      minMonths: config.minMonths,
      maxMonths: config.maxMonths,
      daysEnabled: config.daysEnabled,
      monthsEnabled: config.monthsEnabled,
      trialEnabled: config.trialEnabled,
      trialDurationMinutes: config.trialDurationMinutes,
      discount3Months: config.discount3Months,
      discount6Months: config.discount6Months,
      discount12Months: config.discount12Months,
      labelDays: config.labelDays,
      labelMonths: config.labelMonths,
      updatedAt: config.updatedAt,
    };
  });

  app.patch('/', async (request, reply) => {
    const parsed = patchSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid input', details: parsed.error.flatten() });
    }

    const config = await getOrCreateBillingConfig();

    const updated = await prisma.billingConfig.update({
      where: { id: config.id },
      data: parsed.data,
    });

    return {
      id: updated.id,
      pricePerDayRub: updated.pricePerDayRub,
      pricePerMonthRub: updated.pricePerMonthRub,
      minDays: updated.minDays,
      maxDays: updated.maxDays,
      minMonths: updated.minMonths,
      maxMonths: updated.maxMonths,
      daysEnabled: updated.daysEnabled,
      monthsEnabled: updated.monthsEnabled,
      trialEnabled: updated.trialEnabled,
      trialDurationMinutes: updated.trialDurationMinutes,
      discount3Months: updated.discount3Months,
      discount6Months: updated.discount6Months,
      discount12Months: updated.discount12Months,
      labelDays: updated.labelDays,
      labelMonths: updated.labelMonths,
      updatedAt: updated.updatedAt,
    };
  });
}
