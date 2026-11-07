import type { ReactNode } from 'react';

export type Props<T> = {
  rows: T[];
  getRowId: (row: T) => string;
  rowHref?: ((row: T) => string) | undefined;
  rowTestId?: string | undefined;
  card: (row: T) => ReactNode;
};
