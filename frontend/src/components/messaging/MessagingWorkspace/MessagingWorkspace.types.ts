import type { ReactNode } from 'react';

export type Props = {
  toolbar?: ReactNode | undefined;
  list: ReactNode;
  thread: ReactNode | null;
};
