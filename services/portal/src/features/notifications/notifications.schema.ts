import { Type, type Static, type TSchema } from '@sinclair/typebox';
import { DateTimeOut, Id, KindUnion, KindValues, Nullable, StringEnum } from '../../common/schema.js';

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

type NotificationKind = Static<typeof NotificationKindSchema>;

function notification<const K extends readonly NotificationKind[], D extends TSchema>(
  kinds: K,
  title: string,
  data: D,
) {
  return Type.Object(
    {
      id: Id,
      clinicId: Id,
      recipientUserId: Id,
      kind: KindValues(kinds),
      title: Type.String(),
      body: Type.String(),
      data,
      readAt: Nullable(DateTimeOut),
      createdAt: DateTimeOut,
    },
    { title },
  );
}

export const NotificationResponse = KindUnion('Notification', [
  notification(
    [
      'appointment.requested',
      'appointment.confirmed',
      'appointment.cancelled',
      'appointment.completed',
      'appointment.reminder',
    ],
    'AppointmentNotification',
    Type.Object({ petId: Id, appointmentId: Id }, { title: 'AppointmentNotificationData' }),
  ),
  notification(
    ['vaccination.due', 'record.created'],
    'RecordNotification',
    Type.Object({ petId: Id, recordId: Id }, { title: 'RecordNotificationData' }),
  ),
  notification(
    ['invoice.issued'],
    'InvoiceNotification',
    Type.Object({ invoiceId: Id, petId: Id }, { title: 'InvoiceNotificationData' }),
  ),
  notification(
    ['insight.weight_anomaly'],
    'WeightAnomalyNotification',
    Type.Object({ petId: Id }, { title: 'WeightAnomalyNotificationData' }),
  ),
  notification(
    ['insight.no_show_risk'],
    'NoShowRiskNotification',
    Type.Object({ appointmentId: Id }, { title: 'NoShowRiskNotificationData' }),
  ),
  notification(
    ['message.received'],
    'MessageNotification',
    Type.Object({ conversationId: Id, petId: Type.Optional(Id) }, { title: 'MessageNotificationData' }),
  ),
  notification(
    ['campaign.message'],
    'CampaignNotification',
    Type.Object(
      {
        deliveryId: Id,
        campaignId: Id,
        title: Type.String(),
        body: Type.String(),
        link: Nullable(Type.String()),
      },
      { title: 'CampaignNotificationData' },
    ),
  ),
]);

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
