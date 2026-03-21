import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { setUserSession } from '../lib/session.js';
import { verifyVkSign } from '../lib/vkAuth.js';

const isDevBypass =
  process.env.NODE_ENV === 'development' && process.env.VK_AUTH_BYPASS === 'true';

const authBodySchema = z.object({
  vk_user_id: z.number(),
  vk_access_token_settings: z.array(z.string()).optional(),
  vk_app_id: z.number(),
  sign: z.string(),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  photo_200: z.string().optional(),
  launch_params: z.string().optional(),
  vk_params: z.record(z.string()).optional(),
});

export async function authRoutes(app: FastifyInstance) {
  app.post('/login', async (request, reply) => {
    const parsed = authBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid payload', details: parsed.error.flatten() });
    }

    const { vk_user_id, first_name, last_name, photo_200, launch_params, vk_params } =
      parsed.data;

    if (!isDevBypass) {
      const secretKey = process.env.VK_SECRET_KEY;
      if (!secretKey) {
        return reply.status(500).send({ error: 'VK_SECRET_KEY not configured' });
      }

      const paramsToVerify = launch_params ?? (vk_params as Record<string, string> | undefined);
      if (!paramsToVerify) {
        return reply.status(400).send({ error: 'launch_params or vk_params required' });
      }

      if (!verifyVkSign(paramsToVerify, secretKey)) {
        return reply.status(401).send({ error: 'INVALID_VK_AUTH' });
      }
    }

    const user = await prisma.user.upsert({
      where: { vkUserId: vk_user_id },
      create: {
        vkUserId: vk_user_id,
        firstName: first_name,
        lastName: last_name,
        photoUrl: photo_200,
      },
      update: {
        firstName: first_name,
        lastName: last_name,
        photoUrl: photo_200,
      },
    });

    setUserSession(reply, user.id);

    return { user: { id: user.id, vkUserId: user.vkUserId } };
  });

  app.get('/me', async (request, reply) => {
    const userId = (request as { userId?: string }).userId;
    if (!userId) return reply.status(401).send({ error: 'Unauthorized' });

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        subscriptions: {
          where: { isActive: true, expiresAt: { gt: new Date() } },
          include: { plan: true },
          take: 1,
          orderBy: { expiresAt: 'desc' },
        },
      },
    });

    if (!user) return reply.status(404).send({ error: 'User not found' });

    return {
      user: {
        id: user.id,
        vkUserId: user.vkUserId,
        firstName: user.firstName,
        lastName: user.lastName,
        photoUrl: user.photoUrl,
        trialUsedAt: user.trialUsedAt,
        subscription: user.subscriptions[0] ?? null,
      },
    };
  });

  app.get('/session', async (request, reply) => {
    const req = request as { adminId?: string; userId?: string };
    if (req.adminId) {
      const admin = await prisma.adminUser.findUnique({
        where: { id: req.adminId },
      });
      if (admin?.isActive) {
        return {
          type: 'admin' as const,
          admin: { id: admin.id, login: admin.login },
          user: null,
        };
      }
    }

    if (req.userId) {
      const user = await prisma.user.findUnique({
        where: { id: req.userId },
      });
      if (user) {
        return {
          type: 'user' as const,
          admin: null,
          user: { id: user.id, vkUserId: user.vkUserId },
        };
      }
    }

    return { type: 'none' as const, admin: null, user: null };
  });
}
