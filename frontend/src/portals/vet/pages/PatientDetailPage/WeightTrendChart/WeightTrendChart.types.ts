import type { WeightTrendResponse } from '../../../../../api/generated';

export type Props = { trend: WeightTrendResponse };

export type TrendSeries = {
  times: number[];
  measured: (number | null)[];
  trendLine: (number | null)[];
  projection: (number | null)[];
  hasTrend: boolean;
  hasProjection: boolean;
  now: number | null;
};

export type TrendPartProps = { trend: WeightTrendResponse; plot: TrendSeries };

export type AxisRange = { min?: number; max?: number };
