import type { ReactNode } from 'react';
import type { Appointment } from '../../../../../api/generated';

export type Props = {
  appointment: Appointment;
  timeZone: string | undefined;
  withDate?: boolean | undefined;
  aside?: ReactNode | undefined;
  action?: ReactNode | undefined;
};
