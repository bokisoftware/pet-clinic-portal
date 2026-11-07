export type BarTone = 'primary' | 'muted' | 'accent' | 'faint';

export type BarSeries = { key: string; label: string; tone: BarTone; values: (number | null)[] };

export type Props = {
  categories: string[];
  series: BarSeries[];
  formatValue: (value: number) => string;
  formatTick?: ((value: number) => string) | undefined;
  tooltipTitles?: string[] | undefined;
  label: string;
  testId: string;
  stacked?: boolean | undefined;
};

export type BarBox = { x: number; y: number; width: number; height: number };
