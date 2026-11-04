import type { Notification } from '../../../../api/generated/portal';

export type Props = { notification: Notification; onSelect: (notification: Notification) => void };
