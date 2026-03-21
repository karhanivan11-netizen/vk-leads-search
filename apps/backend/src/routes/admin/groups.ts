import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';

const createGroupSchema = z.object({
  vkGroupId: z.union([z.string(), z.number()]),
  name: z.string().optional(),
  region: z.string().optional(),
  priority: z.number().optional(),
});

const updateGroupSchema = z.object({
  name: z.string().optional(),
  region: z.string().optional(),
  isActive: z.boolean().optional(),
  priority: z.number().optional(),
  status: z.enum(['found', 'validated', 'denied', 'inactive']).optional(),
});

export async function adminGroupsRoutes(app: FastifyInstance) {
  app.get('/', async () => {
    const groups = await prisma.group.findMany({
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
    });
    return groups.map((g) => ({
      id: g.id,
      vkGroupId: g.vkGroupId.toString(),
      name: g.name,
      region: g.region,
      isActive: g.isActive,
      status: g.status,
      lastCheckAt: g.lastCheckAt?.toISOString(),
      lastErrorCode: g.lastErrorCode,
      lastErrorMessage: g.lastErrorMessage,
      priority: g.priority,
      createdAt: g.createdAt,
    }));
  });

  app.post('/', async (request, reply) => {
    const parsed = createGroupSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid payload' });
    }

    const { vkGroupId, name, region, priority } = parsed.data;
    const raw = String(vkGroupId).toLowerCase().replace(/^public/, '').replace(/^club/, '').trim();
    const numericPart = raw.replace(/\D/g, '') || raw;
    if (!numericPart) return reply.status(400).send({ error: 'Invalid vkGroupId' });
    const groupId = BigInt(numericPart);

    const existing = await prisma.group.findUnique({
      where: { vkGroupId: groupId },
    });
    if (existing) {
      return reply.status(409).send({ error: 'Group already exists' });
    }

    const group = await prisma.group.create({
      data: {
        vkGroupId: groupId,
        name: name ?? null,
        region: region ?? null,
        priority: priority ?? 0,
      },
    });

    return {
      id: group.id,
      vkGroupId: group.vkGroupId.toString(),
      name: group.name,
      region: group.region,
      isActive: group.isActive,
      priority: group.priority,
      createdAt: group.createdAt,
    };
  });

  app.patch('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = updateGroupSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid payload' });
    }

    const group = await prisma.group.update({
      where: { id },
      data: parsed.data,
    });

    return {
      id: group.id,
      vkGroupId: group.vkGroupId.toString(),
      name: group.name,
      region: group.region,
      isActive: group.isActive,
      status: group.status,
      lastCheckAt: group.lastCheckAt?.toISOString(),
      lastErrorCode: group.lastErrorCode,
      lastErrorMessage: group.lastErrorMessage,
      priority: group.priority,
      createdAt: group.createdAt,
    };
  });
}
