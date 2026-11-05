import type { Notification } from '../../../../../../api/generated';
import { KIND_LABEL } from './NotificationItem.constants';

export function kindLabel(kind: Notification['kind']): string {
  return KIND_LABEL[kind];
}
