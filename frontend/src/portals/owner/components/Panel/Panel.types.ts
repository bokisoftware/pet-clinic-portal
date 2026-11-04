import type { ReactNode } from 'react';

export type Props = {
  title: string;
  action?: ReactNode;
  testId?: string;
  className?: string;
  children: ReactNode;
};
