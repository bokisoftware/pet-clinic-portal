export type HeatCell = { row: number; column: number; count: number };

export type Props = {
  rows: { key: number; label: string; title: string }[];
  columns: { key: number; label: string }[];
  cells: HeatCell[];
  unit: string;
  label: string;
  testId: string;
};
