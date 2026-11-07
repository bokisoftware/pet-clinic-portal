import type { WeightPoint } from '../../lib/weights.types';
import type { Point } from '../../../../lib/chartScale.types';

export type Props = { points: WeightPoint[] };

export type WeightPlot = {
  ticks: number[];
  y: (kg: number) => number;
  coords: Point[];
  line: string;
  area: string;
  bottom: number;
};
