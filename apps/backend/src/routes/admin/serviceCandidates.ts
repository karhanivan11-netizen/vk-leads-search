import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';

export async function adminServiceCandidatesRoutes(app: FastifyInstance) {
  app.get('/services', async () => {
    const services = await prisma.service.findMany({
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    });
    return { items: services };
  });

  app.get('/', async (request, reply) => {
    const { page = '1', limit = '20', sort = 'occurrences' } = request.query as {
      page?: string;
      limit?: string;
      sort?: 'occurrences' | 'updatedAt';
    };
    const skip = (Math.max(1, parseInt(page, 10)) - 1) * Math.min(50, Math.max(1, parseInt(limit, 10)));
    const take = Math.min(50, Math.max(1, parseInt(limit, 10)));

    const orderBy = sort === 'updatedAt' ? { updatedAt: 'desc' as const } : { occurrences: 'desc' as const };

    const [items, total] = await Promise.all([
      prisma.serviceCandidate.findMany({
        where: { status: 'pending' },
        include: { mappedService: true },
        orderBy,
        skip,
        take,
      }),
      prisma.serviceCandidate.count({ where: { status: 'pending' } }),
    ]);

    return {
      items: items.map((c) => ({
        id: c.id,
        normalizedValue: c.normalizedValue,
        occurrences: c.occurrences,
        demandOccurrences: c.demandOccurrences,
        sourceCount: c.sourceCount,
        sourceDays: c.sourceDays,
        status: c.status,
        rawExamples: c.rawExamples,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        mappedService: c.mappedService ? { id: c.mappedService.id, name: c.mappedService.name } : null,
      })),
      total,
      page: parseInt(page, 10) || 1,
      limit: take,
    };
  });

  app.post('/:id/approve', async (request, reply) => {
    const { id } = request.params as { id: string };
    const candidate = await prisma.serviceCandidate.findUnique({ where: { id } });
    if (!candidate) return reply.status(404).send({ error: 'Candidate not found' });
    if (candidate.status !== 'pending') return reply.status(400).send({ error: 'Candidate already processed' });

    const existing = await prisma.service.findUnique({ where: { name: candidate.normalizedValue } });
    if (existing) {
      await prisma.serviceCandidate.update({
        where: { id },
        data: { status: 'mapped', mappedServiceId: existing.id },
      });
      return { service: { id: existing.id, name: existing.name }, action: 'mapped' };
    }

    const service = await prisma.service.create({
      data: { name: candidate.normalizedValue },
    });
    await prisma.serviceSynonym.create({
      data: { serviceId: service.id, value: candidate.normalizedValue },
    });
    await prisma.serviceCandidate.update({
      where: { id },
      data: { status: 'approved', mappedServiceId: service.id },
    });

    return { service: { id: service.id, name: service.name }, action: 'approved' };
  });

  app.post('/:id/reject', async (request, reply) => {
    const { id } = request.params as { id: string };
    const candidate = await prisma.serviceCandidate.findUnique({ where: { id } });
    if (!candidate) return reply.status(404).send({ error: 'Candidate not found' });
    if (candidate.status !== 'pending') return reply.status(400).send({ error: 'Candidate already processed' });

    await prisma.serviceCandidate.update({
      where: { id },
      data: { status: 'rejected' },
    });
    return { success: true };
  });

  const mapBodySchema = z.object({ serviceId: z.string().min(1) });
  app.post('/:id/map', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = mapBodySchema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: 'Invalid body', details: parsed.error.flatten() });

    const { serviceId } = parsed.data;
    const candidate = await prisma.serviceCandidate.findUnique({ where: { id } });
    if (!candidate) return reply.status(404).send({ error: 'Candidate not found' });
    if (candidate.status !== 'pending') return reply.status(400).send({ error: 'Candidate already processed' });

    const service = await prisma.service.findUnique({ where: { id: serviceId } });
    if (!service) return reply.status(404).send({ error: 'Service not found' });

    const existingSynonym = await prisma.serviceSynonym.findFirst({
      where: { serviceId, value: candidate.normalizedValue },
    });
    if (!existingSynonym) {
      await prisma.serviceSynonym.create({
        data: { serviceId, value: candidate.normalizedValue },
      });
    }

    await prisma.serviceCandidate.update({
      where: { id },
      data: { status: 'mapped', mappedServiceId: serviceId },
    });

    return { service: { id: service.id, name: service.name }, action: 'mapped' };
  });
}
