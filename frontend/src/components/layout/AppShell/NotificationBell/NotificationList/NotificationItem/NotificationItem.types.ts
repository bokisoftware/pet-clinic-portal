import type { Notification } from '../../../../../../api/generated';

export type Props = { notification: Notification; onSelect: (notification: Notification) => void };
