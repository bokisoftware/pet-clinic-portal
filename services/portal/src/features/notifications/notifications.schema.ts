import { Type, type Static, type TSchema } from '@sinclair/typebox';
import { DateTimeOut, Id, KindUnion, KindValues, Nullable, StringEnum } from '../../common/schema.js';
import { NOTIFICATION_KINDS } from '../../common/vocabulary.js';
import { NOTIFICATION_GROUPS } from '../../common/notification-data.js';

export const NotificationKindSchema = StringEnum(NOTIFICATION_KINDS, { title: 'NotificationKind' });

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

const G = NOTIFICATION_GROUPS;

export const NotificationResponse = KindUnion('Notification', [
  notification(G.AppointmentNotification.kinds, 'AppointmentNotification', G.AppointmentNotification.data),
  notification(G.RecordNotification.kinds, 'RecordNotification', G.RecordNotification.data),
  notification(G.InvoiceNotification.kinds, 'InvoiceNotification', G.InvoiceNotification.data),
  notification(
    G.WeightAnomalyNotification.kinds,
    'WeightAnomalyNotification',
    G.WeightAnomalyNotification.data,
  ),
  notification(G.NoShowRiskNotification.kinds, 'NoShowRiskNotification', G.NoShowRiskNotification.data),
  notification(G.MessageNotification.kinds, 'MessageNotification', G.MessageNotification.data),
  notification(G.CampaignNotification.kinds, 'CampaignNotification', G.CampaignNotification.data),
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
