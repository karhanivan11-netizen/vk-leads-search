import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '../../lib/prisma.js';
import {
  setAdminSession,
  getAdminSession,
  clearAdminSession,
} from '../../lib/session.js';

const loginSchema = z.object({
  login: z.string().min(1),
  password: z.string().min(1),
});

export async function adminAuthRoutes(app: FastifyInstance) {
  app.post('/login', async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid payload' });
    }

    const { login, password } = parsed.data;

    const admin = await prisma.adminUser.findUnique({
      where: { login },
    });

    if (!admin || !admin.isActive) {
      return reply.status(401).send({ error: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, admin.passwordHash);
    if (!valid) {
      return reply.status(401).send({ error: 'Invalid credentials' });
    }

    await prisma.adminUser.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date() },
    });

    setAdminSession(reply, admin.id);

    return {
      success: true,
      admin: { id: admin.id, login: admin.login },
    };
  });

  app.post('/logout', async (_, reply) => {
    clearAdminSession(reply);
    return { success: true };
  });

  app.get('/me', async (request, reply) => {
    const adminId = getAdminSession(request);
    if (!adminId) {
      return { authenticated: false, admin: null };
    }

    const admin = await prisma.adminUser.findUnique({
      where: { id: adminId },
    });

    if (!admin || !admin.isActive) {
      clearAdminSession(reply);
      return { authenticated: false, admin: null };
    }

    return {
      authenticated: true,
      admin: { id: admin.id, login: admin.login },
    };
  });
}
