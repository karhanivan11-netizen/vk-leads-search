import type { FastifyRequest, FastifyReply } from 'fastify';
import { getAdminSession, getUserSession } from './session.js';

declare module 'fastify' {
  interface FastifyRequest {
    userId?: string;
    adminId?: string;
  }
}

export async function authHook(request: FastifyRequest) {
  const adminId = getAdminSession(request);
  if (adminId) {
    request.adminId = adminId;
    return;
  }

  const userIdFromCookie = getUserSession(request);
  const userIdFromHeader = request.headers['x-user-id'] as string | undefined;
  const userId = userIdFromCookie ?? userIdFromHeader;
  if (userId) {
    request.userId = userId;
  }
}
