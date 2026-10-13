import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import { requireAuth } from '../common/auth.js'
import { errorResponses, IdParams } from '../schemas/common.schema.js'
import {
  NotificationListQuery,
  NotificationListResponse,
  NotificationResponse,
  ReadAllResponse,
  UnreadCountResponse,
} from '../schemas/notifications.schema.js'
import type { NotificationsService } from '../services/notifications.service.js'

// /notifications: the caller's own inbox (section 10). Every write goes through REST; sockets only push.

const secured = { preHandler: requireAuth, security: [{ bearerAuth: [] }] }

export function notificationsController(service: NotificationsService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '',
      {
        preHandler: secured.preHandler,
        schema: {
          tags: ['notifications'],
          summary: 'My inbox, newest first',
          security: secured.security,
          querystring: NotificationListQuery,
          response: { 200: NotificationListResponse, ...errorResponses(400, 401) },
        },
      },
      async (request) => service.list(request.user.sub, request.query),
    )

    app.get(
      '/unread-count',
      {
        preHandler: secured.preHandler,
        schema: {
          tags: ['notifications'],
          summary: 'My unread count',
          security: secured.security,
          response: { 200: UnreadCountResponse, ...errorResponses(401) },
        },
      },
      async (request) => ({ count: await service.unreadCount(request.user.sub) }),
    )

    app.post(
      '/read-all',
      {
        preHandler: secured.preHandler,
        schema: {
          tags: ['notifications'],
          summary: 'Mark all of mine read',
          security: secured.security,
          response: { 200: ReadAllResponse, ...errorResponses(401) },
        },
      },
      async (request) => service.markAllRead(request.user.sub),
    )

    app.post(
      '/:id/read',
      {
        preHandler: secured.preHandler,
        schema: {
          tags: ['notifications'],
          summary: 'Mark one of mine read',
          security: secured.security,
          params: IdParams,
          response: { 200: NotificationResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => service.markRead(request.user.sub, request.params.id),
    )
  }
}
