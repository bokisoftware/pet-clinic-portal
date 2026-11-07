import './WeightAxis.css';
import type { Props } from './WeightAxis.types';

export function WeightAxis({ ticks, from, to, y, decimals }: Props) {
  return (
    <g className="weight-axis">
      {ticks.map((tick) => (
        <g key={tick}>
          <line className="grid" x1={from} x2={to} y1={y(tick)} y2={y(tick)} />
          <text className="tick" x={from - 8} y={y(tick) + 4} textAnchor="end">
            {Number(tick.toFixed(decimals))}
          </text>
        </g>
      ))}
    </g>
  );
}
