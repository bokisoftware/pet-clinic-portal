import type { ReactNode } from 'react';

export type Props = {
  className: string;
  testId: string;
  width?: 'xs' | 'sm' | 'md' | undefined;
  layout?: 'form' | 'document' | undefined;
  brand?: string | null | undefined;
  children: ReactNode;
};
