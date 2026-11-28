import type { ReactNode } from 'react';
import type { Appointment, Pet } from '../../../../api/generated';

export type Props = {
  appointments: Appointment[];
  pets: Pet[];
  timeZone: string | undefined;
  order: 'asc' | 'desc';
  showPet: boolean;
  emptyMessage: string;
  testId: string;
  toolbar?: ReactNode;
  searchable?: boolean;
};
