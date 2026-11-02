import { Type } from '@sinclair/typebox';
import { DateTimeOut, Id, Nullable } from './common.schema.js';

export const NotificationKindSchema = Type.Union([
  Type.Literal('appointment.requested'),
  Type.Literal('appointment.confirmed'),
  Type.Literal('appointment.cancelled'),
  Type.Literal('appointment.completed'),
  Type.Literal('appointment.reminder'),
  Type.Literal('vaccination.due'),
  Type.Literal('record.created'),
  Type.Literal('invoice.issued'),
  Type.Literal('insight.weight_anomaly'),
  Type.Literal('insight.no_show_risk'),
  Type.Literal('message.received'),
  Type.Literal('campaign.message'),
]);

export const NotificationResponse = Type.Object(
  {
    id: Id,
    clinicId: Id,
    recipientUserId: Id,
    kind: NotificationKindSchema,
    title: Type.String(),
    body: Type.String(),
    data: Type.Object({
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
    }),
    readAt: Nullable(DateTimeOut),
    createdAt: DateTimeOut,
  },
  { $id: 'Notification' },
);

export const NotificationsQuery = Type.Object({
  unreadOnly: Type.Optional(Type.Boolean()),
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 100 })),
  cursor: Type.Optional(Type.String({ maxLength: 120 })),
});

export const NotificationListResponse = Type.Object({
  items: Type.Array(NotificationResponse),
  nextCursor: Nullable(Type.String()),
});

export const UnreadCountResponse = Type.Object({ count: Type.Integer({ minimum: 0 }) });

export const ReadAllResponse = Type.Object({ marked: Type.Integer({ minimum: 0 }) });
