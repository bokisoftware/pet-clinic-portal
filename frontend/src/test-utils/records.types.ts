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
