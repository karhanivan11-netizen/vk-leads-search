import type { FastifyInstance } from 'fastify';
import { adminGuard } from '../../lib/adminGuard.js';
import { adminAuthRoutes } from './auth.js';
import { adminDashboardRoutes } from './dashboard.js';
import { adminGroupsRoutes } from './groups.js';
import { adminUsersRoutes } from './users.js';
import { adminLeadsRoutes } from './leads.js';
import { adminBillingRoutes } from './billing.js';
import { adminServiceCandidatesRoutes } from './serviceCandidates.js';
import { adminWorkerRoutes } from './worker.js';

export async function adminRoutes(app: FastifyInstance) {
  app.register(adminAuthRoutes, { prefix: '/auth' });

  app.addHook('preHandler', async (request, reply) => {
    const path = request.url.split('?')[0];
    if (/\/auth\/(login|logout|me)$/.test(path)) {
      return;
    }
    await adminGuard(request, reply);
  });

  app.register(adminDashboardRoutes, { prefix: '/dashboard' });
  app.register(adminGroupsRoutes, { prefix: '/groups' });
  app.register(adminUsersRoutes, { prefix: '/users' });
  app.register(adminLeadsRoutes, { prefix: '/leads' });
  app.register(adminBillingRoutes, { prefix: '/billing' });
  app.register(adminServiceCandidatesRoutes, { prefix: '/service-candidates' });
  app.register(adminWorkerRoutes, { prefix: '/worker' });
}
