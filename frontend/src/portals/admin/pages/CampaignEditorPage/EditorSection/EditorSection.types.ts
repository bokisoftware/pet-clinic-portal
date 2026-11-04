import type { ReactNode } from 'react';

export type Props = {
  id: string;
  title: string;
  flat: boolean;
  actions?: ReactNode | undefined;
  children: ReactNode;
};
