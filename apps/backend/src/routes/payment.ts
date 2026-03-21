import type { FastifyInstance } from 'fastify';
import { prisma } from '../lib/prisma.js';

export async function paymentRoutes(app: FastifyInstance) {
  app.post('/webhook', async (request, reply) => {
    const body = request.body as {
      type?: string;
      event?: string;
      object?: { id?: string; status?: string; metadata?: { paymentId?: string } };
    };

    // YooKassa webhook: payment.succeeded
    if (body.event === 'payment.succeeded' || body.type === 'notification') {
      const paymentId = body.object?.metadata?.paymentId ?? body.object?.id;
      if (!paymentId) return reply.status(400).send({ error: 'Missing payment id' });

      const payment = await prisma.payment.findFirst({
        where: {
          OR: [{ id: paymentId }, { yookassaPaymentId: paymentId }],
        },
        include: { user: true, plan: true },
      });

      if (!payment) return reply.status(404).send({ error: 'Payment not found' });
      if (payment.status === 'succeeded') return reply.send({ ok: true });

      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + payment.plan.durationDays);

      await prisma.$transaction([
        prisma.payment.update({
          where: { id: payment.id },
          data: { status: 'succeeded', yookassaPaymentId: body.object?.id },
        }),
        prisma.subscription.create({
          data: {
            userId: payment.userId,
            planId: payment.planId,
            startsAt: new Date(),
            expiresAt,
          },
        }),
      ]);
    }

    return reply.send({ ok: true });
  });
}
