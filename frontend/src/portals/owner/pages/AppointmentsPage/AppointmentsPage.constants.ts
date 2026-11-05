import type { TabItem } from '../../../../components/ui/TabBar/TabBar.types';
import type { View } from './AppointmentsPage.types';
import { AppointmentStatus } from '../../../../api/generated';

export const TABS: readonly TabItem<View>[] = [
  { value: 'upcoming', label: 'Upcoming', testId: 'tab-upcoming' },
  { value: 'past', label: 'Past', testId: 'tab-past' },
];

export const STATUSES: Record<View, AppointmentStatus[]> = {
  upcoming: ['requested', 'confirmed'],
  past: Object.values(AppointmentStatus),
};
