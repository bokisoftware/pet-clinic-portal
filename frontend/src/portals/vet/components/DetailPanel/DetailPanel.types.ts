import type { ReactNode } from 'react';

export type Props = {
  title: ReactNode;
  action?: ReactNode;
  testId?: string;
  className?: string;
  children: ReactNode;
};
