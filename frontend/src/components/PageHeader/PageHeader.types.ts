import type { ReactNode } from 'react';

export type Props = {
  title: ReactNode;
  back?: { to: string; label: string; testId?: string | undefined } | undefined;
  actions?: ReactNode | undefined;
  children?: ReactNode | undefined;
  testId?: string | undefined;
};
