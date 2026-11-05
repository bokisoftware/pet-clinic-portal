import { Type } from '@sinclair/typebox';
import { DateTimeOut, Id, Nullable, StringEnum } from './common.schema.js';

export const NotificationKindSchema = StringEnum(
  [
    'appointment.requested',
    'appointment.confirmed',
    'appointment.cancelled',
    'appointment.completed',
    'appointment.reminder',
    'vaccination.due',
    'record.created',
    'invoice.issued',
    'insight.weight_anomaly',
    'insight.no_show_risk',
    'message.received',
    'campaign.message',
  ],
  { title: 'NotificationKind' },
);

export const NotificationResponse = Type.Object(
  {
    id: Id,
    clinicId: Id,
    recipientUserId: Id,
    kind: NotificationKindSchema,
    title: Type.String(),
    body: Type.String(),
    data: Type.Object(
      {
        petId: Type.Optional(Id),
        appointmentId: Type.Optional(Id),
        recordId: Type.Optional(Id),
        invoiceId: Type.Optional(Id),
        conversationId: Type.Optional(Id),
        deliveryId: Type.Optional(Id),
        campaignId: Type.Optional(Id),
        title: Type.Optional(Type.String()),
        body: Type.Optional(Type.String()),
        link: Type.Optional(Nullable(Type.String())),
      },
      { title: 'NotificationData' },
    ),
    readAt: Nullable(DateTimeOut),
    createdAt: DateTimeOut,
  },
  { title: 'Notification' },
);

export const NotificationsQuery = Type.Object({
  unreadOnly: Type.Optional(Type.Boolean()),
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 100 })),
  cursor: Type.Optional(Type.String({ maxLength: 120 })),
});

export const NotificationListResponse = Type.Object(
  {
    items: Type.Array(NotificationResponse),
    nextCursor: Nullable(Type.String()),
  },
  { title: 'NotificationPage' },
);

export const UnreadCountResponse = Type.Object(
  { count: Type.Integer({ minimum: 0 }) },
  { title: 'UnreadNotificationCount' },
);

export const ReadAllResponse = Type.Object(
  { marked: Type.Integer({ minimum: 0 }) },
  { title: 'MarkAllReadResult' },
);
