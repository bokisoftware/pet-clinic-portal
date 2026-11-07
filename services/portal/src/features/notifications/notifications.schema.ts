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

const groups = NOTIFICATION_GROUPS;

export const NotificationResponse = KindUnion('Notification', [
  notification(
    groups.AppointmentNotification.kinds,
    'AppointmentNotification',
    groups.AppointmentNotification.data,
  ),
  notification(groups.RecordNotification.kinds, 'RecordNotification', groups.RecordNotification.data),
  notification(groups.InvoiceNotification.kinds, 'InvoiceNotification', groups.InvoiceNotification.data),
  notification(
    groups.WeightAnomalyNotification.kinds,
    'WeightAnomalyNotification',
    groups.WeightAnomalyNotification.data,
  ),
  notification(
    groups.NoShowRiskNotification.kinds,
    'NoShowRiskNotification',
    groups.NoShowRiskNotification.data,
  ),
  notification(groups.MessageNotification.kinds, 'MessageNotification', groups.MessageNotification.data),
  notification(groups.CampaignNotification.kinds, 'CampaignNotification', groups.CampaignNotification.data),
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
