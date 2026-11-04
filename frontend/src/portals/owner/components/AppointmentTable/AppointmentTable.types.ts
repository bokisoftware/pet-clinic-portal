import type { ReactNode } from 'react';
import type { Appointment, Pet } from '../../../../api/generated/portal';

export type Props = {
  appointments: Appointment[];
  pets: Pet[];
  now: number;
  timeZone: string | undefined;
  order: 'asc' | 'desc';
  showPet: boolean;
  emptyMessage: string;
  testId: string;
  toolbar?: ReactNode;
  searchable?: boolean;
  onCancel: (appointment: Appointment) => void;
  onPrepare?: (appointment: Appointment) => void;
};
