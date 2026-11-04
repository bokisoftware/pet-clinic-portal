import type { ReactNode } from 'react';
import type { Clinic } from '../../api/generated/portal';

export type NavItem = {
  to: string;
  label: string;
  testId: string;
  icon: ReactNode;
  badge?: number | undefined;
};

export type Props = {
  title: string;
  portal: 'owner' | 'vet' | 'admin';
  nav: NavItem[];
  clinic?: Clinic | undefined;
};
