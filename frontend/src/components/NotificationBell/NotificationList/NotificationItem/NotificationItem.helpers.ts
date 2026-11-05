import type { NotificationKind } from '../../../../api/generated';
import { KIND_LABEL } from './NotificationItem.constants';

export function kindLabel(kind: NotificationKind): string {
  return KIND_LABEL[kind];
}
