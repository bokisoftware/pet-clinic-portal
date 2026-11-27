import type { ReactNode } from 'react';

export type Props = {
  id: string;
  title: string;
  hideTitle?: boolean;
  actions?: ReactNode | undefined;
  className?: string | undefined;
  children: ReactNode;
};
