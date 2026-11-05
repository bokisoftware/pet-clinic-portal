import type { ReactNode } from 'react';
import { type Clinic, type Portal } from '../../../api/generated';

export type NavItem = {
  to: string;
  label: string;
  testId: string;
  icon: ReactNode;
  badge?: number | undefined;
};

export type Props = {
  title: string;
  portal: Portal;
  nav: NavItem[];
  clinic?: Clinic | undefined;
};
