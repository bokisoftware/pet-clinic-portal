import type { WeightTrendResponse } from '../../../../../api/generated';

export type Props = { trend: WeightTrendResponse };

export type PlotPoint = { time: number; kg: number; projected: boolean };

export type WeightPoint = { time: number; kg: number };

export type TickAnchor = 'start' | 'end' | 'middle';

export type TrendSeries = {
  history: PlotPoint[];
  projection: PlotPoint[];
  anchor: PlotPoint | undefined;
  trendLine: WeightPoint[];
  hoverable: PlotPoint[];
};

export type TrendPlot = TrendSeries & {
  ticks: number[];
  timeTicks: number[];
  x: (time: number) => number;
  y: (kg: number) => number;
  path: (points: WeightPoint[]) => string;
  bottom: number;
};

export type TrendPartProps = { trend: WeightTrendResponse; plot: TrendPlot };

export type KgAxis = { ticks: number[]; min: number; max: number };
