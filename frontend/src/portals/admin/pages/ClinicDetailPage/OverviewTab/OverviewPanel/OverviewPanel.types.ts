import type { ReactNode } from 'react';

export type Props = {
  title: string;
  aside?: ReactNode;
  className?: string;
  testId: string;
  children: ReactNode;
};
