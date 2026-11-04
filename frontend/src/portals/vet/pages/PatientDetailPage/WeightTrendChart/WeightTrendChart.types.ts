import type { WeightTrendResponse } from '../../../../../api/generated/insights';

export type Props = { trend: WeightTrendResponse };

export type PlotPoint = { time: number; kg: number; projected: boolean };

export type WeightPoint = { time: number; kg: number };
