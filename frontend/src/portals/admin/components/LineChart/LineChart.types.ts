export type LinePoint = { label: string; title: string; value: number | null; detail?: string | undefined };

export type Props = {
  points: LinePoint[];
  formatValue: (value: number) => string;
  formatTick?: ((value: number) => string) | undefined;
  label: string;
  testId: string;
};

export type PlotPoint = { x: number; y: number | null };

export type Point = { x: number; y: number };
