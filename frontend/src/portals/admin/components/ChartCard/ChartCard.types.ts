import type { ReactNode } from 'react';

export type ChartTable = { columns: string[]; rows: { key: string; cells: string[] }[] };

export type Props = {
  figure: string;
  title: string;
  aside?: string | undefined;
  highlighted: boolean;
  wide?: boolean | undefined;
  empty: string | null;
  table: ChartTable;
  children: ReactNode;
};
