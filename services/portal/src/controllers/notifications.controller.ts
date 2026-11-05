import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { requireAuth } from '../common/auth.js';
import { errorResponses, IdParams, secured } from '../schemas/common.schema.js';
import {
  NotificationsQuery,
  NotificationListResponse,
  NotificationResponse,
  ReadAllResponse,
  UnreadCountResponse,
} from '../schemas/notifications.schema.js';
import type { NotificationsService } from '../services/notifications.service.js';

export function notificationsController(service: NotificationsService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'listNotifications',
          tags: ['notifications'],
          summary: 'My inbox, newest first',
          ...secured,
          querystring: NotificationsQuery,
          response: { 200: NotificationListResponse, ...errorResponses(400, 401) },
        },
      },
      async (request) => service.list(request.user.sub, request.query),
    );

    app.get(
      '/unread-count',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'getUnreadNotificationCount',
          tags: ['notifications'],
          summary: 'My unread count',
          ...secured,
          response: { 200: UnreadCountResponse, ...errorResponses(401) },
        },
      },
      async (request) => ({ count: await service.unreadCount(request.user.sub) }),
    );

    app.post(
      '/read-all',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'markAllNotificationsRead',
          tags: ['notifications'],
          summary: 'Mark all of mine read',
          ...secured,
          response: { 200: ReadAllResponse, ...errorResponses(401) },
        },
      },
      async (request) => service.markAllRead(request.user.sub),
    );

    app.post(
      '/:id/read',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'markNotificationRead',
          tags: ['notifications'],
          summary: 'Mark one of mine read',
          ...secured,
          params: IdParams,
          response: { 200: NotificationResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => service.markRead(request.user.sub, request.params.id),
    );
  };
}
