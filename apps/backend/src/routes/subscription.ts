import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { canAccessLeads } from '../lib/access.js';
import { calculateSubscription } from '../lib/billing.js';
import { getOrCreateBillingConfig } from '../lib/billingConfig.js';

export async function subscriptionRoutes(app: FastifyInstance) {

  app.get('/config', async () => {
    const config = await getOrCreateBillingConfig();
    return {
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
      labelDays: config.labelDays ?? 'Дни',
      labelMonths: config.labelMonths ?? 'Месяцы',
    };
  });

  app.get('/status', async (request, reply) => {
    const userId = (request as { userId?: string }).userId;
    if (!userId) return reply.status(401).send({ error: 'Unauthorized' });

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { trialEndsAt: true, accessEndsAt: true, tariff: true, trialUsedAt: true },
    });

    if (!user) return reply.status(404).send({ error: 'User not found' });

    const hasAccess = canAccessLeads(user);
    const trialUsed = !!user.trialUsedAt;

    return {
      hasAccess,
      trialUsed,
      trialEndsAt: user.trialEndsAt?.toISOString() ?? null,
      accessEndsAt: user.accessEndsAt?.toISOString() ?? null,
      tariff: user.tariff ?? null,
    };
  });

  app.post('/calculate', async (request, reply) => {
    const schema = z.object({
      unit: z.enum(['day', 'month']),
      quantity: z.number().int().positive(),
    });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid input', details: parsed.error.flatten() });
    }

    const config = await getOrCreateBillingConfig();
    try {
      const result = calculateSubscription(config, parsed.data.unit, parsed.data.quantity);
      return result;
    } catch (e) {
      return reply.status(400).send({ error: (e as Error).message });
    }
  });

  app.post('/start-trial', async (request, reply) => {
    const userId = (request as { userId?: string }).userId;
    if (!userId) return reply.status(401).send({ error: 'Unauthorized' });

    const config = await getOrCreateBillingConfig();
    if (!config.trialEnabled) {
      return reply.status(400).send({ error: 'Trial is disabled' });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return reply.status(404).send({ error: 'User not found' });
    if (user.trialUsedAt) {
      return reply.status(400).send({ error: 'Trial already used' });
    }

    const trialEndsAt = new Date();
    trialEndsAt.setMinutes(trialEndsAt.getMinutes() + config.trialDurationMinutes);

    await prisma.user.update({
      where: { id: userId },
      data: {
        trialUsedAt: new Date(),
        trialEndsAt,
        tariff: 'trial',
      },
    });

    return { success: true, trialEndsAt: trialEndsAt.toISOString() };
  });

  app.post('/activate', async (request, reply) => {
    const userId = (request as { userId?: string }).userId;
    if (!userId) return reply.status(401).send({ error: 'Unauthorized' });

    const schema = z.object({
      unit: z.enum(['day', 'month']),
      quantity: z.number().int().positive(),
    });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid input', details: parsed.error.flatten() });
    }

    const config = await getOrCreateBillingConfig();
    let result: { amountRub: number; grantedDays: number };
    try {
      result = calculateSubscription(config, parsed.data.unit, parsed.data.quantity);
    } catch (e) {
      return reply.status(400).send({ error: (e as Error).message });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return reply.status(404).send({ error: 'User not found' });

    const now = new Date();
    const baseDate =
      user.accessEndsAt && user.accessEndsAt > now ? user.accessEndsAt : now;

    const startsAt = new Date(baseDate);
    const endsAt = new Date(baseDate);
    endsAt.setDate(endsAt.getDate() + result.grantedDays);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: {
          accessEndsAt: endsAt,
          tariff: `${parsed.data.unit}.${parsed.data.quantity}`,
        },
      }),
      prisma.subscriptionPurchase.create({
        data: {
          userId,
          unit: parsed.data.unit,
          quantity: parsed.data.quantity,
          amountRub: result.amountRub,
          grantedDays: result.grantedDays,
          startsAt,
          endsAt,
        },
      }),
    ]);

    return { success: true, accessEndsAt: endsAt.toISOString() };
  });

  app.get('/plans', async () => {
    const plans = await prisma.plan.findMany({
      where: { type: { in: ['paid_3d', 'paid_30d'] } },
      orderBy: { durationDays: 'asc' },
    });
    return { plans };
  });

  app.post('/create-payment', async (request, reply) => {
    const userId = (request as { userId?: string }).userId;
    if (!userId) return reply.status(401).send({ error: 'Unauthorized' });

    const body = request.body as { planType?: string };
    const planType = body.planType === 'paid_30d' ? 'paid_30d' : 'paid_3d';

    const plan = await prisma.plan.findFirst({ where: { type: planType } });
    if (!plan || !plan.price) {
      return reply.status(400).send({ error: 'Invalid plan' });
    }

    const payment = await prisma.payment.create({
      data: {
        userId,
        planId: plan.id,
        amount: plan.price,
        status: 'pending',
      },
    });

    return {
      paymentId: payment.id,
      amount: payment.amount,
      confirmationUrl: `https://yookassa.example/pay/${payment.id}`,
    };
  });
}
