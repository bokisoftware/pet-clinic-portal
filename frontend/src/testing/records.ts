import type { Notification, PetRecord } from '../api/generated';

export type RecordContent = PetRecord extends infer R
  ? R extends PetRecord
    ? Pick<R, 'kind' | 'data'>
    : never
  : never;

export type RecordFields = Partial<Omit<PetRecord, 'kind' | 'data'>>;

export type NotificationContent = Notification extends infer N
  ? N extends Notification
    ? Pick<N, 'kind' | 'data'>
    : never
  : never;

export type NotificationFields = Partial<Omit<Notification, 'kind' | 'data'>>;

export function petRecord(content: RecordContent, fields: RecordFields = {}): PetRecord {
  return {
    id: 'f1000000-0000-4000-8000-000000000001',
    petId: '66666666-6666-4666-8666-666666666666',
    clinicId: '22222222-2222-4222-8222-222222222222',
    authorUserId: '33333333-3333-4333-8333-333333333333',
    occurredAt: '2026-03-01T10:00:00Z',
    summary: null,
    byOwner: false,
    explainable: false,
    createdAt: '2026-03-01T10:00:00Z',
    ...fields,
    ...content,
  };
}

export function notification(content: NotificationContent, fields: NotificationFields = {}): Notification {
  return {
    id: 'n1',
    clinicId: '22222222-2222-4222-8222-222222222222',
    recipientUserId: '33333333-3333-4333-8333-333333333333',
    title: 'Notification',
    body: 'Body',
    readAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...fields,
    ...content,
  };
}
